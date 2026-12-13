import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { featuredProducts } from "../lib/featured-products.ts";

// Execute the production statements against SQLite with D1-style atomic batches.
function commerceFixture() {
  const sql = new DatabaseSync(":memory:");
  const database = {
    prepare(text) {
      const stmt = sql.prepare(text);
      function bound(args) {
        return {
          first: () => stmt.get(...args),
          all: () => ({ results: stmt.all(...args) }),
          run: () => ({ meta: stmt.run(...args) }),
          bind: (...values) => bound(values),
        };
      }
      return bound([]);
    },
    batch(statements) {
      sql.exec("BEGIN");
      try {
        const result = statements.map((statement) => statement.run());
        sql.exec("COMMIT");
        return result;
      } catch (error) {
        sql.exec("ROLLBACK");
        throw error;
      }
    },
  };
  function load(name, dependencies) {
    const source = readFileSync(new URL("../db/" + name + ".ts", import.meta.url), "utf8");
    const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const exports = {};
    new Function("require", "exports", js)((key) => dependencies[key], exports);
    return exports;
  }
  const bootstrap = load("bootstrap", {});
  const commerce = load("commerce", { "./bootstrap": bootstrap, "@/lib/featured-products": {featuredProducts}, "cloudflare:workers": { env: { DB: database } } });
  return { sql, commerce };
}

test("stock ledger respects reserves, allocates each sale once and tolerates duplicate payment events", async () => {
  const { sql, commerce } = commerceFixture();
  try {
    await commerce.seedCommerceCatalogue();
    const id = "inv-court-polo-bone";
    await commerce.adjustCommerceInventory(id, 4);
    sql.prepare("UPDATE commerce_inventory SET stock_reserved=2 WHERE id=?").run(id);
    await assert.rejects(commerce.adjustCommerceInventory(id, -3), /available quantity/);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM commerce_inventory_movements").get().n, 1);
    sql.exec(`INSERT INTO commerce_inventory (id,product_id,sku,stock_on_hand,updated_at)
      VALUES ('second','court-polo-bone','KAL-SECOND',5,'now')`);
    const session = { id: "cs_test_stock123", line_items: { data: [
      { quantity: 4, amount_total: 34000, price: { product: { metadata: { sku: "KAL-POLO-BONE" } } } },
    ] } };
    await Promise.all(["event-a","event-b"].map((event) => commerce.recordPaidStripeOrder(event, "completed", session)));
    await commerce.recordPaidStripeOrder("event-a", "completed", session);
    const quantities = sql.prepare("SELECT stock_on_hand FROM commerce_inventory WHERE product_id='court-polo-bone' ORDER BY id").all();
    assert.deepEqual(quantities.map((row) => row.stock_on_hand), [2,3]);
    assert.equal(sql.prepare("SELECT SUM(quantity) AS n FROM commerce_inventory_movements WHERE movement_type='sale'").get().n, -4);
    assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM commerce_order_items").get().n, 1);
  } finally {
    sql.close();
  }
});

test("checkout reservations are atomic across competing sessions and across a multi-item bag", async () => {
  const { sql, commerce } = commerceFixture();
  try {
    await commerce.seedCommerceCatalogue();
    const sku = "KAL-POLO-BONE";
    const inv = "inv-court-polo-bone";
    const line = { sku, price: 8500, quantity: 2 };
    const stock = () => sql.prepare("SELECT stock_on_hand AS hand, stock_reserved AS held FROM commerce_inventory WHERE id=?").get(inv);
    await commerce.adjustCommerceInventory(inv, 2);
    const reserve = (id, lines) => commerce.reserveCheckoutStock(id, 1, lines);
    await assert.rejects(reserve("abandoned", [line, { sku: "missing", price: 20, quantity: 1 }]), /checkout_stock_available/);
    assert.equal(stock().held, 0);
    const competing = await Promise.allSettled(["a","b"].map((id) => reserve(id, [line])));
    assert.equal(competing.filter((entry) => entry.status === "fulfilled").length, 1);
    assert.equal(stock().held, 2);
    const [winner] = await commerce.claimOverdueCheckoutSessions();
    assert.deepEqual(await commerce.claimOverdueCheckoutSessions(), []);
    await commerce.releaseCheckoutStock(winner);
    await commerce.releaseCheckoutStock(winner);
    assert.equal(stock().hand, 2);
    assert.equal(stock().held, 0);
    await reserve("paid", [line]);
    const session = { id: "paid", line_items: { data: [{ quantity: 2, price: { product: { metadata: { sku } } } }] } };
    await commerce.recordPaidStripeOrder("evt1", "completed", session);
    await commerce.recordPaidStripeOrder("evt2", "completed", session);
    await commerce.releaseCheckoutStock("paid");
    assert.equal(stock().hand, 0);
    assert.equal(stock().held, 0);
    assert.equal(sql.prepare("SELECT SUM(quantity) AS n FROM commerce_inventory_movements WHERE movement_type='sale'").get().n, -2);
  } finally {
    sql.close();
  }
});

test("packing details use the delivery recipient and retain item specifications across webhook retries", async () => {
  const { sql, commerce } = commerceFixture();
  try {
    const session = {
      id: "cs_test_packing", customer_details: { name: "Purchaser" },
      line_items: { data: [{ quantity: 2, price: { product: { name: "Court Polo", metadata: { sku: "SKU-A", specification: "Bone / Regular / L" } } } }] },
    };
    await commerce.recordPaidStripeOrder("evt_packing", "completed", session);
    const { id } = sql.prepare("SELECT id FROM commerce_orders").get();
    assert.deepEqual((await commerce.getOrderPackingDetails(id)).addressLines, []);
    const delivery = { name: "Recipient", address: { line1: "12 Example Road", city: "Luton", country: "GB" } };
    await commerce.recordPaidStripeOrder("evt_retry", "completed", { ...session, collected_information: { shipping_details: delivery } });
    const details = await commerce.getOrderPackingDetails(id);
    assert.equal(details.recipient, "Recipient");
    assert.deepEqual(details.addressLines, ["12 Example Road", "Luton", "GB"]);
    assert.deepEqual(details.items.map(item => ({ ...item })), [{ name: "Court Polo", sku: "SKU-A", quantity: 2, specification: "Bone / Regular / L" }]);
    await commerce.recordPaidStripeOrder("evt_old", "completed", { ...session, shipping_details: { ...delivery, name: "Other" } });
    assert.equal((await commerce.getOrderPackingDetails(id)).recipient, "Recipient");
    await commerce.recordPaidStripeOrder("evt_legacy", "completed", { ...session, id: "cs_test_legacy", shipping_details: delivery });
    const legacy = sql.prepare("SELECT id FROM commerce_orders WHERE stripe_session_id=?").get("cs_test_legacy");
    assert.equal((await commerce.getOrderPackingDetails(legacy.id)).recipient, "Recipient");
    assert.equal(await commerce.getOrderPackingDetails("unknown"), null);
  } finally {
    sql.close();
  }
});

test("independent order edits survive concurrency and a stale revision cannot overwrite a later change", async () => {
  const { sql, commerce } = commerceFixture();
  try {
    await commerce.recordPaidStripeOrder("evt_edit", "completed", { id: "cs_test_edit" });
    const order = async () => (await commerce.getCommerceOverview(["orders"])).orders[0];
    const first = await order();
    const save = (field, previous, value, revision) => commerce.updateCommerceOrder(first.id, field, previous, value, revision, "staff@example.test");
    assert.deepEqual(await Promise.all([
      save("status", "new", "confirmed", first.statusRevision),
      save("fulfilmentStatus", "unfulfilled", "processing", first.fulfilmentRevision),
    ]), [true, true]);
    const updated = await order();
    assert.deepEqual([updated.status, updated.fulfilmentStatus], ["confirmed", "processing"]);
    assert.equal(await save("status", "confirmed", "new", updated.statusRevision), true);
    assert.equal(await save("status", "new", "completed", first.statusRevision), false);
    const details = await commerce.getOrderPackingDetails(first.id);
    assert.equal(details.changes.length, 3);
    assert.equal(details.changes[0].actor, "staff@example.test");
    assert.deepEqual([details.changes[0].previous, details.changes[0].value], ["confirmed", "new"]);
    assert.equal((await order()).status, "new");
  } finally {
    sql.close();
  }
});

test("order history reaches older orders and pages tied timestamps without duplicating orders", async () => {
  const { sql, commerce } = commerceFixture();
  try {
    await commerce.recordPaidStripeOrder("evt_history", "completed", { id: "cs_test_history" });
    const insert = sql.prepare(`INSERT INTO commerce_orders (id, order_number, stripe_session_id, customer_name,
      customer_email, fulfilment_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (let i = 0; i < 110; i++) {
      const id = "historic-" + String(i).padStart(3, "0");
      insert.run(id, "KAL-" + id, "cs_" + id, i === 0 ? "Sam Example" : "", i === 0 ? "sam_1@example.test" : "",
        i === 0 ? "packed" : "shipped", "2026-01-01", "2026-01-01");
    }
    const all = [];
    let cursor = null;
    do {
      const page = await commerce.findOrders("", "", cursor);
      assert.ok(page.orders.length <= 25);
      all.push(...page.orders.map(order => order.id));
      cursor = page.next;
    } while (cursor);
    assert.equal(all.length, 111);
    assert.equal(new Set(all).size, 111);
    for (const term of ["KAL-historic-000", "SAM EXAMPLE", "_1@"]) {
      const page = await commerce.findOrders(term, "packed", null);
      assert.deepEqual(page.orders.map(order => order.id), ["historic-000"]);
    }
    assert.equal((await commerce.findOrders("%", "", null)).orders.length, 0);
  } finally {
    sql.close();
  }
});

test("paid orders receive one sequential reference per session and preserve legacy references", async () => {
  const { sql, commerce } = commerceFixture();
  try {
    const pay = (event, id) => commerce.recordPaidStripeOrder(event, "completed", { id });
    const same = await Promise.all([pay("a", "cs_a_abcdef"), pay("b", "cs_a_abcdef")]);
    assert.deepEqual(same, ["KAL-00000001", "KAL-00000001"]);
    await assert.rejects(pay("a", "cs_b_abcdef"));
    assert.equal(await pay("c", "cs_b_abcdef"), "KAL-00000002");
    sql.prepare("UPDATE commerce_orders SET order_number=? WHERE stripe_session_id=?").run("KAL-261201-ABCDEF", "cs_a_abcdef");
    assert.equal(await pay("d", "cs_a_abcdef"), "KAL-261201-ABCDEF");
    assert.equal(await commerce.paidOrderReference("missing"), null);
  } finally {
    sql.close();
  }
});

test("verified size conversion preserves stock, blocks stale plans and isolates reserves and late payments",async()=>{
  const {sql,commerce}=commerceFixture();
  const oldPause=process.env.CHECKOUT_ENABLED,oldFlag=process.env.KALETHON_SIZE_CONVERSION_ENABLED;
  try{
    await commerce.seedCommerceCatalogue();
    const sku="KAL-POLO-BONE",id="inv-court-polo-bone";
    const counts={XS:0,S:1,M:2,L:3,XL:0,"2XL":0,"3XL":0};
    const plan={sku,expected:6,counts,confirmed:true};
    await commerce.adjustCommerceInventory(id,6);
    process.env.CHECKOUT_ENABLED="true";process.env.KALETHON_SIZE_CONVERSION_ENABLED="true";
    await assert.rejects(commerce.convertCommerceSizeStock(plan,"staff"),/disabled/);
    process.env.CHECKOUT_ENABLED="false";
    await commerce.reserveCheckoutStock("held",1,[{sku,quantity:1,price:8500}]);
    await assert.rejects(commerce.convertCommerceSizeStock(plan,"staff"),/blocked/);
    await commerce.releaseCheckoutStock("held");
    await assert.rejects(commerce.convertCommerceSizeStock({...plan,expected:5},"staff"),/totals/);
    await commerce.convertCommerceSizeStock(plan,"staff");
    await assert.rejects(commerce.convertCommerceSizeStock(plan,"staff"),/blocked/);
    await assert.rejects(commerce.adjustCommerceInventory(id,1),/available quantity/);
    assert.equal(sql.prepare("SELECT SUM(stock_on_hand) n FROM commerce_inventory WHERE product_id='court-polo-bone'").get().n,6);
    const m=await commerce.getCommerceProductForCheckout(sku,"M"),l=await commerce.getCommerceProductForCheckout(sku,"L");
    assert.equal(m.available,2);assert.equal(l.available,3);
    assert.equal((await commerce.getPublishedCatalogue({seed:false})).find(p=>p.sku===sku).sizeAvailability.M,2);
    const line=(p,quantity)=>({sku,inventorySku:p.inventorySku,price:8500,quantity});
    await assert.rejects(commerce.reserveCheckoutStock("legacy",1,[{sku,quantity:1,price:8500}]),/checkout_stock_available/);
    await assert.rejects(commerce.reserveCheckoutStock("bad",1,[line(m,1),line(l,4)]),/checkout_stock_available/);
    await commerce.reserveCheckoutStock("cancel",1,[line(l,1)]);
    await commerce.releaseCheckoutStock("cancel");
    assert.equal((await commerce.getCommerceProductForCheckout(sku,"L")).available,3);
    await commerce.reserveCheckoutStock("paid",1,[line(m,2),line(l,1)]);
    await assert.rejects(commerce.reserveCheckoutStock("other",1,[line(m,1)]),/checkout_stock_available/);
    const session={id:"paid",line_items:{data:[{quantity:2,price:{product:{metadata:{sku,inventory_sku:m.inventorySku}}}},{quantity:1,price:{product:{metadata:{sku,inventory_sku:l.inventorySku}}}}]}};
    await commerce.recordPaidStripeOrder("variant-event","completed",session);
    await commerce.recordPaidStripeOrder("duplicate-event","completed",session);
    assert.equal((await commerce.getCommerceProductForCheckout(sku,"M")).available,0);
    assert.equal((await commerce.getCommerceProductForCheckout(sku,"L")).available,2);
    await commerce.recordPaidStripeOrder("late-event","completed",{id:"late",line_items:{data:[{quantity:1,price:{product:{metadata:{sku,inventory_sku:m.inventorySku}}}}]}});
    assert.equal((await commerce.getCommerceProductForCheckout(sku,"L")).available,2);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM commerce_order_changes WHERE field='inventory'").get().n,1);
  }finally{
    if(oldPause===undefined)delete process.env.CHECKOUT_ENABLED;else process.env.CHECKOUT_ENABLED=oldPause;
    if(oldFlag===undefined)delete process.env.KALETHON_SIZE_CONVERSION_ENABLED;else process.env.KALETHON_SIZE_CONVERSION_ENABLED=oldFlag;
    sql.close();
  }
});

test("new products are drafts; existing identity and stale catalogue writes are blocked",async()=>{
 const {sql,commerce}=commerceFixture();
 try{
  await commerce.seedCommerceCatalogue();
  const product=(await commerce.getCommerceOverview(["products"])).products.find(p=>p.sku==="KAL-POLO-BONE");
  await assert.rejects(commerce.saveCommerceProduct({...product,sku:"REPLACED"}),/identity cannot change/);
  await assert.rejects(commerce.saveCommerceProduct({...product,trackInventory:false}),/identity cannot change/);
  const draft={...product,id:"",sku:"KAL-NEW-DRAFT",slug:"new-draft",name:"New draft",image:"",active:false};
  await assert.rejects(commerce.saveCommerceProduct({...draft,active:true}),/remain unpublished/);
  const id=await commerce.saveCommerceProduct(draft);
  const saved=(await commerce.getCommerceOverview(["products"])).products.find(p=>p.id===id);
  assert.equal(saved.active,false);await assert.rejects(commerce.saveCommerceProduct({...saved,active:true}),/remain unpublished/);
  await commerce.saveCommerceProduct({...product,price:9000});
  await assert.rejects(commerce.saveCommerceProduct({...product,price:9500}),/changed/);
  await commerce.archiveCommerceProduct(product.id);
  const archived=(await commerce.getCommerceOverview(["products"])).products.find(p=>p.id===product.id);
  await assert.rejects(commerce.saveCommerceProduct({...archived,active:true}),/remain unpublished/);
 }finally{sql.close();}
});
test("late pooled shortage and unknown SKU create fulfilment holds; reconciliation is versioned",async()=>{
 const {sql,commerce}=commerceFixture();
 try{
  await commerce.seedCommerceCatalogue();await commerce.adjustCommerceInventory("inv-court-polo-bone",1);
  await commerce.recordPaidStripeOrder("late","completed",{id:"late-pool",line_items:{data:[{quantity:3,price:{product:{metadata:{sku:"KAL-POLO-BONE"}}}}]}});
  const order=(await commerce.getCommerceOverview(["orders"])).orders[0];
  assert.ok(order.inventoryHoldRevision);assert.equal((await commerce.getOrderPackingDetails(order.id,false)).inventoryHoldRevision,order.inventoryHoldRevision);
  assert.equal(await commerce.updateCommerceOrder(order.id,"fulfilmentStatus","unfulfilled","shipped",order.fulfilmentRevision,"staff"),false);
  assert.equal(await commerce.updateCommerceOrder(order.id,"status","new","refunded",order.statusRevision,"staff"),false);
  assert.equal(await commerce.resolveInventoryHold(order.id,"stale","Reference QC-100; physical stock reviewed","owner"),false);
  assert.equal(await commerce.resolveInventoryHold(order.id,order.inventoryHoldRevision,"Reference QC-100; physical stock reviewed","owner"),true);
  assert.equal(await commerce.resolveInventoryHold(order.id,order.inventoryHoldRevision,"Duplicate acknowledgement","owner"),false);
  assert.equal(await commerce.updateCommerceOrder(order.id,"fulfilmentStatus","unfulfilled","packed",order.fulfilmentRevision,"staff"),true);
  await commerce.recordPaidStripeOrder("unknown","completed",{id:"unknown-sku",line_items:{data:[{quantity:1,price:{product:{metadata:{sku:"MISSING"}}}}]}});
  const id=sql.prepare("SELECT id FROM commerce_orders WHERE stripe_session_id='unknown-sku'").get().id;
  assert.ok((await commerce.getOrderPackingDetails(id)).inventoryHoldRevision);
 }finally{sql.close();}
});
test("enquiry rate limit uses an atomic ten-minute window and ignores expired timestamps",async()=>{
 const {sql,commerce}=commerceFixture();
 try{
  await commerce.seedCommerceCatalogue();
  const question={customerName:"Example buyer",customerEmail:"Buyer@example.test",subject:"Order support",message:"Please help with my order."};
  await commerce.createCommerceQuestion(question);
  sql.prepare("UPDATE commerce_questions SET created_at=?").run(new Date(Date.now()-15*60*1000).toISOString());
  const result=await Promise.allSettled(Array.from({length:5},()=>commerce.createCommerceQuestion(question)));
  assert.equal(result.filter(r=>r.status==="fulfilled").length,3);
  assert.equal(sql.prepare("SELECT COUNT(*) n FROM commerce_questions").get().n,4);
 }finally{sql.close();}
});

test("overview aggregates only valid paid GBP in the exact rolling window and does not invent profit",async()=>{
 const {sql,commerce}=commerceFixture();try{
 await commerce.seedCommerceCatalogue();
 const now=new Date(),within=new Date(now.getTime()-86400000).toISOString(),outside=new Date(now.getTime()-31*86400000).toISOString(),future=new Date(now.getTime()+86400000).toISOString();
 const insert=sql.prepare("INSERT INTO commerce_orders(id,order_number,stripe_session_id,status,payment_status,fulfilment_status,currency,subtotal,total,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)");
 const put=(id,currency,payment,status,total,subtotal,at)=>insert.run(id,"KAL-"+id,"cs_test_"+id,status,payment,"unfulfilled",currency,subtotal,total,at,at);
 put("a","gbp","paid","new",10000,8000,within);put("b","USD","paid","new",20000,16000,within);put("c","gbp","refunded","refunded",30000,25000,within);put("d","GBP","paid","completed",30000,25000,outside);put("e","gbp","paid","new",99999,80000,future);
 const question=sql.prepare("INSERT INTO commerce_questions(id,customer_name,customer_email,subject,message,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)");
 for(let i=0;i<105;i++)question.run("q"+i,"Test","test@example.test","Test question","Details","open",within,within);
 const data=await commerce.getCommerceOverview(["overview","products","inventory","orders","questions"]);
 assert.equal(data.kpis.revenue30,10000);assert.equal(data.kpis.paidSubtotal30,8000);assert.equal(data.kpis.orders30,1);assert.equal(data.kpis.excluded30,2);
 assert.equal(data.kpis.grossProfit30,null);assert.equal(data.kpis.openQuestions,105);assert.equal(data.questions.length,100);assert.equal(data.sales.reduce((n,r)=>n+r.revenue,0),10000);
 }finally{sql.close();}
});

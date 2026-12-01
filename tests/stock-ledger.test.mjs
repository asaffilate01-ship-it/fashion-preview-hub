import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import ts from "typescript";

// Execute the production statements against SQLite with D1-style atomic batches.
function commerceFixture() {
  const sql = new DatabaseSync(":memory:");
  const database = {
    prepare(text) {
      const stmt = sql.prepare(text);
      function bound(args) {
        return {
          first: () => stmt.get(...args),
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
  const commerce = load("commerce", { "./bootstrap": bootstrap, "cloudflare:workers": { env: { DB: database } } });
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

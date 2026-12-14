"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import OrderHistory from "./order-history";
import OrderPackingDialog from "./order-packing-dialog";
import ProofPanel from "./proof-panel";
import ProductionPanel from "./production-panel";
import PricingPanel from "./pricing-panel";
import HandoverPanel from "./handover-panel";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { AlertTriangle, Banknote, Boxes, CircleDollarSign, FileCheck2, Factory, Calculator, ClipboardCheck, LayoutDashboard, LogOut, MessageSquare, Package, Plus, Ellipsis, RefreshCw, Save, ShoppingBag, TrendingUp } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { AdminIdentity } from "@/lib/admin-auth";
import {mobileAdminSections,type AdminSection} from "@/lib/staff-permissions";
import {Sheet,SheetTrigger,SheetContent,SheetClose,SheetHeader,SheetTitle,SheetDescription} from "@/components/ui/sheet";
import type { CommerceOrder, CommerceOverview, CommerceProduct, CommerceQuestion } from "@/lib/commerce-types";

const chartConfig = { revenue: { label: "Recorded paid GBP", color: "#6e1f2d" } } satisfies ChartConfig;
const emptyProduct: CommerceProduct = { id: "", sku: "", slug: "", name: "", category: "Polos", productType: "Garment", description: "", image: "", price: 0, compareAtPrice: null, cost: 0, active: false, featured: false, trackInventory: true, createdAt: "", updatedAt: "" };

function money(amount: number, currency = "GBP") {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount / 100);
}

function Status({ value }: { value: string }) {
  return <span className={`admin-status status-${value.replace(/_/g, "-")}`}>{value.replace(/_/g, " ")}</span>;
}

const navigation = {
  overview: { label: "Overview", title: "Commerce overview", icon: LayoutDashboard },
  products: { label: "Products", title: "Products and pricing", icon: Package },
  orders: { label: "Orders", title: "Orders and fulfilment", icon: ShoppingBag },
  inventory: { label: "Inventory", title: "Inventory and availability", icon: Boxes },
  questions: { label: "Inbox", title: "Customer and trade enquiries", icon: MessageSquare },
  proofs: { label: "Pro proofs", title: "Pro proofs", icon: FileCheck2 },
  production: { label: "Production", title: "Production plans", icon: Factory },
  pricing: { label: "Trade pricing", title: "Trade pricing", icon: Calculator },
  handovers: { label: "Handovers", title: "Quote handovers", icon: ClipboardCheck },
} satisfies Record<AdminSection, { label: string; title: string; icon: typeof Package }>;

function AdminMobileDock({sections,tab,select}:{sections:readonly AdminSection[];tab:AdminSection;select:(value:AdminSection)=>void}){
 const {primary,more}=mobileAdminSections(sections);
 return <nav className="admin-mobile-dock" aria-label="Mobile administration navigation">
 {primary.map(section=>{const {icon:Icon,label}=navigation[section];return <button type="button" key={section} aria-current={tab===section?"page":undefined} onClick={()=>select(section)}><Icon aria-hidden="true"/><span>{label}</span></button>;})}
 {more.length>0&&<Sheet><SheetTrigger asChild><button type="button" aria-current={more.includes(tab)?"page":undefined} aria-label={more.includes(tab)?"More sections, current: "+navigation[tab].label:"More administration sections"}><Ellipsis aria-hidden="true"/><span>More</span></button></SheetTrigger><SheetContent side="bottom" className="admin-mobile-more"><SheetHeader><SheetTitle>More operations</SheetTitle><SheetDescription>Choose an authorised administration section.</SheetDescription></SheetHeader><nav aria-label="Additional administration sections">{more.map(section=>{const {icon:Icon,label}=navigation[section];return <SheetClose asChild key={section}><button type="button" aria-current={tab===section?"page":undefined} onClick={()=>select(section)}><Icon aria-hidden="true"/><span>{label}</span></button></SheetClose>;})}</nav></SheetContent></Sheet>}
 </nav>;
}

export default function AdminDashboard({ user, signOutPath }: { user: AdminIdentity; signOutPath: string }) {
  const [data, setData] = useState<CommerceOverview | null>(null);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [productEditor, setProductEditor] = useState<CommerceProduct | null>(null);
  const [tab, setTab] = useState<AdminSection>(user.sections[0]);
  const [inboxFilter, setInboxFilter] = useState<"all" | "quotes" | "returns">("all");

  const load = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/commerce", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) setData(null);
        throw new Error(payload.message || "Commerce data could not be loaded.");
      }
      setData(payload);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Commerce data could not be loaded.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const mutate = async (payload: Record<string, unknown>, success: string) => {
    setMessage("");
    try {
      const response = await fetch("/api/admin/commerce", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json();
      if (response.status === 409) await load();
      if (!response.ok) throw new Error(body.message || "The change could not be saved.");
      await load();
      setMessage((current) => current || success);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The change could not be saved.");
      return false;
    }
  };

  const sales = useMemo(() => data?.sales.map((item) => ({ ...item, label: new Date(`${item.date}T12:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) })) ?? [], [data]);

  return <main className="admin-page">
    <aside className="admin-sidebar">
      <Link href="/" className="admin-brand" aria-label="KALËTHON storefront"><span>K</span><b>KALËTHON</b></Link>
      <div className="admin-sidebar-copy"><small>Commerce operating system</small><strong>Control room</strong></div>
      <nav aria-label="Administration sections">
        {user.sections.map((section) => {
          const { icon: Icon, label } = navigation[section];
          return <button key={section} type="button" aria-current={tab === section ? "page" : undefined} className={tab === section ? "is-active" : ""} onClick={() => setTab(section)}><Icon />{label}</button>;
        })}
      </nav>
      <div className="admin-user"><span>{user.displayName.slice(0, 1).toUpperCase()}</span><div><b>{user.displayName}</b><small>{user.email}</small></div></div>
      <a className="admin-signout" href={signOutPath}><LogOut />Sign out</a>
    </aside>

    <AdminMobileDock sections={user.sections} tab={tab} select={section=>{if(user.sections.includes(section)){setTab(section);window.scrollTo(0,0);}}}/>
    <section className="admin-workspace">
      <header className="admin-topbar"><div><p>KALËTHON operations</p><h1>{navigation[tab].title}</h1></div><div>{user.sections.includes("overview") && <><Link href="/admin/readiness" prefetch={false}>Release readiness ↗</Link><Link href="/admin/divisions" prefetch={false}>Division operations ↗</Link><Link href="/admin/safety" prefetch={false}>Product safety ↗</Link>{user.sections.includes("orders")&&<><Link href="/admin/refund-review" prefetch={false}>Refund review ↗</Link><Link href="/admin/refund-observations" prefetch={false}>Finance evidence ↗</Link><Link href="/admin/trial-points" prefetch={false}>Membership trial ↗</Link></>}</>}{user.sections.includes("inventory")&&user.sections.includes("products")&&<><Link href="/admin/size-activation">Activate verified size stock ↗</Link><Link href="/admin/specifications/publication">Product publication ↗</Link></>}{user.sections.some(section=>section==="products"||section==="production"||section==="overview")&&<Link href="/admin/specifications">Manufacturing specifications ↗</Link>}{user.sections.includes("questions")&&user.sections.includes("handovers")&&<Link href="/admin/partner-trade" prefetch={false}>Partner enquiries ↗</Link>}<Link href="/" target="_blank" rel="noopener noreferrer">View store ↗</Link><button type="button" onClick={() => void load()} disabled={busy}><RefreshCw />Refresh</button></div></header>
      {message && <p className="admin-message" role="status">{message}</p>}
      {busy && !data ? <div className="admin-loading">Loading product, order and stock data…</div> : null}
      {data ? <Tabs value={tab} onValueChange={(value) => { const section = user.sections.find((key) => key === value); if (section) setTab(section); }} className="admin-tabs">
        <TabsList className="admin-mobile-tabs" variant="line">
          {user.sections.map((section) => {
            const { icon: Icon, label } = navigation[section];
            return <TabsTrigger value={section} key={section}><Icon />{label}</TabsTrigger>;
          })}
        </TabsList>

        <TabsContent value="overview" id="overview">
          <div className="admin-kpi-grid">
            <article><span><CircleDollarSign /></span><small>Recorded paid GBP / 30 days</small><strong>{money(data.kpis.revenue30)}</strong><p>{data.kpis.orders30} paid records · {data.kpis.excluded30} excluded. Not net revenue.</p></article>
            <article><span><TrendingUp /></span><small>Recorded merchandise subtotal</small><strong>{data.kpis.paidSubtotal30===null?"Unavailable":money(data.kpis.paidSubtotal30)}</strong><p>Paid GBP only; tax basis and historical costs unverified.</p></article>
            <article><span><Banknote /></span><small>Average order</small><strong>{money(data.kpis.averageOrder)}</strong><p>Paid orders only</p></article>
            <article><span><ShoppingBag /></span><small>Open orders</small><strong>{data.kpis.openOrders}</strong><p>Recorded non-terminal orders</p></article>
            <article className={data.kpis.lowStock + data.kpis.outOfStock ? "is-warning" : ""}><span><AlertTriangle /></span><small>Stock attention</small><strong>{data.kpis.lowStock + data.kpis.outOfStock}</strong><p>{data.kpis.outOfStock} out of stock</p></article>
            <article><span><MessageSquare /></span><small>Open questions</small><strong>{data.kpis.openQuestions}</strong><p>Customer service queue</p></article>
          </div>
          <div className="admin-overview-grid">
            <article className="admin-panel admin-chart-panel"><div className="admin-panel-heading"><div><small>Last 30 days</small><h2>Recorded GBP payments</h2></div><b>{money(data.kpis.revenue30)}</b></div>
              {sales.length ? <ChartContainer config={chartConfig} className="admin-chart"><BarChart data={sales} accessibilityLayer><CartesianGrid vertical={false} stroke="#ded7ce" /><XAxis dataKey="label" tickLine={false} axisLine={false} /><YAxis tickLine={false} axisLine={false} tickFormatter={(value) => `£${Number(value) / 100}`} /><ChartTooltip content={<ChartTooltipContent formatter={(value) => money(Number(value))} />} /><Bar dataKey="revenue" fill="var(--color-revenue)" radius={[3,3,0,0]} /></BarChart></ChartContainer> : <div className="admin-empty-chart">Recorded paid GBP orders appear here. Refunds, fees, payouts and historical cost require separate reconciliation.</div>}
            </article>
            <article className="admin-panel"><div className="admin-panel-heading"><div><small>Inventory alerts</small><h2>Stock requiring action</h2></div><button type="button" className="admin-text-action" onClick={() => setTab("inventory")}>Manage ↗</button></div>
              <div className="admin-alert-list">{data.inventory.filter((item) => item.available <= item.reorderPoint).slice(0,6).map((item) => <div key={item.id}><span className={item.available <= 0 ? "is-out" : ""}>{item.available}</span><div><b>{item.productName}</b><small>{item.sku} · reorder at {item.reorderPoint}</small></div></div>)}{!data.inventory.some((item) => item.available <= item.reorderPoint) && <p>Every tracked product is above its reorder point.</p>}</div>
            </article>
          </div>
          <section className="admin-panel admin-recent"><div className="admin-panel-heading"><div><small>Live operations</small><h2>Recent orders</h2></div><button type="button" className="admin-text-action" onClick={() => setTab("orders")}>All orders ↗</button></div><OrdersTable orders={data.orders.slice(0,8)} mutate={mutate} compact /></section>
        </TabsContent>

        <TabsContent value="products" id="products">
          <section className="admin-panel"><div className="admin-panel-heading"><div><small>Catalogue</small><h2>Products and pricing</h2></div><button type="button" onClick={() => setProductEditor({ ...emptyProduct })}><Plus />New product draft</button></div>
            <Table className="admin-table"><TableHeader><TableRow><TableHead>Product</TableHead><TableHead>SKU</TableHead><TableHead>Category</TableHead><TableHead>Price</TableHead><TableHead>Cost</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader><TableBody>{data.products.map((product) => <TableRow key={product.id}><TableCell><b>{product.name}</b><small>{product.productType}</small></TableCell><TableCell>{product.sku}</TableCell><TableCell>{product.category}</TableCell><TableCell>{money(product.price)}</TableCell><TableCell>{money(product.cost)}</TableCell><TableCell><Status value={product.active ? "active" : "archived"} /></TableCell><TableCell><button type="button" className="admin-table-action" onClick={() => setProductEditor({ ...product })}>Edit</button></TableCell></TableRow>)}</TableBody></Table>
          </section>
          {productEditor && <ProductEditor product={productEditor} setProduct={setProductEditor} close={() => setProductEditor(null)} save={async () => { if (await mutate({ action: "save_product", product: productEditor }, "Product saved.")) setProductEditor(null); }} archive={productEditor.id ? async () => { if (await mutate({ action: "archive_product", id: productEditor.id }, "Product archived.")) setProductEditor(null); } : undefined} />}
        </TabsContent>

        <TabsContent value="orders" id="orders">{tab === "orders" && <OrderHistory refreshKey={data.orders}>
          {orders => <OrdersTable orders={orders} mutate={mutate} canResolve={user.sections.includes("overview")&&user.sections.includes("inventory")} />}
        </OrderHistory>}</TabsContent>

        <TabsContent value="inventory" id="inventory"><section className="admin-panel"><div className="admin-panel-heading"><div><small>Stock control</small><h2>Inventory and availability</h2></div><div><Link href="/admin/size-stock">Size stock reconciliation ↗</Link><b>{data.kpis.outOfStock} out of stock</b></div></div><Table className="admin-table"><TableHeader><TableRow><TableHead>Product</TableHead><TableHead>SKU</TableHead><TableHead>Variant</TableHead><TableHead>On hand</TableHead><TableHead>Reserved</TableHead><TableHead>Available</TableHead><TableHead>Adjust</TableHead></TableRow></TableHeader><TableBody>{data.inventory.map((item) => <TableRow key={item.id}><TableCell><b>{item.productName}</b><small>Updated {new Date(item.updatedAt).toLocaleDateString("en-GB")}</small></TableCell><TableCell>{item.sku}</TableCell><TableCell>{item.optionName}<small>{item.size}</small></TableCell><TableCell>{item.stockOnHand}</TableCell><TableCell>{item.stockReserved}</TableCell><TableCell><Status value={item.available <= 0 ? "out_of_stock" : item.available <= item.reorderPoint ? "low_stock" : "in_stock"} /> <b>{item.available}</b></TableCell><TableCell><div className="admin-stock-actions"><button type="button" disabled={item.available < 1} onClick={() => void mutate({ action: "adjust_stock", id: item.id, quantity: -1 }, "Stock adjusted.")}>−1</button><button type="button" onClick={() => void mutate({ action: "adjust_stock", id: item.id, quantity: 1 }, "Stock adjusted.")}>+1</button><button type="button" onClick={() => void mutate({ action: "adjust_stock", id: item.id, quantity: 10 }, "Stock adjusted.")}>+10</button></div></TableCell></TableRow>)}</TableBody></Table></section>
          <section className="admin-panel">
            <div className="admin-panel-heading"><h2>Recent stock movements</h2><small>Latest 50</small></div>
            {data.movements.length ? <Table className="admin-table">
              <TableHeader><TableRow><TableHead>SKU</TableHead><TableHead>Change</TableHead><TableHead>Reason</TableHead><TableHead>Recorded</TableHead></TableRow></TableHeader>
              <TableBody>{data.movements.map((movement) => <TableRow key={movement.id}>
                <TableCell>{movement.sku}</TableCell><TableCell>{movement.quantity > 0 ? "+" : ""}{movement.quantity}</TableCell>
                <TableCell>{movement.movementType === "sale" ? "Paid order" : "Adjustment"}<small>{movement.note}</small></TableCell>
                <TableCell>{new Date(movement.createdAt).toLocaleString("en-GB")}</TableCell>
              </TableRow>)}</TableBody>
            </Table> : <p>Stock changes will appear here when an adjustment or sale is recorded.</p>}
          </section></TabsContent>

        <TabsContent value="questions" id="questions">
          <section className="admin-panel">
            <div className="admin-panel-heading">
              <div><small>Client service and trade enquiries</small><h2>Questions and quotation requests</h2></div>
              <b>{data.kpis.openQuestions} open</b>
            </div>
            <div className="admin-question-filters" role="group" aria-label="Filter inbox">
              <button type="button" aria-pressed={inboxFilter === "all"} className={inboxFilter === "all" ? "is-selected" : ""} onClick={() => setInboxFilter("all")}>All enquiries ({data.questions.length})</button>
              <button type="button" aria-pressed={inboxFilter === "quotes"} className={inboxFilter === "quotes" ? "is-selected" : ""} onClick={() => setInboxFilter("quotes")}>Pro quotes ({data.questions.filter((question) => question.subject.startsWith("[PRO QUOTE]")).length})</button><button type="button" aria-pressed={inboxFilter==="returns"} className={inboxFilter==="returns"?"is-selected":""} onClick={()=>setInboxFilter("returns")}>Account returns ({data.questions.filter(q=>q.id.startsWith("account-return:")).length})</button>
            </div>
            <Table className="admin-table admin-question-table">
              <TableHeader><TableRow><TableHead>Customer</TableHead><TableHead>Enquiry</TableHead><TableHead>Priority</TableHead><TableHead>Status</TableHead><TableHead>Received</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.questions.filter((question) => inboxFilter === "all" || (inboxFilter==="quotes"?question.subject.startsWith("[PRO QUOTE]"):question.id.startsWith("account-return:"))).map((question) => (
                  <QuestionRow question={question} mutate={mutate} key={question.id} />
                ))}
                {data.questions.filter((question) => inboxFilter === "all" || (inboxFilter==="quotes"?question.subject.startsWith("[PRO QUOTE]"):question.id.startsWith("account-return:"))).length === 0 &&
                  <TableRow><TableCell colSpan={5}>{inboxFilter === "quotes" ? "Quotation enquiries submitted through KALËTHON Pro appear here." : "Customer support and trade enquiries appear here."}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </section>
        </TabsContent>
        <TabsContent value="proofs" id="proofs"><ProofPanel quotes={data.questions} /></TabsContent>
        <TabsContent value="production" id="production"><ProductionPanel /></TabsContent>
        <TabsContent value="pricing" id="pricing"><PricingPanel questions={data.questions} /></TabsContent>
        <TabsContent value="handovers" id="handovers"><HandoverPanel /></TabsContent>
      </Tabs> : null}
    </section>
  </main>;
}

function OrdersTable({ orders, mutate, compact = false, canResolve=false }: { orders: CommerceOrder[]; mutate: (payload: Record<string, unknown>, success: string) => Promise<unknown>; compact?: boolean;canResolve?:boolean }) {
  const [selected, setSelected] = useState<CommerceOrder | null>(null);
  return <><Table className="admin-table"><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Total</TableHead><TableHead>Payment</TableHead><TableHead>Order status</TableHead><TableHead>Fulfilment</TableHead><TableHead>Date</TableHead></TableRow></TableHeader><TableBody>{orders.map((order) => <TableRow key={order.id}><TableCell><b>{order.orderNumber}</b>{order.inventoryHoldRevision&&<small className="admin-inventory-hold">{order.inventoryHoldRevision.startsWith("safety:")?"Safety withdrawal":"Inventory hold"} — do not dispatch</small>}{!compact && <button className="underline" type="button" aria-label={`Packing details for ${order.orderNumber}`} onClick={() => setSelected(order)}>Packing details</button>}</TableCell><TableCell><b>{order.customerName || "Customer"}</b><small>{order.customerEmail}</small></TableCell><TableCell>{money(order.total, order.currency.toUpperCase())}</TableCell><TableCell><Status value={order.paymentStatus} /></TableCell><TableCell>{compact ? <Status value={order.status} /> : <select aria-label={`Order status for ${order.orderNumber}`} value={order.status} onChange={(event) => void mutate({ action: "update_order", id: order.id, field: "status", previous: order.status, revision: order.statusRevision, value: event.target.value }, "Order status updated.")}>{["new","confirmed","in_production","completed","cancelled","refunded"].map((value) => <option value={value} key={value} disabled={value!==order.status&&(value==="completed"&&Boolean(order.inventoryHoldRevision)||value==="refunded"&&order.paymentStatus!=="refunded")}>{value.replace(/_/g," ")}</option>)}</select>}</TableCell><TableCell>{compact ? <Status value={order.fulfilmentStatus} /> : <select aria-label={`Fulfilment status for ${order.orderNumber}`} value={order.fulfilmentStatus} onChange={(event) => void mutate({ action: "update_order", id: order.id, field: "fulfilmentStatus", previous: order.fulfilmentStatus, revision: order.fulfilmentRevision, value: event.target.value }, "Fulfilment status updated.")}>{["unfulfilled","processing","packed","shipped","delivered","returned"].map((value) => <option value={value} key={value} disabled={value!==order.fulfilmentStatus&&Boolean(order.inventoryHoldRevision)&&["packed","shipped","delivered"].includes(value)}>{value}</option>)}</select>}</TableCell><TableCell>{new Date(order.createdAt).toLocaleDateString("en-GB")}</TableCell></TableRow>)}{orders.length === 0 && <TableRow><TableCell colSpan={7}>Paid Stripe orders will appear here automatically.</TableCell></TableRow>}</TableBody></Table>{selected && <OrderPackingDialog order={selected} onClose={() => setSelected(null)} onResolve={canResolve?async(revision,evidence)=>{if(await mutate({action:"resolve_inventory_hold",id:selected.id,revision,evidence,confirmed:true},"Inventory reconciliation recorded.")){setSelected(null);return true;}return false;}:undefined} />}</>;
}

function QuestionRow({ question, mutate }: { question: CommerceQuestion; mutate: (payload: Record<string, unknown>, success: string) => Promise<unknown> }) {
  return <TableRow><TableCell><b>{question.customerName}</b><small><a href={`mailto:${question.customerEmail}?subject=${encodeURIComponent(`Re: ${question.subject}`)}`}>{question.customerEmail}</a>{question.orderNumber ? ` · ${question.orderNumber}` : ""}</small></TableCell><TableCell className="admin-question-copy"><b>{question.subject}</b><small>{question.message}</small></TableCell><TableCell><select value={question.priority} onChange={(event) => void mutate({ action: "update_question", id: question.id, priority: event.target.value, status: question.status }, "Question updated.")}>{["low","normal","high","urgent"].map((value) => <option value={value} key={value}>{value}</option>)}</select></TableCell><TableCell><select value={question.status} onChange={(event) => void mutate({ action: "update_question", id: question.id, priority: question.priority, status: event.target.value }, "Question updated.")}>{["open","waiting","closed"].map((value) => <option value={value} key={value}>{value}</option>)}</select></TableCell><TableCell>{new Date(question.createdAt).toLocaleDateString("en-GB")}</TableCell></TableRow>;
}

function ProductEditor({ product, setProduct, close, save, archive }: { product: CommerceProduct; setProduct: (value: CommerceProduct) => void; close: () => void; save: () => Promise<void>; archive?: () => Promise<unknown> }) {
  const field = (key: keyof CommerceProduct, value: unknown) => setProduct({ ...product, [key]: value });
  return <section className="admin-product-editor" aria-label="Product editor"><div className="admin-editor-heading"><div><small>{product.id ? "Edit product" : "New product"}</small><h2>{product.name || "Untitled garment"}</h2></div><button type="button" onClick={close}>Close</button></div><div className="admin-editor-grid">
    <label>Product name<input value={product.name} onChange={(e) => field("name", e.target.value)} /></label><label>SKU<input value={product.sku} readOnly={Boolean(product.id)} onChange={(e) => field("sku", e.target.value)} /></label><label>Slug<input value={product.slug} readOnly={Boolean(product.id)} onChange={(e) => field("slug", e.target.value)} placeholder="Created from the name" /></label><label>Category<select value={product.category} onChange={(e) => field("category", e.target.value)}>{["Polos","Tops","Layers","Bottoms","Sets","Accessories"].map((item) => <option key={item}>{item}</option>)}</select></label><label>Product type<input value={product.productType} onChange={(e) => field("productType", e.target.value)} /></label><label>Image path<input value={product.image} onChange={(e) => field("image", e.target.value)} /></label><label>Price (£)<input type="number" min="0" step="1" value={product.price / 100} onChange={(e) => field("price", Math.round(Number(e.target.value) * 100))} /></label><label>Cost (£)<input type="number" min="0" step="1" value={product.cost / 100} onChange={(e) => field("cost", Math.round(Number(e.target.value) * 100))} /></label><label className="is-wide">Description<textarea value={product.description} onChange={(e) => field("description", e.target.value)} /></label><label className="admin-check"><input type="checkbox" checked={product.active} disabled={!product.id||!product.active} onChange={(e) => field("active", e.target.checked)} />Currently available on storefront</label><p className="admin-editor-notice">New and archived products stay unpublished. Existing SKU, slug and tracking identity are locked. Use SKU readiness before a separate release decision.</p><label className="admin-check"><input type="checkbox" checked={product.featured} onChange={(e) => field("featured", e.target.checked)} />Featured product</label><label className="admin-check"><input type="checkbox" checked={product.trackInventory} disabled={Boolean(product.id)} onChange={(e) => field("trackInventory", e.target.checked)} />Track inventory</label>
  </div><div className="admin-editor-actions">{archive && <button type="button" className="is-secondary" onClick={() => void archive()}>Archive product</button>}<button type="button" onClick={() => void save()}><Save />Save product</button></div></section>;
}

// Idempotent schema bootstrap.
//
// The deploy host provides the D1 binding, but nothing on the hosting side runs
// `drizzle/0000_stormy_nekra.sql` for us. Running the same DDL here — with
// IF NOT EXISTS everywhere — means the commerce tables exist the first time any
// request touches the database, on every host and in local development.

const DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS commerce_products (
    id text PRIMARY KEY NOT NULL,
    sku text NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    category text NOT NULL,
    product_type text NOT NULL,
    description text DEFAULT '' NOT NULL,
    image text NOT NULL,
    price integer NOT NULL,
    compare_at_price integer,
    cost integer DEFAULT 0 NOT NULL,
    active integer DEFAULT 1 NOT NULL,
    featured integer DEFAULT 0 NOT NULL,
    track_inventory integer DEFAULT 1 NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_products_sku_unique ON commerce_products (sku)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_products_slug_unique ON commerce_products (slug)`,
  `CREATE INDEX IF NOT EXISTS commerce_products_active_idx ON commerce_products (active)`,
  `CREATE INDEX IF NOT EXISTS commerce_products_category_idx ON commerce_products (category)`,
  `CREATE TABLE IF NOT EXISTS commerce_inventory (
    id text PRIMARY KEY NOT NULL,
    product_id text NOT NULL REFERENCES commerce_products(id) ON DELETE cascade,
    sku text NOT NULL,
    option_name text DEFAULT 'Standard' NOT NULL,
    size text DEFAULT 'All sizes' NOT NULL,
    colour text DEFAULT 'Standard' NOT NULL,
    stock_on_hand integer DEFAULT 0 NOT NULL,
    stock_reserved integer DEFAULT 0 NOT NULL,
    reorder_point integer DEFAULT 4 NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_inventory_sku_unique ON commerce_inventory (sku)`,
  `CREATE INDEX IF NOT EXISTS commerce_inventory_product_idx ON commerce_inventory (product_id)`,
  `CREATE TABLE IF NOT EXISTS commerce_checkout_requests (
    session_id TEXT NOT NULL, sku TEXT NOT NULL, expires_at INTEGER NOT NULL, next_check_at INTEGER NOT NULL DEFAULT 0, quantity INTEGER NOT NULL,
    CONSTRAINT checkout_stock_available CHECK (quantity > 0),
    PRIMARY KEY (session_id, sku)
  )`,
  `CREATE INDEX IF NOT EXISTS checkout_request_expiry ON commerce_checkout_requests (expires_at, next_check_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_checkout_allocations (
    session_id TEXT NOT NULL, inventory_id TEXT NOT NULL REFERENCES commerce_inventory(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (session_id, inventory_id)
  )`,
  `CREATE TABLE IF NOT EXISTS commerce_inventory_movements (
    id text PRIMARY KEY NOT NULL,
    inventory_id text NOT NULL REFERENCES commerce_inventory(id) ON DELETE cascade,
    movement_type text NOT NULL,
    quantity integer NOT NULL,
    reference text,
    note text DEFAULT '' NOT NULL,
    created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_inventory_movements_inventory_idx ON commerce_inventory_movements (inventory_id)`,
  `CREATE TABLE IF NOT EXISTS commerce_order_counter (
    id integer PRIMARY KEY, last_number integer NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS commerce_orders (
    id text PRIMARY KEY NOT NULL,
    order_number text NOT NULL,
    stripe_session_id text NOT NULL,
    status text DEFAULT 'new' NOT NULL,
    payment_status text DEFAULT 'paid' NOT NULL,
    fulfilment_status text DEFAULT 'unfulfilled' NOT NULL,
    customer_name text DEFAULT '' NOT NULL,
    customer_email text DEFAULT '' NOT NULL,
    currency text DEFAULT 'gbp' NOT NULL,
    subtotal integer DEFAULT 0 NOT NULL,
    shipping integer DEFAULT 0 NOT NULL,
    tax integer DEFAULT 0 NOT NULL,
    total integer DEFAULT 0 NOT NULL,
    shipping_address text DEFAULT '{}' NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_orders_number_unique ON commerce_orders (order_number)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_orders_stripe_unique ON commerce_orders (stripe_session_id)`,
  `CREATE INDEX IF NOT EXISTS commerce_orders_created_idx ON commerce_orders (created_at)`,
  `CREATE INDEX IF NOT EXISTS commerce_orders_fulfilment_page_idx ON commerce_orders (fulfilment_status, created_at, id)`,
  `CREATE INDEX IF NOT EXISTS commerce_orders_status_idx ON commerce_orders (status)`,
  `CREATE TABLE IF NOT EXISTS commerce_order_changes (
    id text PRIMARY KEY NOT NULL, order_id text NOT NULL REFERENCES commerce_orders(id) ON DELETE CASCADE,
    field text NOT NULL, previous text NOT NULL, value text NOT NULL, actor text NOT NULL, created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_order_changes_field_idx ON commerce_order_changes(order_id, field)`,
  `CREATE TABLE IF NOT EXISTS commerce_order_items (
    id text PRIMARY KEY NOT NULL,
    order_id text NOT NULL REFERENCES commerce_orders(id) ON DELETE cascade,
    product_id text REFERENCES commerce_products(id) ON DELETE set null,
    sku text DEFAULT '' NOT NULL,
    name text NOT NULL,
    quantity integer NOT NULL,
    unit_amount integer NOT NULL,
    total_amount integer NOT NULL,
    specification text DEFAULT '' NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_order_items_order_idx ON commerce_order_items (order_id)`,
  `CREATE TABLE IF NOT EXISTS commerce_questions (
    id text PRIMARY KEY NOT NULL,
    customer_name text NOT NULL,
    customer_email text NOT NULL,
    order_number text,
    subject text NOT NULL,
    message text NOT NULL,
    status text DEFAULT 'open' NOT NULL,
    priority text DEFAULT 'normal' NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_questions_status_idx ON commerce_questions (status)`,
  `CREATE INDEX IF NOT EXISTS commerce_questions_created_idx ON commerce_questions (created_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_pro_proofs (
    id text PRIMARY KEY NOT NULL,
    quote_question_id text NOT NULL REFERENCES commerce_questions(id) ON DELETE cascade,
    version integer NOT NULL,
    title text NOT NULL,
    specification text NOT NULL,
    artwork_path text DEFAULT '' NOT NULL,
    status text DEFAULT 'draft' NOT NULL,
    token_hash text,
    token_expires_at text,
    created_by text NOT NULL,
    customer_name text DEFAULT '' NOT NULL,
    customer_decision_note text DEFAULT '' NOT NULL,
    customer_decided_at text,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_pro_proofs_quote_version_unique ON commerce_pro_proofs (quote_question_id, version)`,
  `CREATE INDEX IF NOT EXISTS commerce_pro_proofs_quote_idx ON commerce_pro_proofs (quote_question_id, version)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_pro_proofs_token_unique ON commerce_pro_proofs (token_hash)`,
  `CREATE TABLE IF NOT EXISTS commerce_pro_proof_events (
    id text PRIMARY KEY NOT NULL,
    proof_id text NOT NULL REFERENCES commerce_pro_proofs(id) ON DELETE cascade,
    kind text NOT NULL,
    actor text NOT NULL,
    message text DEFAULT '' NOT NULL,
    created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_pro_proof_events_proof_idx ON commerce_pro_proof_events (proof_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_production_plans (
    id text PRIMARY KEY NOT NULL,
    quote_question_id text NOT NULL REFERENCES commerce_questions(id) ON DELETE restrict,
    proof_id text NOT NULL UNIQUE REFERENCES commerce_pro_proofs(id) ON DELETE restrict,
    reference text NOT NULL UNIQUE,
    planned_quantity integer NOT NULL,
    supplier text NOT NULL DEFAULT '',
    target_date text NOT NULL,
    notes text NOT NULL DEFAULT '',
    status text NOT NULL DEFAULT 'draft',
    supplier_confirmed integer NOT NULL DEFAULT 0,
    technical_checked integer NOT NULL DEFAULT 0,
    commercial_checked integer NOT NULL DEFAULT 0,
    quality_checked integer NOT NULL DEFAULT 0,
    version integer NOT NULL DEFAULT 1,
    created_by text NOT NULL,
    updated_by text NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_production_plans_quote_unique ON commerce_production_plans (quote_question_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_production_plans_proof_unique ON commerce_production_plans (proof_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_production_plans_reference_unique ON commerce_production_plans (reference)`,
  `CREATE INDEX IF NOT EXISTS commerce_production_plans_status_idx ON commerce_production_plans (status, target_date)`,
  `CREATE TABLE IF NOT EXISTS commerce_production_events (
    id text PRIMARY KEY NOT NULL,
    plan_id text NOT NULL REFERENCES commerce_production_plans(id) ON DELETE cascade,
    action text NOT NULL,
    actor text NOT NULL,
    detail text NOT NULL DEFAULT '',
    created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_production_events_plan_idx ON commerce_production_events (plan_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_trade_prices (
    id text PRIMARY KEY NOT NULL,
    quote_question_id text NOT NULL REFERENCES commerce_questions(id) ON DELETE restrict,
    reference text NOT NULL UNIQUE,
    revision integer NOT NULL,
    status text NOT NULL DEFAULT 'draft',
    lines_json text NOT NULL,
    shipping_pence integer NOT NULL,
    discount_bps integer NOT NULL,
    tax_rate_bps integer NOT NULL,
    subtotal_pence integer NOT NULL,
    discount_pence integer NOT NULL,
    tax_pence integer NOT NULL,
    total_pence integer NOT NULL,
    cost_pence integer NOT NULL,
    valid_until text NOT NULL,
    notes text NOT NULL DEFAULT '',
    cost_reviewed integer NOT NULL DEFAULT 0,
    tax_reviewed integer NOT NULL DEFAULT 0,
    created_by text NOT NULL,
    updated_at text NOT NULL,
    created_at text NOT NULL,
    UNIQUE(quote_question_id, revision)
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_prices_question_idx ON commerce_trade_prices (quote_question_id, revision)`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_prices_status_idx ON commerce_trade_prices (status, valid_until)`,
  `CREATE TABLE IF NOT EXISTS commerce_trade_price_events (
    id text PRIMARY KEY NOT NULL,
    price_id text NOT NULL REFERENCES commerce_trade_prices(id) ON DELETE cascade,
    action text NOT NULL,
    actor text NOT NULL,
    detail text NOT NULL DEFAULT '',
    created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_price_events_price_idx ON commerce_trade_price_events (price_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_trade_price_reviews (
    id text PRIMARY KEY NOT NULL,
    price_id text NOT NULL UNIQUE REFERENCES commerce_trade_prices(id) ON DELETE restrict,
    token_hash text UNIQUE,
    token_expires_at text,
    status text NOT NULL DEFAULT 'issued',
    customer_name text NOT NULL DEFAULT '',
    customer_note text NOT NULL DEFAULT '',
    responded_at text,
    issued_by text NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_trade_price_reviews_price_unique ON commerce_trade_price_reviews (price_id)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS commerce_trade_price_reviews_token_unique ON commerce_trade_price_reviews (token_hash)`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_price_reviews_status_idx ON commerce_trade_price_reviews (status, token_expires_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_trade_review_events (
    id text PRIMARY KEY NOT NULL,
    review_id text NOT NULL REFERENCES commerce_trade_price_reviews(id) ON DELETE cascade,
    action text NOT NULL,
    actor text NOT NULL,
    message text NOT NULL DEFAULT '',
    created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_review_events_review_idx ON commerce_trade_review_events (review_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_trade_handovers (
    id text PRIMARY KEY NOT NULL,
    quote_question_id text NOT NULL UNIQUE REFERENCES commerce_questions(id) ON DELETE restrict,
    source_price_id text NOT NULL UNIQUE REFERENCES commerce_trade_prices(id) ON DELETE restrict,
    source_review_id text NOT NULL UNIQUE REFERENCES commerce_trade_price_reviews(id) ON DELETE restrict,
    reference text NOT NULL UNIQUE,
    buyer_legal_name text NOT NULL,
    buyer_email text NOT NULL,
    billing_address text NOT NULL,
    delivery_address text NOT NULL DEFAULT '',
    billing_country text NOT NULL,
    purchase_order_reference text NOT NULL DEFAULT '',
    deposit_bps integer NOT NULL DEFAULT 0,
    notes text NOT NULL DEFAULT '',
    snapshot_json text NOT NULL,
    status text NOT NULL DEFAULT 'draft',
    buyer_details_reviewed integer NOT NULL DEFAULT 0,
    vat_treatment_reviewed integer NOT NULL DEFAULT 0,
    payment_terms_reviewed integer NOT NULL DEFAULT 0,
    specification_reviewed integer NOT NULL DEFAULT 0,
    version integer NOT NULL DEFAULT 1,
    created_by text NOT NULL,
    updated_by text NOT NULL,
    created_at text NOT NULL,
    updated_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_handovers_stage_idx ON commerce_trade_handovers (status, updated_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_trade_handover_events (
    id text PRIMARY KEY NOT NULL,
    handover_id text NOT NULL REFERENCES commerce_trade_handovers(id) ON DELETE cascade,
    action text NOT NULL,
    actor text NOT NULL,
    detail text NOT NULL DEFAULT '',
    created_at text NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS commerce_trade_handover_events_id_idx ON commerce_trade_handover_events (handover_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS commerce_webhook_events (
    id text PRIMARY KEY NOT NULL,
    event_type text NOT NULL,
    processed_at text NOT NULL
  )`,
];

let applied: Promise<void> | null = null;

export async function ensureCommerceSchema(database: D1Database) {
  applied ??= (async () => {
    for (const statement of DDL) {
      await database.prepare(statement).run();
    }
  })().catch((error) => {
    applied = null;
    throw error;
  });
  return applied;
}

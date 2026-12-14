type Table={name:string;columns:string[]};
type Group={id:string;title:string;source:string;tables:Table[];objects?:{name:string;type:"index"|"trigger"}[]};
const table=(name:string,columns:string):Table=>({name,columns:columns.split(" ")});
// Fixed source-owned identifiers only. Never use caller-supplied SQL or select record data.
export const schemaGroups:Group[]=[
 {id:"commerce",title:"Commerce and reservation ledger",source:"db/bootstrap.ts + drizzle/0000_stormy_nekra.sql",tables:[
 table("commerce_products","id sku slug active price track_inventory updated_at"),table("commerce_inventory","id product_id sku option_name size colour stock_on_hand stock_reserved updated_at"),table("commerce_inventory_movements","id inventory_id movement_type quantity reference created_at"),table("commerce_checkout_requests","session_id sku expires_at next_check_at quantity"),table("commerce_checkout_allocations","session_id inventory_id quantity"),table("commerce_orders","id order_number stripe_session_id payment_status fulfilment_status customer_email total"),table("commerce_order_items","id order_id sku quantity"),table("commerce_order_changes","id order_id field value actor"),table("commerce_webhook_events","id event_type processed_at"),table("commerce_questions","id customer_email subject status")],objects:[{name:"commerce_products_sku_unique",type:"index"},{name:"commerce_inventory_sku_unique",type:"index"},{name:"commerce_orders_stripe_unique",type:"index"}]},
 {id:"factory",title:"Factory and warehouse evidence",source:"db/manufacturing-samples.ts + db/factory-operations.ts + db/warehouse-receipts.ts",tables:[table("commerce_manufacturing_sample_revisions","sample_id version status details_json"),table("commerce_factory_record_revisions","record_id version kind status details_json"),table("commerce_warehouse_receipts","id supplier_id costing_id costing_version sample_id sample_version model lot quantity planned received_by"),table("commerce_warehouse_count_reviews","receipt_id counted damaged reviewed_by")],objects:[{name:"commerce_receipt_delivery_line",type:"index"}]},
 {id:"procurement",title:"Independent purchase authorisations",source:"db/migrations/20261212_purchase_authorisations.sql",tables:[table("commerce_purchase_authorisations","id costing_id costing_version supplier_id supplier_version sample_id sample_version input_json pins_json requested_by"),table("commerce_purchase_reviews","request_id decision reviewed_by reviewed_at")],objects:[{name:"commerce_purchase_authorisations_time",type:"index"}]},
 {id:"account",title:"Private account edit and launch consent",source:"db/migrations/20261212_account_edit.sql",tables:[table("commerce_customer_edits","customer_email revision slugs_json updated_at"),table("commerce_launch_preferences","customer_email revision opted_in consent_version updated_at"),table("commerce_launch_preference_events","customer_email revision opted_in consent_version recorded_at")],objects:[{name:"commerce_launch_preference_insert",type:"trigger"},{name:"commerce_launch_preference_update",type:"trigger"}]},
 {id:"ai",title:"Distributed paid AI admission",source:"db/migrations/20261212_ai_admission.sql",tables:[table("commerce_ai_daily_admissions","service utc_day admitted")]},
 {id:"stock",title:"Controlled receipt stock posting",source:"db/migrations/20261212_receipt_stock_release.sql",tables:[table("commerce_receipt_stock_releases","id receipt_id purchase_id supplier_id lot_key sku inspection_id inspection_version quantity counts_json evidence_json posted_at")]},
 {id:"partner",title:"Partner trade request register",source:"db/migrations/20261212_partner_trade.sql",tables:[table("commerce_partner_trade_requests","id partner_id external_id division request_json received_at utc_day"),table("commerce_partner_trade_reviews","request_id decision reviewed_by reviewed_at")],objects:[{name:"commerce_partner_trade_day",type:"index"},{name:"commerce_partner_trade_received",type:"index"}]},
 {id:"pro-account",title:"Professional account tracking",source:"db/migrations/20261213_pro_account.sql",tables:[table("commerce_pro_account_links","id question_id owner_email request_id fingerprint department category product quantity created_at")],objects:[{name:"commerce_pro_account_owner_page",type:"index"}]},
 {id:"membership",title:"Membership trial ledger",source:"db/migrations/20261213_membership_trial.sql",tables:[table("commerce_memberships","customer_email revision active terms_version joined_at changed_at"),table("commerce_membership_events","customer_email revision active terms_version changed_at"),table("commerce_trial_points","id order_id order_number customer_email kind points rate paid_pence refund_pence membership_revision evidence_at actor created_at")],objects:[{name:"commerce_membership_insert",type:"trigger"},{name:"commerce_membership_update",type:"trigger"},{name:"commerce_trial_points_owner",type:"index"}]},
 {id:"supplier-orders",title:"Supplier order evidence",source:"db/migrations/20261213_supplier_order_evidence.sql",tables:[table("commerce_supplier_orders","id purchase_id reference input_json pins_json prepared_by prepared_at"),table("commerce_supplier_order_events","order_id version state document_ref note actor recorded_at")],objects:[{name:"commerce_supplier_orders_time",type:"index"}]},
 {id:"team-templates",title:"Main-site reusable team kit templates",source:"db/migrations/20261213_team_templates.sql",tables:[table("commerce_team_templates","id owner_email sport primary_colour secondary_colour pattern quantity created_at")],objects:[{name:"commerce_team_templates_owner",type:"index"}]},
 {id:"publication",title:"Controlled product publication",source:"db/migrations/20261212_publication.sql",tables:[table("commerce_publication_requests","id product_id sku product_revision release_id price quantity references_json requested_by"),table("commerce_publication_reviews","request_id decision reviewed_by reviewed_at"),table("commerce_publication_events","id request_id release_id actor published_at")]}
];
export type SchemaCheck={id:string;title:string;source:string;state:"present"|"missing"|"drift"|"unavailable";missing:string[];detail:string};
export async function readSchemaReadiness(db:D1Database|null|undefined):Promise<SchemaCheck[]>{
 return Promise.all(schemaGroups.map(async group=>{
  const base={id:group.id,title:group.title,source:group.source};
  if(!db)return {...base,state:"unavailable",missing:[],detail:"D1 binding unavailable."};
  try{
   const required=[...group.tables.map(t=>({name:t.name,type:"table"})),...(group.objects??[])];
   const objects=await db.prepare("SELECT name,type FROM sqlite_master WHERE name IN ("+required.map(()=>"?").join(",")+")").bind(...required.map(x=>x.name)).all<{name:string;type:string}>();
   if(objects.success===false)throw Error("Schema read unavailable");
   const found=new Map((objects.results??[]).map(x=>[x.name,x.type]));
   const missing=required.filter(x=>found.get(x.name)!==x.type).map(x=>x.type+" "+x.name);
   if(missing.length)return {...base,state:"missing",missing,detail:"Required schema objects are absent or the wrong type."};
   const drift:string[]=[];
   for(const t of group.tables){
    // LIMIT 0 validates the referenced columns without reading customer, supplier or order rows.
    try{const result=await db.prepare("SELECT "+t.columns.join(",")+" FROM "+t.name+" LIMIT 0").all();if(result.success===false)throw Error();}
    catch{drift.push("Column check: "+t.name);}
   }
   return drift.length?{...base,state:"drift",missing:drift,detail:"Table exists but the expected column contract could not be read."}:{...base,state:"present",missing:[],detail:"Required object names and selected columns are readable. Constraints, trigger definitions, data integrity and migration history are not verified."};
  }catch{return {...base,state:"unavailable",missing:[],detail:"Schema metadata could not be read."};}
 }));
}

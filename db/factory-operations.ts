import type {FactoryRecord,Kind,Status} from "@/lib/factory-operations";
export const factoryDDL=[
 "CREATE TABLE IF NOT EXISTS commerce_factory_record_revisions (record_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>=1), kind TEXT NOT NULL CHECK(kind IN ('supplier','costing','inspection')), status TEXT NOT NULL CHECK(status IN ('draft','submitted','reviewed','rejected','suspended','quarantined')), details_json TEXT NOT NULL, created_by TEXT NOT NULL, actor TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY(record_id,version))",
 "CREATE INDEX IF NOT EXISTS commerce_factory_records_kind_time ON commerce_factory_record_revisions(kind,created_at,record_id,version)"
] as const;
type Row={record_id:string;version:number;kind:Kind;status:Status;details_json:string;created_by:string;actor:string;note:string;created_at:string};
const parse=(r:Row):FactoryRecord=>({id:r.record_id,version:r.version,kind:r.kind,status:r.status,details:JSON.parse(r.details_json) as Record<string,string>,createdBy:r.created_by,actor:r.actor,note:r.note,at:r.created_at});
export async function ensureFactorySchema(db:D1Database){for(const s of factoryDDL)await db.prepare(s).run();}
export async function latestFactoryRecord(db:D1Database,id:string){const r=await db.prepare("SELECT * FROM commerce_factory_record_revisions WHERE record_id=? ORDER BY version DESC LIMIT 1").bind(id).first<Row>();return r?parse(r):null;}
export async function factoryHistory(db:D1Database,id:string){const r=await db.prepare("SELECT * FROM commerce_factory_record_revisions WHERE record_id=? ORDER BY version DESC LIMIT 100").bind(id).all<Row>();return (r.results??[]).map(parse);}
export async function listFactoryRecords(db:D1Database,kind:Kind){
 const r=await db.prepare("SELECT s.* FROM commerce_factory_record_revisions s WHERE s.kind=? AND NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions n WHERE n.record_id=s.record_id AND n.version>s.version) ORDER BY s.created_at DESC,s.record_id LIMIT 100").bind(kind).all<Row>();
 return (r.results??[]).map(parse);
}
// A reported failure cannot be erased by recording another passing inspection.
const failedLotSql="SELECT 1 FROM commerce_factory_record_revisions i JOIN commerce_factory_record_revisions c ON c.record_id=json_extract(i.details_json,'$.costingId') AND c.kind='costing' WHERE i.kind='inspection' AND json_extract(i.details_json,'$.decision')='fail' AND lower(trim(json_extract(i.details_json,'$.lot')))=lower(trim(?)) AND json_extract(c.details_json,'$.supplierId')=? LIMIT 1";
export async function hasFailedLot(db:D1Database,supplierId:string,lot:string){return Boolean(await db.prepare(failedLotSql).bind(lot,supplierId).first());}
// All dependency checks are revalidated in the same SQL statement as the append.
export type Dependency={table:"factory"|"sample";id:string;version:number};
export async function persistFactoryRecord(db:D1Database,r:FactoryRecord,expected:number,deps:Dependency[]){
 if(r.version!==expected+1)throw Error("Invalid revision.");
 const conditions:string[]=[],args:(string|number)[]=[r.id,r.version,r.kind,r.status,JSON.stringify(r.details),r.createdBy,r.actor,r.note,r.at];
 if(expected===0){conditions.push("NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions WHERE record_id=?)");args.push(r.id);}
 else{conditions.push("EXISTS (SELECT 1 FROM commerce_factory_record_revisions WHERE record_id=? AND version=?) AND NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions WHERE record_id=? AND version>?)");args.push(r.id,expected,r.id,expected);}
 for(const d of deps){
  const table=d.table==="sample"?"commerce_manufacturing_sample_revisions":"commerce_factory_record_revisions";
  const key=d.table==="sample"?"sample_id":"record_id";
  conditions.push("EXISTS (SELECT 1 FROM "+table+" WHERE "+key+"=? AND version=?) AND NOT EXISTS (SELECT 1 FROM "+table+" WHERE "+key+"=? AND version>?)");
  args.push(d.id,d.version,d.id,d.version);
 }
 if(r.kind==="inspection"&&r.details.decision==="pass"&&["draft","submitted","reviewed"].includes(r.status)){
  if(!r.details._supplierId)throw Error("Inspection evidence is not pinned to a supplier.");
  conditions.push("NOT EXISTS ("+failedLotSql+")");args.push(r.details.lot,r.details._supplierId);
 }
 const sql="INSERT INTO commerce_factory_record_revisions (record_id,version,kind,status,details_json,created_by,actor,note,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE "+conditions.join(" AND ");
 const result=await db.prepare(sql).bind(...args).run();
 if(result.meta?.changes!==1)throw Error("Record or dependency changed. Refresh and review again.");
 return r;
}

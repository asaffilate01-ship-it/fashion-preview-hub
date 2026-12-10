import type {SampleRevision,SampleDetails,SampleStatus} from "@/lib/manufacturing-sample-policy";
export const sampleDDL=[
 `CREATE TABLE IF NOT EXISTS commerce_manufacturing_sample_revisions (
  sample_id TEXT NOT NULL, version INTEGER NOT NULL CHECK(version>=1),
  status TEXT NOT NULL CHECK(status IN ('draft','submitted','changes-requested','sample-approved')),
  details_json TEXT NOT NULL, created_by TEXT NOT NULL, actor TEXT NOT NULL, note TEXT NOT NULL, created_at TEXT NOT NULL,
  PRIMARY KEY(sample_id,version)
 )`,
 `CREATE INDEX IF NOT EXISTS commerce_manufacturing_sample_time_idx ON commerce_manufacturing_sample_revisions(created_at,sample_id,version)`
] as const;
type Row={sample_id:string;version:number;status:SampleStatus;details_json:string;created_by:string;actor:string;note:string;created_at:string};
const read=(r:Row):SampleRevision=>({id:r.sample_id,version:r.version,status:r.status,details:JSON.parse(r.details_json) as SampleDetails,createdBy:r.created_by,actor:r.actor,note:r.note,at:r.created_at});
export async function ensureSampleSchema(db:D1Database){for(const sql of sampleDDL)await db.prepare(sql).run();}
export async function listSamples(db:D1Database){
 const r=await db.prepare(`SELECT s.* FROM commerce_manufacturing_sample_revisions s WHERE NOT EXISTS
  (SELECT 1 FROM commerce_manufacturing_sample_revisions n WHERE n.sample_id=s.sample_id AND n.version>s.version)
  ORDER BY s.created_at DESC,s.sample_id LIMIT 50`).all<Row>();
 return (r.results??[]).map(read);
}
export async function sampleHistory(db:D1Database,id:string){
 const r=await db.prepare("SELECT * FROM commerce_manufacturing_sample_revisions WHERE sample_id=? ORDER BY version DESC LIMIT 100").bind(id).all<Row>();
 return (r.results??[]).map(read);
}
export async function latestSample(db:D1Database,id:string){const row=await db.prepare("SELECT * FROM commerce_manufacturing_sample_revisions WHERE sample_id=? ORDER BY version DESC LIMIT 1").bind(id).first<Row>();return row?read(row):null;}
const insert="INSERT INTO commerce_manufacturing_sample_revisions (sample_id,version,status,details_json,created_by,actor,note,created_at)";
const values=(r:SampleRevision)=>[r.id,r.version,r.status,JSON.stringify(r.details),r.createdBy,r.actor,r.note,r.at];
export async function createSample(db:D1Database,details:SampleDetails,actor:string){
 const email=actor.trim().toLowerCase();
 const row:SampleRevision={id:crypto.randomUUID(),version:1,status:"draft",details,createdBy:email,actor:email,note:"Created draft evidence record",at:new Date().toISOString()};
 await db.prepare(insert+" VALUES (?,?,?,?,?,?,?,?)").bind(...values(row)).run();return row;
}
/** Atomic append guarded by the last observed version. No revision can be overwritten or deleted. */
export async function appendSample(db:D1Database,next:SampleRevision,expectedVersion:number){
 if(next.version!==expectedVersion+1)throw Error("Invalid sample revision.");
 const saved=await db.prepare(insert+` SELECT ?,?,?,?,?,?,?,? WHERE EXISTS
  (SELECT 1 FROM commerce_manufacturing_sample_revisions WHERE sample_id=? AND version=?)
  AND NOT EXISTS (SELECT 1 FROM commerce_manufacturing_sample_revisions WHERE sample_id=? AND version>?)`).bind(...values(next),next.id,expectedVersion,next.id,expectedVersion).run();
 if(saved.meta?.changes!==1)throw Error("Sample changed. Reload the latest revision and retry.");
 return next;
}

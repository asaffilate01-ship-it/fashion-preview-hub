import type {Failure,CorrectiveInput,CorrectiveCase} from "@/lib/corrective-actions";
export const correctiveDDL=[
 "CREATE TABLE IF NOT EXISTS commerce_corrective_cases (id TEXT PRIMARY KEY, failure_id TEXT NOT NULL, failure_version INTEGER NOT NULL CHECK(failure_version>=1), containment TEXT NOT NULL, cause TEXT NOT NULL, correction TEXT NOT NULL, reinspection TEXT NOT NULL, result TEXT NOT NULL CHECK(result IN ('pass','fail')), submitted_by TEXT NOT NULL, submitted_at TEXT NOT NULL, FOREIGN KEY(failure_id,failure_version) REFERENCES commerce_factory_record_revisions(record_id,version))",
 "CREATE UNIQUE INDEX IF NOT EXISTS commerce_corrective_report_unique ON commerce_corrective_cases(failure_id,lower(trim(reinspection)))",
 "CREATE TABLE IF NOT EXISTS commerce_corrective_reviews (case_id TEXT PRIMARY KEY REFERENCES commerce_corrective_cases(id), decision TEXT NOT NULL CHECK(decision IN ('accepted-evidence','further-action')), note TEXT NOT NULL, reviewed_by TEXT NOT NULL, reviewed_at TEXT NOT NULL)",
 "CREATE INDEX IF NOT EXISTS commerce_corrective_failure_idx ON commerce_corrective_cases(failure_id,submitted_at)"
] as const;
export async function ensureCorrectiveSchema(db:D1Database){for(const q of correctiveDDL)await db.prepare(q).run();}
const failureSelect="SELECT i.record_id AS id,i.version,json_extract(c.details_json,'$.supplierId') AS supplierId,json_extract(i.details_json,'$.costingId') AS costingId,json_extract(i.details_json,'$.lot') AS lot,json_extract(i.details_json,'$.report') AS report,i.created_at AS at FROM commerce_factory_record_revisions i JOIN commerce_factory_record_revisions c ON c.record_id=json_extract(i.details_json,'$.costingId') AND c.kind='costing' AND c.version=(SELECT MAX(n.version) FROM commerce_factory_record_revisions n WHERE n.record_id=c.record_id) WHERE i.kind='inspection' AND json_extract(i.details_json,'$.decision')='fail'";
export async function listFailures(db:D1Database){return (await db.prepare(failureSelect+" AND i.version=(SELECT MAX(n.version) FROM commerce_factory_record_revisions n WHERE n.record_id=i.record_id) ORDER BY i.created_at DESC,i.record_id LIMIT 100").all<Failure>()).results??[];}
const caseSelect="SELECT c.id,c.failure_id AS failureId,c.failure_version AS failureVersion,c.containment,c.cause,c.correction,c.reinspection,c.result,c.submitted_by AS submittedBy,c.submitted_at AS submittedAt,r.decision,r.reviewed_by AS reviewedBy,r.reviewed_at AS reviewedAt,r.note AS reviewNote FROM commerce_corrective_cases c LEFT JOIN commerce_corrective_reviews r ON r.case_id=c.id";
export async function listCorrectiveCases(db:D1Database,failureId:string){return (await db.prepare(caseSelect+" WHERE c.failure_id=? ORDER BY c.submitted_at DESC,c.id LIMIT 100").bind(failureId).all<CorrectiveCase>()).results??[];}
export async function getCorrectiveCase(db:D1Database,id:string){return db.prepare(caseSelect+" WHERE c.id=?").bind(id).first<CorrectiveCase>();}
export async function submitCorrective(db:D1Database,input:CorrectiveInput,actor:string,now:string){
 const id=crypto.randomUUID(),email=actor.trim().toLowerCase();
 const inserted=await db.prepare("INSERT INTO commerce_corrective_cases (id,failure_id,failure_version,containment,cause,correction,reinspection,result,submitted_by,submitted_at) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM commerce_factory_record_revisions WHERE record_id=? AND version=? AND kind='inspection' AND json_extract(details_json,'$.decision')='fail' AND lower(trim(json_extract(details_json,'$.report')))<>lower(trim(?))) AND NOT EXISTS (SELECT 1 FROM commerce_factory_record_revisions WHERE record_id=? AND version>?) ON CONFLICT DO NOTHING").bind(id,input.failureId,input.failureVersion,input.containment,input.cause,input.correction,input.reinspection,input.result,email,now,input.failureId,input.failureVersion,input.reinspection,input.failureId,input.failureVersion).run();
 if(inserted.meta?.changes!==1)throw Error("Failure revision changed or report already recorded. Use a distinct new reinspection report.");
 return getCorrectiveCase(db,id);
}
export async function reviewCorrective(db:D1Database,id:string,input:{decision:"accepted-evidence"|"further-action";note:string},actor:string,now:string){
 const email=actor.trim().toLowerCase();
 const saved=await db.prepare("INSERT INTO commerce_corrective_reviews (case_id,decision,note,reviewed_by,reviewed_at) SELECT id,?,?,?,? FROM commerce_corrective_cases WHERE id=? AND lower(trim(submitted_by))<>? AND (?='further-action' OR result='pass') AND NOT EXISTS (SELECT 1 FROM commerce_corrective_reviews WHERE case_id=?)").bind(input.decision,input.note,email,now,id,email,input.decision,id).run();
 if(saved.meta?.changes!==1)throw Error("Independent review required, failed reinspection or review already recorded.");
 return getCorrectiveCase(db,id);
}

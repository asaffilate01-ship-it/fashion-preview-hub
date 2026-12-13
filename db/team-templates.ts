import type {TeamTemplate,TeamTemplateStyle} from "@/lib/team-designer";
type Row=Omit<TeamTemplateStyle,"primary"|"secondary">&{id:string;createdAt:string;primaryColour:TeamTemplateStyle["primary"];secondaryColour:TeamTemplateStyle["secondary"]};
export async function listTeamTemplates(db:D1Database,email:string):Promise<TeamTemplate[]>{
 const result=await db.prepare("SELECT id,sport,primary_colour AS primaryColour,secondary_colour AS secondaryColour,pattern,quantity,created_at AS createdAt FROM commerce_team_templates WHERE owner_email=? ORDER BY created_at DESC,id DESC LIMIT 30").bind(email).all<Row>();
 return (result.results??[]).map(({id,createdAt,sport,primaryColour,secondaryColour,pattern,quantity})=>({id,createdAt,style:{sport,primary:primaryColour,secondary:secondaryColour,pattern,quantity}}));
}
export async function saveTeamTemplate(db:D1Database,email:string,s:TeamTemplateStyle,now:string){
 const args=[email,s.sport,s.primary,s.secondary,s.pattern,s.quantity];
 const result=await db.prepare("INSERT INTO commerce_team_templates(id,owner_email,sport,primary_colour,secondary_colour,pattern,quantity,created_at) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM commerce_team_templates WHERE owner_email=?)<30 ON CONFLICT(owner_email,sport,primary_colour,secondary_colour,pattern,quantity) DO NOTHING").bind(crypto.randomUUID(),...args,now,email).run();
 if(result.meta?.changes===1)return "saved" as const;
 const row=await db.prepare("SELECT id FROM commerce_team_templates WHERE owner_email=? AND sport=? AND primary_colour=? AND secondary_colour=? AND pattern=? AND quantity=?").bind(...args).first<{id:string}>();
 return row?"existing" as const:"limit" as const;
}
export async function deleteTeamTemplate(db:D1Database,email:string,id:string){
 await db.prepare("DELETE FROM commerce_team_templates WHERE owner_email=? AND id=?").bind(email,id).run();
 // Missing or foreign ID is an identical idempotent result.
}

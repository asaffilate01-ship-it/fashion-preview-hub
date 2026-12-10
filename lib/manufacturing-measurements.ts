// Exact transcription of PDF v0.2 pages 102–160, using half-centimetre integers.
// Source SHA-256: 679e816088f8be633eb716cd4e472026a641412629a4fd87eb56d6547334ed6c
// All values are draft prototype targets, never approved patterns or customer fit guarantees.
export const measurementRevision="0.2";
export const measurementSourceSha256="679e816088f8be633eb716cd4e472026a641412629a4fd87eb56d6547334ed6c";
export const measurementNotice="DRAFT — supplier sampling only. Finished, relaxed, conditioned garment measurements in cm, not body measurements. No bulk manufacture, performance claim or retail size publication authorised.";
const headers=[["Size","A Chest","B Waist","C Hem","D Shoulder","E Length","F Sleeve"],["Size","A Waist","B Hip","C Rise","D Inseam","E Opening","F Thigh"],["UK","A Waist","B Hip","C Length","D Hem","Liner inseam"],["UK","A Bust","B Waist","C Hem","D Length","E Shoulder"],["UK","A Bust","B Band","C Length","D Strap","E Band ht"],["UK/US band","EU ref","B Band (flat)","D Strap","E Band ht"]];
const deltas=[[6,6,6,6,8,8],[2,1,1,2,1,1],[1,2,2,1,2,1],[1,1,1,1,1,1],[4,4,4,6,6,6,6,6,6],[3,4,4,6,6,6,4,5,5],[1,1,1,1,1,1,1,1,1],[1,2,1,1,2,1,1,1,2],[0,1,1,0,1,1],[3,4,4,6,6,6,4,6,6],[1,0,1,1,0,1,1,1,0],[5,5,4,5,5,5,4,5],[5,5,5,5,6,5,5,5],[1,1,1,1,1,1,1,1],[0,0,0,0,0,0,0,0],[2,2,2,2,2,2,2,2],[3,3,4,5,6,6,4,4,5],[0,0,0,0,0,0,0,0,0],[1,1,2,2,3,2,2,1,2],[3,4,4,6,6,6,6,6,6],[3,3,5,5,6,5,5,4,5],[3,3,5,5,7,6,5,4,5],[3,3,4,4,6,5,4,4,4],[3,3,4,5,6,5,4,4,5],[5,6,5,5,7,7],[4,3,4,5,6,5,5,6,5],[4,5,4,4,5,5,4,4],[5,4,5,4,6,4,4,5],[0,1,1,0,1,1,1,0],[4,4,3,6,6,5,6,6,5],[3,3,4,5,6,5,4,4,4],[2,2,2,2,2,2,2,2,2],[3,4,4,5,6,5,6,5,6],[4,2,4,4,5,5,5,4,4],[10,10,10,10,10,10,10,10],[5,4,4,4,4,5,4,4]];
// Column encoding: initial half-unit value:delta vector index; "-" = not applicable.
const data=`P-HOOD|Pullover hoodie|KL-L01|Relaxed|m:0:108:0,108:0,100:0,95:1,137:2,128:3|w:0:102:4,102:4,105:5,85:6,124:7,115:6
P-ZIP|Full-zip hoodie|KL-L02|Regular|m:0:100:0,100:0,94:0,89:1,135:2,128:3|w:0:94:4,94:4,97:5,77:6,120:7,115:6
P-SWEAT|Crew sweatshirt / walkout top|KL-L03,KL-F05|Relaxed|m:0:104:0,104:0,96:0,93:1,135:2,126:3|w:0:98:4,98:4,101:5,81:6,120:7,113:6
P-TEE|Premium cotton T-shirt|KL-L04|Regular|m:0:98:0,96:0,98:0,87:1,139:2,43:8|w:0:92:4,90:4,95:9,73:6,120:7,36:10
P-POLO|Signature cotton polo|KL-L05|Regular|m:0:96:0,94:0,96:0,85:1,141:2,45:8|w:0:90:4,88:4,93:9,71:6,122:7,38:10
P-LSPOLO|Long-sleeve polo|KL-L06|Regular|m:0:96:0,94:0,96:0,85:1,141:2,126:3|w:0:90:4,88:4,93:9,71:6,122:7,113:6
P-JOG|Lifestyle jogging pants|KL-L07,KL-L08|Regular tapered|m:1:65:11,101:12,56:13,152:14,24:13,60:15|w:1:58:16,99:5,53:6,144:17,21:6,56:18
P-TRACK|Lifestyle track jacket|KL-L08|Regular|m:0:102:0,102:0,98:0,89:1,133:2,128:3|w:0:96:4,96:4,99:5,77:6,118:7,115:6
P-CROPJOG|Three-quarter shorts|KL-L09|Relaxed|m:1:65:11,103:12,56:13,94:14,42:13,60:15|w:1:58:16,101:5,51:6,84:17,37:6,56:18
P-OUTER|Lifestyle outerwear jacket|KL-L10|Layering|m:0:110:0,110:0,112:0,93:1,143:2,130:3|w:0:104:4,104:4,107:19,81:6,128:7,117:6
P-GILET|Lifestyle outerwear gilet|KL-L10|Layering|m:0:108:0,108:0,108:0,83:1,137:2,-|w:0:102:4,102:4,105:9,71:6,122:7,-
P-CARGO|Cargo trousers|KL-L11|Regular|m:1:73:12,101:12,56:13,163:14,42:13,60:15|w:1:65:5,99:5,51:6,156:17,37:6,56:18
P-TECHTEE|Performance training tee|KL-S01,KL-T08|Athletic regular|m:0:94:0,90:0,94:0,85:1,137:2,43:8|w:0:88:4,76:4,91:9,71:6,120:7,36:10
P-GOLFPOLO|Golf polo|KL-S02,KL-T08|Athletic regular|m:0:96:0,92:0,96:0,85:1,141:2,47:8|w:0:90:4,78:4,93:9,73:6,124:7,38:10
P-TENNIS|Tennis polo / shirt|KL-S03|Athletic regular|m:0:94:0,90:0,94:0,85:1,139:2,45:8|w:0:88:4,76:4,91:9,73:6,122:7,36:10
P-PADEL|Padel shirt|KL-S04|Athletic regular|m:0:94:0,90:0,94:0,85:1,137:2,43:8|w:0:88:4,76:4,91:9,73:6,120:7,36:10
P-PICKLE|Pickleball shirt|KL-S05|Regular|m:0:96:0,94:0,96:0,87:1,137:2,43:8|w:0:90:4,88:4,93:9,73:6,120:7,36:10
P-RUNTEE|Running shirt|KL-S06|Athletic|m:0:92:0,90:0,92:0,83:1,137:2,41:8|w:0:86:4,76:4,91:5,69:6,118:7,34:10
P-RUNTANK|Running tank|KL-S06|Athletic|m:0:92:0,90:0,92:0,59:1,133:2,-|w:0:86:4,76:4,91:5,51:6,116:7,-
P-SKORT|Tennis / padel skort|KL-S07|Athletic|w:2:59:20,95:5,77:6,119:5,20:17
P-COURTSHORT|Court shorts|KL-S08|Athletic|m:1:65:11,101:12,56:13,36:14,54:13,60:15|w:1:58:16,99:5,51:6,26:17,49:6,56:18
P-RUNSHORT|Running shorts|KL-S09|Athletic|m:1:65:11,99:12,56:13,26:14,54:13,60:15|w:1:58:16,97:5,51:6,20:17,49:6,56:18
P-GYMSHORT|Training shorts|KL-S10,KL-T08|Regular|m:1:65:11,101:12,56:13,40:14,54:13,60:15|w:1:58:16,99:5,51:6,30:17,47:6,56:18
P-GOLFT|Golf trousers|KL-S11|Regular|m:1:73:12,98:12,56:13,163:14,36:13,60:15|w:1:65:5,96:21,51:6,156:17,31:6,56:18
P-GOLFS|Golf shorts|KL-S12|Regular|m:1:73:12,99:12,56:13,50:14,48:13,60:15|w:1:65:5,97:5,51:6,40:17,45:6,56:18
P-TECHJOG|Performance jogging pants|KL-S13,KL-S14,KL-T08|Regular|m:1:65:11,99:12,56:13,154:14,24:13,60:15|w:1:58:16,97:5,51:6,146:17,21:6,56:18
P-TECH34|Three-quarter training pants|KL-S13|Regular|m:1:65:11,99:12,56:13,92:14,36:13,60:15|w:1:58:16,97:5,51:6,84:17,31:6,56:18
P-WARMUP|Performance track / warm-up jacket|KL-S14,KL-T08|Regular|m:0:100:0,100:0,98:0,87:1,135:2,126:3|w:0:94:4,94:4,97:5,75:6,122:7,113:6
P-MID|Golf quarter-zip midlayer|KL-S15|Regular|m:0:98:0,98:0,96:0,85:1,137:2,128:3|w:0:92:4,92:4,95:5,73:6,122:7,115:6
P-LEG|Dense performance leggings|KL-S16|Compression development|w:1:54:22,78:23,53:6,142:17,18:10,46:18
P-MODEST|Modest performance trousers|KL-S16|Relaxed|w:1:58:16,103:5,51:6,152:17,37:6,56:18
P-FOOT|Football match shirt|KL-T01|Athletic|m:0:96:0,94:0,96:0,87:1,143:2,45:8|w:0:90:4,80:4,93:9,75:6,126:7,38:10
P-FOOTS|Football match shorts|KL-T02|Regular|m:1:65:11,101:12,56:13,36:14,54:13,60:15|w:1:58:16,99:5,51:6,30:17,49:6,56:18
P-WHITE|Cricket whites shirt|KL-T03|Regular|m:0:98:0,96:0,98:0,87:1,143:2,47:8|w:0:92:4,90:4,95:9,73:6,124:7,38:10
P-CRICKETT|Cricket trousers|KL-T04|Regular|m:1:73:12,103:12,56:13,163:14,42:13,60:15|w:1:65:5,101:5,51:6,156:17,37:6,56:18
P-CRICKET|Cricket match jersey|KL-T05|Regular|m:0:98:0,96:0,98:0,87:1,143:2,47:8|w:0:92:4,90:4,95:9,75:6,126:7,38:10
P-RUGBY|Rugby match jersey|KL-T06|Contact-fit development|m:0:92:0,90:0,92:0,89:1,141:2,45:8|w:0:86:4,84:4,91:5,75:6,124:7,38:10
P-RUGBYS|Rugby shorts|KL-T07|Regular|m:1:65:11,101:12,56:13,26:14,56:13,60:15|w:1:58:16,99:5,51:6,24:17,51:6,56:18
P-COURTVEST|Basketball / volleyball top|KL-T09|Regular|m:0:98:0,98:0,98:0,65:1,147:2,-|w:0:92:4,92:4,95:9,55:6,126:7,-
P-COURTS|Basketball / volleyball shorts|KL-T09|Regular|m:1:65:11,103:12,56:13,46:14,58:13,60:15|w:1:58:16,101:5,51:6,30:17,53:6,56:18
P-BOX|Boxing trunks / Muay Thai short|KL-F01,KL-F05|Relaxed|m:1:65:11,109:12,56:13,36:14,64:13,60:15|w:1:58:16,107:5,51:6,26:17,57:6,56:18
P-MMA|MMA fight shorts|KL-F02|Regular|m:1:72:12,99:12,56:13,36:14,54:13,60:15|w:1:64:21,97:5,51:6,30:17,49:6,56:18
P-RASH|Rash guard / compression top|KL-F03|Compression development|m:0:78:24,74:24,78:24,81:1,133:2,122:3|w:0:72:25,68:25,72:25,67:6,118:7,109:6
P-SPATS|Grappling spats|KL-F04|Compression development|m:1:61:26,80:27,56:13,144:14,23:28,50:15|w:1:54:22,78:23,53:6,140:17,18:10,46:18
P-COMPS|Compression shorts|KL-F04|Compression development|m:1:61:26,80:27,56:13,40:14,41:28,50:15|w:1:54:22,78:23,53:6,36:17,36:10,46:18
P-BOXVEST|Boxing vest|KL-F05|Regular|m:0:96:0,96:0,96:0,63:1,137:2,-|w:0:90:4,90:4,93:9,51:6,118:7,-
P-GI|BJJ gi jacket|KL-F06|Contact-fit development|m:0:110:0,110:0,110:0,95:1,149:2,122:3|w:0:104:4,104:4,107:9,81:6,132:7,111:6
P-GIT|BJJ gi trousers|KL-F06|Regular|m:1:76:12,107:12,56:13,152:14,42:13,60:15|w:1:68:21,105:5,51:6,146:17,37:6,56:18
P-LEATHER|Leather jacket|KL-LE07|Layering|m:0:100:0,98:0,96:0,89:1,129:2,128:3|w:0:94:4,92:4,97:5,75:6,114:7,115:6
P-YOGA|Contoured yoga tank|KL-A03|Fitted development|w:0:75:29,71:29,75:29,47:6,100:7,-
P-BIKER|High-rise biker short|KL-A04|Compression development|w:1:54:22,78:23,55:6,30:17,38:10,46:18
P-FLARE|Flared studio leggings|KL-A05|Fitted development|w:1:55:30,80:16,55:6,152:17,47:6,46:18
P-SCULPT|Sculpt 7/8 leggings|KL-A06|Compression development|w:1:54:22,78:23,55:6,122:17,18:10,46:18
P-CROP|Cropped studio sweatshirt|KL-A07|Relaxed|w:0:102:4,102:4,96:4,87:6,86:7,113:6
P-OVER|Oversized studio sweatshirt|KL-A08|Oversized|m:0:118:0,118:0,108:0,107:1,143:2,124:3|w:0:112:4,112:4,102:4,95:6,130:7,113:6
P-DRESS|Tennis / studio dress|KL-A09|Fitted development|w:3:84:4,67:5,115:5,158:31,57:6
P-LOUNGE|Studio lounge jogger|KL-A10|Relaxed|m:1:65:11,109:12,56:13,152:14,28:13,60:15|w:1:58:16,107:5,51:6,144:17,25:6,56:18
BR1|Studio pull-on sports bra|KL-A01|Support development|w:4:74:32,53:33,57:6,7:17,8:17
BR2|Adjustable support bra|KL-A02|Support development|b:5:120:34,50:35,7:14,9:14`;
export type MeasurementTable={kind:string;title:string;headers:string[];definition:string;rows:[string,...(number|null)[]][]};
export type MeasurementBlock={id:string;name:string;families:string[];fit:string;page:number;tables:MeasurementTable[]};
const definitions=[
 "A half chest/bust 2.5 cm below armhole; B half waist at signed level; C half hem; D shoulder seam to seam; E high shoulder to hem; F shoulder seam to cuff (not applicable if sleeveless). Record hood, collar, cuff, pocket, armhole and opening separately.",
 "A half waistband, relaxed if elastic; B half hip at agreed point; C front rise including band; D inside leg; E half leg opening; F half thigh at 2.5 cm below crotch. Verify waistband extension and recovery. Inseam held constant for this length; validate short/tall separately.",
 "A half waistband relaxed; B half hip; C side length including waist; D half hem; liner inseam separate. Validate modest coverage and grade liner separately.",
 "A half bust; B half waist; C half hem; D high shoulder to hem; E shoulder width. Grade inner shorts separately and validate coverage in motion.",
 "A half bust panel; B half underband relaxed; C high shoulder to underband; D strap width; E band height. Cup depth, width, band extension and actual movement/support require fit trials.",
 "Base band geometry only. EU ref is a label, not a length. Cup depth, width, front panel height, bridge, strap travel and cup volume need separate qualified development. Do not derive cup geometry from band sizes."
];
export const measurementBlocks:readonly MeasurementBlock[]=data.split("\n").map((line,index)=>{
 const [id,name,families,fit,...encoded]=line.split("|");
 const tables=encoded.map(entry=>{
  const [kind,headerIndex,...columns]=entry.split(":");
  const h=Number(headerIndex),labels=kind==="m"&&h===0?["XS","S","M","L","XL","2XL","3XL"]:kind==="w"?Array.from({length:10},(_,i)=>String(6+i*2)):Array.from({length:9},(_,i)=>String(28+i*2));
  const values=columns.join(":").split(",").map(col=>{
   if(col==="-")return labels.map(()=>null);
   const [start,pattern]=col.split(":").map(Number);
   let value=start;const result=[value/2];
   for(const delta of deltas[pattern]){value+=delta;result.push(value/2);}
   if(result.length!==labels.length)throw Error("Invalid measurement column: "+id);
   return result;
  });
  if(values.length!==headers[h].length-1)throw Error("Invalid measurement table: "+id);
  const title=kind==="w"?"Women / UK sizes":kind==="b"?"UK/US band / EU reference":h===0?"Men / unisex alpha":"Men / unisex waist";
  const rows=labels.map((size,i):[string,...(number|null)[]]=>[size,...values.map(col=>col[i])]);
  return {kind,title,headers:headers[h],definition:definitions[h],rows};
 });
 return {id,name,families:families.split(","),fit,page:102+index,tables};
});
export function measurementsForFamily(id:string){return measurementBlocks.filter(block=>block.families.includes(id));}
export function measurementCsv(block:MeasurementBlock,table:MeasurementTable){
 const quote=(value:string|number|null)=>'"'+String(value??"N/A").replace(/"/g,'""')+'"';
 const lines:(string|number|null)[][]=[["KALËTHON", "v"+measurementRevision, "DRAFT prototype only"],["Block",block.id,block.name,block.fit,"PDF page "+block.page],["Fit group",table.title],["Unit","cm except nominal size and EU reference"],["POM",table.definition],["Tolerance","Major flat dimensions ±1.0 cm; small openings/shoulders ±0.5 cm; stricter signed drawing overrides"],table.headers,...table.rows];
 return lines.map(row=>row.map(quote).join(",")).join("\r\n")+"\r\n";
}
export function familyMeasurementBrief(id:string){
 const blocks=measurementsForFamily(id);
 return blocks.length?measurementNotice+"\n"+blocks.map(block=>block.tables.map(table=>measurementCsv(block,table)).join("\n")).join("\n"):"No generic garment POM. Use model-specific approved engineering or leather drawing.";
}
export const draftWomenBust=[80,84,88,92,98,104,110,116,122,128] as const;
export const draftMenTopAnchors=[[86.5,72,88],[92.5,78,94],[98.5,84,100],[104.5,90,106],[110.5,97,113],[117.5,105,121],[125.5,114,130]] as const;
export const draftMenWaistHips=[89,94,99,104,109,115,120,125,130] as const;
export const braBands=Array.from({length:9},(_,i)=>[28+2*i,60+5*i,(58+5*i)+"–"+(62+5*i)] as const);
export const braCups=[["A","A","A"],["B","B","B"],["C","C","C"],["D","D","D"],["DD","E","DD / E"],["E","F","DDD / F"],["F","G","G (brand-dependent)"]] as const;
export const gloveMasses=[[8,227],[10,283],[12,340],[14,397],[16,454],[18,510]] as const;
export const draftHandSizes=[["XS","15–17"],["S","17–19"],["M","19–21"],["L","21–23"],["XL","23–25"],["2XL","25–27"]] as const;
export const leatherDimensions=[["Weekender",48,28,24,"Handle drop / strap"],["Large holdall",54,30,26,"Base / handle"],["Tote",36,30,14,"Handle drop"],["Handbag",30,22,12,"Strap drop"],["Crossbody",23,17,8,"Strap range"],["Laptop bag 13/14",36,27,8,"Device cavity"],["Laptop bag 15/16",41,30,9,"Device cavity"],["Backpack",30,42,14,"Harness length"],["Bifold wallet",11,9,2,"Folded size"],["Cardholder",10,7.5,1,"Slot opening"],["Zip purse",19,10,2.5,"Zip opening"],["Passport holder",10,14,1,"Pocket depth"],["Wash bag",24,15,11,"Lining / zip"]] as const;
export const fitEase=[["Slim","+4 to +8 cm","Tailored tops"],["Regular","+10 to +14 cm","Everyday tops"],["Relaxed","+18 to +24 cm","Leisure / layering"],["Oversized","+28 to +36 cm","Studio sweats"],["Compression","Fabric-dependent negative ease","Activewear"],["Modest","Model-specific length / coverage","Separate pattern"]] as const;

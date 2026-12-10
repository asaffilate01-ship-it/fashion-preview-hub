export type StockPlan={sku:string; sizes:readonly string[]; onHand:number; reserved:number; rows:number};
export function assessSizeStock(plan:StockPlan, counts:Record<string,string>){
  const complete=plan.sizes.length>0 && plan.sizes.every(size=>Object.hasOwn(counts,size)&&/^\d+$/.test(counts[size])&&Number.isSafeInteger(Number(counts[size]))&&Number(counts[size])<=1000000)&&Object.keys(counts).length===plan.sizes.length;
  const total=plan.sizes.reduce((sum,size)=>sum+(Number(counts[size])||0),0);
  const eligible=plan.rows===1&&plan.reserved===0&&Number.isSafeInteger(plan.onHand)&&plan.onHand>=0;
  return {total,complete,eligible,balanced:eligible&&complete&&total===plan.onHand};
}
export function stockPlanCsv(plan:StockPlan,counts:Record<string,string>){
  if(!assessSizeStock(plan,counts).balanced)throw Error("Reconcile every physical size before export.");
  const quote=(value:string)=>'"'+(/^[=+\-@\t\r]/.test(value)?"'":"")+value.replace(/"/g,'""')+'"';
  return ["parent_sku,proposed_variant_sku,size,physical_count",...plan.sizes.map(size=>[plan.sku,plan.sku+"--"+size.replace(/ /g,"-"),size,counts[size]].map(quote).join(","))].join("\r\n")+"\r\n";
}

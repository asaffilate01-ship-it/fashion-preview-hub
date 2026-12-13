// One main-site member programme. Trial points have no redemption or monetary value.
export const membershipVersion="member-trial-v1";
export function membershipEnabled(env:Record<string,string|undefined>){
 return env.KALETHON_CUSTOMER_ACCOUNTS_ENABLED==="true"&&env.KALETHON_CUSTOMER_GATEWAY_VERIFIED==="true"&&(env.ADMIN_IDENTITY_PROVIDER||"sites")==="sites"&&env.KALETHON_MEMBERSHIP_ENABLED==="true";
}
export function pointsRate(env:Record<string,string|undefined>){
 const raw=env.KALETHON_TRIAL_POINTS_PER_GBP??"";
 return /^[1-9][0-9]{0,2}$/.test(raw)&&Number(raw)<=100?Number(raw):null;
}
export type Membership={revision:number;active:boolean;joinedAt:string|null;changedAt:string|null};
export type PointsEntry={orderNumber:string;kind:"credit"|"reverse";points:number;createdAt:string};
export type MemberSnapshot={membership:Membership;balance:number;entries:PointsEntry[]};
export type MemberCommand={active:boolean;revision:number;version:string};
export function parseMemberCommand(value:unknown):MemberCommand{
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid membership request.");
 const v=value as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="active,revision,version"||typeof v.active!=="boolean"||typeof v.revision!=="number"||!Number.isSafeInteger(v.revision)||v.revision<0||v.revision>=2147483647||v.version!==membershipVersion)throw Error("Confirm the current trial terms.");
 return {active:v.active,revision:v.revision,version:membershipVersion};
}
export type PointOrder={id:string;orderNumber:string;sessionId:string;currency:string;total:number;email:string;createdAt:string;updatedAt:string;status:string;paymentStatus:string;fulfilmentStatus:string};
export type PointEvidence={orderNumber:string;currency:string;paidMinorUnits:number;confirmedRefundMinorUnits:number;pendingMinorUnits:number;observedAt:string};
export function validatePointEvidence(order:PointOrder,e:PointEvidence,now:string){
 const observed=Date.parse(e.observedAt),at=Date.parse(now);
 if(e.orderNumber!==order.orderNumber||e.currency!=="gbp"||order.currency.toLowerCase()!=="gbp"||!Number.isSafeInteger(order.total)||order.total<1||order.total>100000000||e.paidMinorUnits!==order.total||![e.confirmedRefundMinorUnits,e.pendingMinorUnits].every(x=>Number.isSafeInteger(x)&&x>=0)||e.confirmedRefundMinorUnits+e.pendingMinorUnits>order.total||!Number.isFinite(observed)||!Number.isFinite(at)||observed>at||at-observed>60000)throw Error("Current matching payment evidence required.");
}
export function trialCredit(order:PointOrder,e:PointEvidence,rate:number,now:string){
 validatePointEvidence(order,e,now);
 if(!/^cs_test_[A-Za-z0-9]{1,200}$/.test(order.sessionId)||order.paymentStatus!=="paid"||order.status!=="completed"||order.fulfilmentStatus!=="delivered"||e.confirmedRefundMinorUnits!==0||e.pendingMinorUnits!==0||!Number.isSafeInteger(rate)||rate<1||rate>100)throw Error("Only completed, delivered, unrefunded test orders qualify.");
 const points=Math.floor(order.total/100)*rate;
 if(points<1||points>100000000)throw Error("No eligible whole-pound trial credit.");
 return points;
}
export function parsePointAction(x:unknown){
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid action.");
 const v=x as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="action,confirmed,note,orderNumber"||(v.action!=="credit"&&v.action!=="reverse")||typeof v.orderNumber!=="string"||!/^KAL-[0-9]{8,12}$/.test(v.orderNumber)||v.confirmed!==true||typeof v.note!=="string"||v.note.trim().length<20||v.note.trim().length>300||/[\x00-\x1f]/.test(v.note))throw Error("Confirm the order and evidence reference.");
 return {action:v.action as "credit"|"reverse",orderNumber:v.orderNumber,note:v.note.trim()};
}

const legacyCountries=["GB","US","CA","AE","DE","FR","IE","IT","ES","NL","AU","NZ","PK"] as const;
const marketNames:Record<string,string>={GB:"United Kingdom",US:"United States",CA:"Canada",AE:"United Arab Emirates",DE:"Germany",FR:"France",IE:"Ireland",IT:"Italy",ES:"Spain",NL:"Netherlands",AU:"Australia",NZ:"New Zealand",PK:"Pakistan",BE:"Belgium",PT:"Portugal",AT:"Austria",CH:"Switzerland",DK:"Denmark",SE:"Sweden",FI:"Finland",NO:"Norway",PL:"Poland",CZ:"Czechia",GR:"Greece"};
export type DeliveryPolicy={mode:"legacy"}|{mode:"blocked"}|{mode:"managed";rates:Record<string,string[]>;tax:"manual"|"automatic-inclusive"|"automatic-exclusive"};
export function deliveryPolicy(env:Record<string,string|undefined>):DeliveryPolicy{
  const mode=env.KALETHON_SHIPPING_MODE?.trim().toLowerCase();
  if(!mode||mode==="legacy")return {mode:"legacy"};
  if(mode!=="managed")return {mode:"blocked"};
  const tax=env.KALETHON_TAX_MODE?.trim().toLowerCase();
  if(tax!=="manual"&&tax!=="automatic-inclusive"&&tax!=="automatic-exclusive")return {mode:"blocked"};
  try{
    const raw=JSON.parse(env.KALETHON_SHIPPING_RATES??"null");
    if(!raw||typeof raw!=="object"||Array.isArray(raw)||!Object.keys(raw).length)return {mode:"blocked"};
    const rates:Record<string,string[]>=Object.create(null);
    for(const [country,ids] of Object.entries(raw)){
      if(!Object.hasOwn(marketNames,country)||!Array.isArray(ids)||!ids.length||ids.length>5||ids.some(id=>typeof id!=="string"||!/^shr_[A-Za-z0-9]{4,100}$/.test(id))||new Set(ids).size!==ids.length)return {mode:"blocked"};
      rates[country]=ids;
    }
    return {mode:"managed",rates,tax};
  }catch{return {mode:"blocked"};}
}
export function deliveryCountries(policy:DeliveryPolicy){
  return policy.mode==="managed"?Object.keys(policy.rates).sort((a,b)=>marketNames[a].localeCompare(marketNames[b])).map(code=>({code,label:marketNames[code]})):[];
}
export function applyDeliveryPolicy(form:URLSearchParams,policy:DeliveryPolicy,country:unknown){
  if(policy.mode==="blocked")return false;
  if(policy.mode==="legacy"){
    legacyCountries.forEach((code,index)=>form.set(`shipping_address_collection[allowed_countries][${index}]`,code));
    return true;
  }
  if(typeof country!=="string"||!Object.hasOwn(policy.rates,country))return false;
  form.set("shipping_address_collection[allowed_countries][0]",country);
  policy.rates[country].forEach((rate,index)=>form.set(`shipping_options[${index}][shipping_rate]`,rate));
  if(policy.tax!=="manual")form.set("automatic_tax[enabled]","true");
  return true;
}

export type MarketStatus="configured"|"legacy"|"not-configured"|"unavailable";
/** Public configuration summary, not a provider quote or a checkout health check. */
export function deliveryMarketStatus(policy:DeliveryPolicy,code:string):MarketStatus{
 if(policy.mode==="blocked")return "unavailable";
 if(policy.mode==="managed")return Object.hasOwn(policy.rates,code)?"configured":"not-configured";
 return (legacyCountries as readonly string[]).includes(code)?"legacy":"not-configured";
}
export const marketStatusLabels:Record<MarketStatus,string>={
 configured:"Delivery settings configured",
 legacy:"Address selection only",
 "not-configured":"Enquire before ordering",
 unavailable:"Delivery settings unavailable"
};
export function publicDeliveryMarkets(policy:DeliveryPolicy){
 return Object.keys(marketNames).sort((a,b)=>marketNames[a].localeCompare(marketNames[b])).map(code=>({code,label:marketNames[code],status:deliveryMarketStatus(policy,code)})).filter(m=>m.status==="configured"||m.status==="legacy");
}

import type {FeaturedProduct} from "./featured-products";
import type {StorefrontProduct} from "./commerce-types";
import {divisions} from "./kalethon-divisions";
import {verifiedSizeStock} from "./style-discovery";

export type DivisionCatalogueRow={divisionId:string;designs:number;published:number|null;trackedAvailable:number|null;verifiedSizes:number|null};
function matchingProducts(designs:readonly FeaturedProduct[],catalogue:readonly StorefrontProduct[]){
 const bySku=new Map<string,StorefrontProduct>();
 const duplicate=new Set<string>();
 for(const product of catalogue){if(bySku.has(product.sku))duplicate.add(product.sku);bySku.set(product.sku,product);}
 return designs.flatMap(design=>{
  const item=bySku.get(design.sku);
  if(!item||duplicate.has(design.sku)||item.slug!==design.slug||!Number.isSafeInteger(item.price)||item.price<0)return [];
  return [{design,item,divisions:divisions.filter(d=>d.departments.some(s=>(design.departments as readonly string[]).includes(s))).map(d=>d.id)}];
 });
}
export function divisionSummary(designs:readonly FeaturedProduct[],catalogue:readonly StorefrontProduct[]|null):DivisionCatalogueRow[]{
 const matched=catalogue===null?null:matchingProducts(designs,catalogue);
 return divisions.map(d=>{
  const count=designs.filter(design=>d.departments.some(s=>(design.departments as readonly string[]).includes(s))).length;
  const items=matched?.filter(row=>(row.divisions as readonly string[]).includes(d.id));
  return {divisionId:d.id,designs:count,published:items?.length??null,trackedAvailable:items?.filter(({item})=>item.tracked&&Number.isSafeInteger(item.available)&&item.available>0).length??null,verifiedSizes:items?.filter(({design,item})=>Boolean(verifiedSizeStock(design,item))).length??null};
 });
}
export function partnerCatalogue(designs:readonly FeaturedProduct[],catalogue:readonly StorefrontProduct[],allowed:readonly string[],division:string|null,after:string|null,limit:number){
 const matching=matchingProducts(designs,catalogue).flatMap(row=>{
  const visible=row.divisions.filter(d=>allowed.includes(d)&&(!division||division===d));
  return visible.length?[{sku:row.design.sku,name:row.design.title,slug:row.design.slug,divisions:visible,currency:"GBP",priceMinorUnits:row.item.price,productUrl:"https://kalethon.com/products/"+encodeURIComponent(row.design.slug)}]:[];
 }).filter(row=>!after||row.sku>after).sort((a,b)=>a.sku<b.sku?-1:a.sku>b.sku?1:0);
 const items=matching.slice(0,limit);
 return {items,nextCursor:matching.length>limit?items.at(-1)?.sku??null:null};
}
export function partnerAvailability(designs:readonly FeaturedProduct[],catalogue:readonly StorefrontProduct[],allowed:readonly string[],sku:string){
 const match=matchingProducts(designs,catalogue).find(row=>row.design.sku===sku&&row.divisions.some(d=>allowed.includes(d)));
 if(!match)return null;
 const {design,item}=match;
 const sizes=verifiedSizeStock(design,item);
 const state=!item.tracked?"untracked":!Number.isSafeInteger(item.available)||item.available<0?"unknown":item.available>0?"available":"sold_out";
 return {sku,scope:sizes?"verified_size":"product_only",state,sizes:design.sizes.map(size=>({size,state:sizes?(sizes[size]>0?"available":"sold_out"):"unverified"}))};
}

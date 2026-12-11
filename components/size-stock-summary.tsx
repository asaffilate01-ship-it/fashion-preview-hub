import {sizeStockState,type StylePiece} from "@/lib/style-discovery";
import styles from "./size-stock-summary.module.css";
export default function SizeStockSummary({piece,selected}:{piece:StylePiece;selected?:string}){
 const labels={available:"Available",sold_out:"Sold out",unverified:"Size stock unverified",not_offered:"Size not offered"};
 if(selected){
  const state=sizeStockState(piece,selected);
  return <p className={styles.selected} data-state={state}><strong>{selected}</strong> · {labels[state]}{state==="available"?" — confirm at checkout":""}</p>;
 }
 if(!piece.sizeAvailability)return <p className={styles.note}>Individual size stock unverified.</p>;
 return <div className={styles.summary}><p>Size availability <span>· check again before ordering</span></p><ul aria-label="Size availability">{piece.design.sizes.map(size=>{const state=sizeStockState(piece,size);return <li key={size} data-state={state}><strong>{size}</strong><span>{labels[state]}</span></li>;})}</ul></div>;
}

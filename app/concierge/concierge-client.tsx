"use client";

import { useRef, useState } from "react";
import { conciergeProviderLabels, type ConciergeProvider } from "@/lib/concierge-providers";
import Link from "next/link";
import Image from "next/image";
import { briefSchema, emptyBrief, briefColours, briefDepartments, briefOccasions, briefSizes, parseLocalBrief, type ConciergeBrief } from "@/lib/concierge-brief";
import { discoverConcierge } from "@/lib/concierge-discovery";
import { availabilityLabels, parseBudget, productChoiceLink, type StylePiece } from "@/lib/style-discovery";
import { formatGBP } from "@/lib/store";
import { productSizeGuide, studioProductId } from "@/lib/featured-products";
import { SavePiece } from "@/components/saved-edit";
import SizeStockSummary from "@/components/size-stock-summary";
import styles from "./concierge.module.css";

const suggestions = ["Sage hoodie under £150", "Court outfit under £200", "Men's golf polo size M", "Training pieces in stock"];
const occasionNames: Record<string,string> = { everyday:"Everyday / city", court:"Court / tennis", golf:"Golf / clubhouse", training:"Training", layers:"Layering" };
const departmentNames: Record<string,string> = { men:"Men", women:"Women", sport:"Sport" };

function Piece({ piece, selected }: { piece: StylePiece; selected?:string }) {
  const { design, price, availability } = piece;
  return <article className={styles.piece}>
    <Link className={styles.photo} href={productChoiceLink(design.slug,selected&&design.sizes.includes(selected)?selected:undefined)}><Image src={design.image} alt={design.title} fill sizes="(max-width:560px) 100vw, (max-width:1050px) 50vw, 30vw" unoptimized/></Link>
    <p className={styles.kicker}>{design.colour} / {design.category}</p>
    <h3><Link href={productChoiceLink(design.slug,selected&&design.sizes.includes(selected)?selected:undefined)}>{design.title}</Link></h3><p>{design.material}</p>
    <strong>{price === null ? "Price not verified" : formatGBP(price)}</strong><p>{availabilityLabels[availability]}</p><SizeStockSummary piece={piece} selected={selected}/>
    <div className={styles.links}><Link href={productSizeGuide(design)}>Size guide</Link><Link href={`/try-on?product=${encodeURIComponent(studioProductId(design.slug, design.productId))}&colour=${encodeURIComponent(design.colour)}`}>Try on ↗</Link></div>
    <SavePiece slug={design.slug}/><Link className={styles.action} href={productChoiceLink(design.slug,selected&&design.sizes.includes(selected)?selected:undefined)}>Choose piece ↗</Link>
  </article>;
}

export default function Concierge({ pieces, live, providers }: { pieces: StylePiece[]; live: boolean; providers: ConciergeProvider[] }) {
  const [provider,setProvider] = useState<ConciergeProvider | undefined>(providers[0]);
  const resultsRef = useRef<HTMLElement>(null);
  const [prompt,setPrompt] = useState("");
  const [draft,setDraft] = useState<ConciergeBrief>({...emptyBrief});
  const [budget,setBudget] = useState("");
  const [applied,setApplied] = useState<ConciergeBrief|null>(null);
  const [notices,setNotices] = useState<string[]>([]);
  const [consent,setConsent] = useState(false);
  const [busy,setBusy] = useState(false);
  const result = applied ? discoverConcierge(pieces,applied) : null;
  const update = <K extends keyof ConciergeBrief,>(key: K, value: ConciergeBrief[K]) => setDraft((current) => ({ ...current, [key]: value }));
  function setBrief(next: ConciergeBrief, messages: string[]) {
    setDraft(next); setBudget(next.maxPricePence === null ? "" : String(next.maxPricePence/100)); setApplied(null); setNotices(messages);
  }
  function local(value: string) {
    setPrompt(value); setConsent(false);
    const parsed = parseLocalBrief(value);
    setBrief(parsed.brief,parsed.notices);
  }
  async function interpret() {
    if (!provider || !providers.includes(provider) || !consent || busy || !prompt.trim()) return;
    setBusy(true);
    setApplied(null);
    setNotices([]);
    try {
      const response = await fetch("/api/concierge/interpret",{ method:"POST", headers:{"Content-Type":"application/json"}, cache:"no-store", body:JSON.stringify({prompt,provider,consent:true}) });
      if (!response.ok) throw new Error("unavailable");
      const data = await response.json();
      const parsed = briefSchema.safeParse(data.brief);
      if (!parsed.success || data.provider !== provider) throw new Error("invalid");
      setBrief(parsed.data,[conciergeProviderLabels[provider] + " drafted these preferences. Check every field before searching; no other constraints are guaranteed."]);
    } catch {
      const fallback = parseLocalBrief(prompt);
      setBrief(fallback.brief,["AI interpretation unavailable; local suggestions are shown.",...fallback.notices]);
    } finally { setBusy(false); setConsent(false); }
  }
  function apply() {
    const amount = parseBudget(budget);
    const validated = briefSchema.safeParse({...draft,maxPricePence:amount===undefined?null:amount});
    if (!validated.success) {setNotices(["Review the preferences, including a valid GBP budget up to £10,000."]);setApplied(null);return;}
    setApplied(validated.data);
    if (window.matchMedia("(max-width: 980px)").matches) resultsRef.current?.focus();
  }
  function reset() {
    setPrompt("");setDraft({...emptyBrief});setBudget("");setApplied(null);setNotices([]);setConsent(false);
  }
  return <div className={styles.shell}>
    <header className={styles.hero}><div><p className={styles.kicker}>KALËTHON / Personal service</p><h1>Style <em>concierge.</em></h1><p>Tell us how you want to move. Explore considered pieces and curated combinations, then choose your own size.</p></div><nav className={styles.links} aria-label="Shopping tools"><Link href="/stylist">Advanced filters ↗</Link><Link href="/looks">Curated looks ↗</Link><Link href="/measurements#fit-finder">Find your chart size ↗</Link><Link href="/saved">Your saved edit ↗</Link></nav></header>
    <div className={styles.workspace}>
      <section className={styles.panel} aria-label="Shopping brief">
        <fieldset disabled={busy} className={styles.fields}>
          <legend>01 / Describe your edit</legend>
          <label htmlFor="concierge-prompt">Shopping brief</label><textarea id="concierge-prompt" value={prompt} onChange={e=>{setPrompt(e.target.value);setConsent(false);}} maxLength={600} placeholder="A sage hoodie for everyday, size M, under £150" rows={4}/>
          <p className={styles.note}>No account needed. Local interpretation recognises common catalogue terms, not a general-purpose AI chat. Do not include personal details, measurements or order information.</p>
          <button type="button" className={styles.action} onClick={()=>local(prompt)}>Suggest preferences</button>
          <div className={styles.chips} aria-label="Example shopping briefs">{suggestions.map(value=><button key={value} type="button" onClick={()=>local(value)}>{value}</button>)}</div>
          {providers.length > 0 && provider && <div className={styles.pilot}><strong>Staff-only AI pilot</strong><label>Model provider<select value={provider} onChange={e=>{setProvider(e.target.value as ConciergeProvider);setConsent(false);}}>{providers.map(value=><option key={value} value={value}>{conciergeProviderLabels[value]}</option>)}</select></label><label className={styles.check}><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I agree to send this non-personal shopping brief to {conciergeProviderLabels[provider]} for interpretation.</label><button type="button" className={styles.secondary} disabled={!consent||!prompt.trim()||busy} onClick={interpret}>{busy?"Interpreting…":"Interpret with selected AI"}</button><p className={styles.note}>A provider error returns local suggestions; the brief is never forwarded to another AI provider.</p></div>}
        </fieldset>
        {notices.length>0 && <div className={styles.notice} role="status">{notices.map((notice,i)=><p key={i}>{notice}</p>)}</div>}
        <fieldset disabled={busy} className={styles.fields}>
          <legend>02 / Review your preferences</legend>
          <div className={styles.formGrid}>
            <label>Shop for<select value={draft.mode} onChange={e=>update("mode",e.target.value as ConciergeBrief["mode"])}><option value="pieces">Individual pieces</option><option value="looks">Coordinated looks</option></select></label>
            <label>Occasion<select value={draft.occasion} onChange={e=>update("occasion",e.target.value as ConciergeBrief["occasion"])}>{briefOccasions.map(v=><option key={v} value={v}>{occasionNames[v]||"Any occasion"}</option>)}</select></label>
            <label>Collection<select value={draft.department} onChange={e=>update("department",e.target.value as ConciergeBrief["department"])}>{briefDepartments.map(v=><option key={v} value={v}>{departmentNames[v]||"Any collection"}</option>)}</select></label>
            <label>Colour<select value={draft.colour} onChange={e=>update("colour",e.target.value as ConciergeBrief["colour"])}>{briefColours.map(v=><option key={v} value={v}>{v||"Any colour"}</option>)}</select></label>
            <label>Design size<select value={draft.size} onChange={e=>update("size",e.target.value as ConciergeBrief["size"])}>{briefSizes.map(v=><option key={v} value={v}>{v||"Any size"}</option>)}</select></label>
            <label>{draft.mode==="looks"?"Combined garment budget (£)":"Maximum unit price (£)"}<input type="number" inputMode="decimal" min="0" max="10000" step=".01" value={budget} onChange={e=>setBudget(e.target.value)} placeholder="No maximum"/></label>
            <label className={styles.wide}>Garment / material keywords<input value={draft.query} maxLength={100} onChange={e=>update("query",e.target.value)} placeholder="e.g. polo cotton"/></label>
            <label className={styles.check+" "+styles.wide}><input type="checkbox" checked={draft.inStockOnly} onChange={e=>update("inStockOnly",e.target.checked)}/> Only confirmed stock</label>
          </div>
          <p className={styles.note}>{draft.mode==="looks"?"In a look, every garment must match the collection and stock filter; colour, size and keywords must match at least one garment together.":"Filters apply together to each piece."} If a size is selected, confirmed stock requires a verified positive size count on the matching garment. Other garments in a look still need individual size checks. Delivery is excluded.</p>
          <div className={styles.buttons}><button className={styles.action} type="button" onClick={apply}>Show my edit</button><button className={styles.secondary} type="button" onClick={reset}>Start again</button></div>
        </fieldset>
      </section>
      <section ref={resultsRef} tabIndex={-1} className={styles.results} aria-label="Your catalogue results">
        <div className={styles.resultHead}><p className={styles.kicker}>03 / Your selection</p><h2 aria-live="polite">{result? `${result.total} ${result.mode==="looks"?"looks":"pieces"} found`:"Your edit begins here."}</h2><p>{live?"Catalogue checked when this page opened. Confirm price and availability on each product page.":"Live catalogue unavailable. Editorial pieces may be shown without verified prices or stock; budget and tracked-stock filters exclude them."} <Link href="/concierge">Refresh catalogue ↗</Link></p></div>
        {!result ? <div className={styles.empty}><p>Choose a suggested brief or set the preferences yourself. Review the choices and show your edit.</p><Link href="/stylist">Browse all pieces ↗</Link></div> : result.total===0 ? <div className={styles.empty}><h3>No matching selection.</h3><p>Adjust the reviewed preferences. Unavailable prices are never treated as meeting a budget.</p><Link href="/looks">Explore curated looks ↗</Link></div> : <>
          {result.total > (result.mode==="looks"?result.looks.length:result.items.length) && <p className={styles.note}>Showing the first matching selections. Refine your preferences or use Advanced filters to see more.</p>}
          {result.mode==="pieces"?<div className={styles.grid}>{result.items.map(piece=><Piece key={piece.design.slug} piece={piece} selected={applied?.size||undefined}/>)}</div>:<div className={styles.looks}>{result.looks.map(look=><section key={look.definition.id} className={styles.look}><h3>{look.definition.title}</h3><p>{look.definition.note}</p><strong>{look.total===null?"Combined price not verified":formatGBP(look.total)+" combined garment price"}</strong><Link className={styles.secondary} href={`/compare?${new URLSearchParams(look.pieces.map(({design})=>["piece",design.slug])).toString()}`}>Compare garments ↗</Link><div className={styles.grid}>{look.pieces.map(piece=><Piece key={piece.design.slug} piece={piece} selected={applied?.size&&piece.design.sizes.includes(applied.size)?applied.size:undefined}/>)}</div></section>)}</div>}
        </>}
        <p className={styles.note}>No automated purchases, fit guarantees or inventory reservations. Choose and order each garment through its product page.</p>
      </section>
    </div>
  </div>;
}

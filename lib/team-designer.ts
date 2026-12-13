export const teamSports = [
  { id: "football", label: "Football", product: "Football match kits" },
  { id: "cricket", label: "Cricket", product: "Cricket coloured kits" },
  { id: "rugby", label: "Rugby", product: "Rugby kits" },
  { id: "basketball", label: "Basketball", product: "Basketball kits" },
  { id: "volleyball", label: "Volleyball", product: "Volleyball kits" },
] as const;

export const teamColours = [
  { id: "navy", label: "Navy", hex: "#243955" },
  { id: "oxblood", label: "Oxblood", hex: "#75283c" },
  { id: "cream", label: "Ivory", hex: "#eeebe0" },
  { id: "forest", label: "Forest", hex: "#254737" },
  { id: "black", label: "Ink", hex: "#202325" },
  { id: "gold", label: "Gold", hex: "#c4a469" },
  { id: "sky", label: "Sky", hex: "#86b7cd" },
  { id: "white", label: "White", hex: "#ffffff" },
] as const;

export const teamPatterns = [
  { id: "plain", label: "Plain" },
  { id: "vertical", label: "Vertical stripes" },
  { id: "hoops", label: "Horizontal hoops" },
  { id: "chevron", label: "Chevron" },
] as const;

export type TeamSport = (typeof teamSports)[number]["id"];
export type TeamColour = (typeof teamColours)[number]["id"];
export type TeamPattern = (typeof teamPatterns)[number]["id"];

export type TeamDesign = {
  sport: TeamSport;
  primary: TeamColour;
  secondary: TeamColour;
  pattern: TeamPattern;
  teamName: string;
  playerName: string;
  playerNumber: string;
  quantity: number;
};

export const defaultTeamDesign: TeamDesign = {
  sport: "football",
  primary: "navy",
  secondary: "cream",
  pattern: "vertical",
  teamName: "YOUR CLUB",
  playerName: "PLAYER",
  playerNumber: "10",
  quantity: 25,
};

function textValue(value: unknown, length: number): string {
  return typeof value === "string"
    ? value.replace(/[\x00-\x1f\x7f]/g, " ").replace(/\s+/g, " ").trim().slice(0, length)
    : "";
}

function matchOption<T extends { id: string }>(options: readonly T[], value: unknown, fallback: T["id"]): T["id"] {
  return options.find((option) => option.id === value)?.id ?? fallback;
}

export function normaliseTeamDesign(input: unknown): TeamDesign {
  const values = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
  const quantity = Number(values.quantity);
  const teamName = textValue(values.teamName, 28);
  const playerName = textValue(values.playerName, 18);
  const playerNumber = textValue(values.playerNumber, 2);
  return {
    sport: matchOption(teamSports, values.sport, defaultTeamDesign.sport) as TeamSport,
    primary: matchOption(teamColours, values.primary, defaultTeamDesign.primary) as TeamColour,
    secondary: matchOption(teamColours, values.secondary, defaultTeamDesign.secondary) as TeamColour,
    pattern: matchOption(teamPatterns, values.pattern, defaultTeamDesign.pattern) as TeamPattern,
    teamName: teamName || defaultTeamDesign.teamName,
    playerName: playerName || defaultTeamDesign.playerName,
    playerNumber: /^(?:[0-9]|[1-9][0-9])$/.test(playerNumber) ? playerNumber : defaultTeamDesign.playerNumber,
    quantity: Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 10000 ? quantity : defaultTeamDesign.quantity,
  };
}

export const TEAM_DESIGN_HANDOFF_KEY="kalethon-team-design-handoff-v2";
export function teamDesignPublicKey(design:TeamDesign){const d=normaliseTeamDesign(design);return JSON.stringify([d.sport,d.primary,d.secondary,d.pattern,d.quantity]);}
export function teamDesignQuoteHref(design: TeamDesign): string {
  const safe = normaliseTeamDesign(design);
  const sport = teamSports.find((item) => item.id === safe.sport)!;
  return "/pro/quote?" + new URLSearchParams({
    source: "kit-designer",
    department: "team-pro",
    category: "Team kits",
    product: sport.product,
    sport: safe.sport,
    primary: safe.primary,
    secondary: safe.secondary,
    pattern: safe.pattern,
    design: "1",
    quantity: String(safe.quantity),
  }).toString();
}

export function teamDesignQuoteNotes(design:TeamDesign) {
  const safe=normaliseTeamDesign(design);
  const sport = teamSports.find((item) => item.id === safe.sport)!;
  const primary = teamColours.find((item) => item.id === safe.primary)!;
  const secondary = teamColours.find((item) => item.id === safe.secondary)!;
  const pattern = teamPatterns.find((item) => item.id === safe.pattern)!;
  const notes = [
    "Team & Pro visual design brief (concept preview only; not an approved production specification).",
    "Sport: " + sport.label,
    "Team: " + safe.teamName,
    "Base colour: " + primary.label,
    "Trim colour: " + secondary.label,
    "Pattern: " + pattern.label,
    "Sample player name: " + safe.playerName,
    "Sample player number: " + safe.playerNumber,
    "Estimated kits: " + safe.quantity,
    "Please confirm materials, crest/sponsor artwork, roster, size quantities, lead time and a production proof before ordering.",
  ].join("\n");
  return {quantity:safe.quantity,notes,product:sport.product};
}
export function teamDesignQuotePrefill(query:Record<string,string|string[]|undefined>){
 if(query.source!=="kit-designer"||query.department!=="team-pro")return null;
 // Never reflect personal URL parameters. Old links retain only non-personal selections.
 const safe=normaliseTeamDesign({sport:query.sport,primary:query.primary,secondary:query.secondary,pattern:query.pattern,quantity:query.quantity});
 const handoffExpected=query.design==="1";
 const handoffId=typeof query.handoff==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(query.handoff)?query.handoff:null;
 return {...teamDesignQuoteNotes(safe),rosterExpected:query.roster==="1",handoffExpected,handoffId,publicKey:teamDesignPublicKey(safe)};
}
export function readTeamDesignHandoff(raw:string|null,id:string|null,publicKey:string,now:number){
 if(!raw||raw.length>16000||!id)throw Error("Private kit draft was not found in this tab.");
 let entry:Record<string,unknown>;try{const parsed:unknown=JSON.parse(raw);if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error();entry=parsed as Record<string,unknown>;}catch{throw Error("Private kit draft is invalid.");}
 if(entry.version!==2||entry.id!==id||typeof entry.savedAt!=="number"||!Number.isSafeInteger(entry.savedAt)||entry.savedAt>now||now-entry.savedAt>2*60*60*1000||!entry.design||typeof entry.design!=="object"||!Array.isArray(entry.roster))throw Error("Private kit draft expired or did not match this enquiry.");
 const design=normaliseTeamDesign(entry.design);
 if(teamDesignPublicKey(design)!==publicKey)throw Error("Private kit draft no longer matches the selected design.");
 return {design,roster:entry.roster as unknown[]};
}

// Remove legacy private URL fields before the router serialises search parameters.
export function sanitiseLegacyTeamQuoteUrl(query:Record<string,string|string[]|undefined>){
 if(query.source!=="kit-designer"||query.department!=="team-pro"||!["teamName","playerName","playerNumber"].some(k=>Object.hasOwn(query,k)))return null;
 const safe=normaliseTeamDesign({sport:query.sport,primary:query.primary,secondary:query.secondary,pattern:query.pattern,quantity:query.quantity});
 const params=new URLSearchParams(teamDesignQuoteHref(safe).split("?")[1]);
 if(query.design!=="1")params.delete("design");
 if(query.design==="1"&&typeof query.handoff==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(query.handoff))params.set("handoff",query.handoff);
 if(query.roster==="1")params.set("roster","1");
 return "/pro/quote?"+params.toString();
}

// Reusable account templates deliberately omit all club, sample-player and roster text.
export type TeamTemplateStyle=Pick<TeamDesign,"sport"|"primary"|"secondary"|"pattern"|"quantity">;
export type TeamTemplate={id:string;style:TeamTemplateStyle;createdAt:string};
export function teamTemplatesEnabled(env:Record<string,string|undefined>){
 return env.KALETHON_CUSTOMER_ACCOUNTS_ENABLED==="true"&&env.KALETHON_CUSTOMER_GATEWAY_VERIFIED==="true"&&(env.ADMIN_IDENTITY_PROVIDER||"sites")==="sites"&&env.KALETHON_PRO_ACCOUNT_ENABLED==="true"&&env.KALETHON_TEAM_TEMPLATES_ENABLED==="true";
}
export function teamTemplateStyle(input:TeamDesign):TeamTemplateStyle{
 const {sport,primary,secondary,pattern,quantity}=normaliseTeamDesign(input);
 return {sport,primary,secondary,pattern,quantity};
}
export function parseTeamTemplateStyle(x:unknown):TeamTemplateStyle{
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid template style.");
 const v=x as Record<string,unknown>;
 if(Object.keys(v).sort().join(",")!=="pattern,primary,quantity,secondary,sport"||!teamSports.some(s=>s.id===v.sport)||!teamColours.some(c=>c.id===v.primary)||!teamColours.some(c=>c.id===v.secondary)||!teamPatterns.some(p=>p.id===v.pattern)||typeof v.quantity!=="number"||!Number.isSafeInteger(v.quantity)||v.quantity<1||v.quantity>10000)throw Error("Choose a supported style and whole kit quantity.");
 return {sport:v.sport as TeamSport,primary:v.primary as TeamColour,secondary:v.secondary as TeamColour,pattern:v.pattern as TeamPattern,quantity:v.quantity};
}
export function parseTeamTemplateCommand(x:unknown):{action:"save";style:TeamTemplateStyle}|{action:"delete";id:string}{
 if(!x||typeof x!=="object"||Array.isArray(x))throw Error("Invalid template request.");
 const v=x as Record<string,unknown>;
 if(v.action==="save"&&Object.keys(v).sort().join(",")==="action,style")return {action:"save",style:parseTeamTemplateStyle(v.style)};
 if(v.action==="delete"&&Object.keys(v).sort().join(",")==="action,id"&&typeof v.id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v.id))return {action:"delete",id:v.id};
 throw Error("Invalid template request.");
}
export function applyTeamTemplate(style:TeamTemplateStyle):TeamDesign{
 return {...defaultTeamDesign,...parseTeamTemplateStyle(style)};
}

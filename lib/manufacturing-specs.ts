// Versioned draft targets. Never treat this library as product certification or actual stock.
export const specRevision="0.2";
export const specPreamble="KALËTHON manufacturing standard v0.2 — 10 December 2026. Internal proposed sampling targets, not confirmed specifications of BOSS, HUGO, Ralph Lauren, Nike, Adidas or ALO and not proof of product compliance. Each exact fabric variant, grade, measurement, stitch map and acceptance test must be approved against physical samples and current lab methods before bulk manufacture or sale.";
export const specGroups=["Lifestyle clothing","Performance clothing","Team sports","Combat apparel","Combat equipment","Sporting goods","Leather goods","Studio activewear"] as const;
export const stitchProfiles={
  "knit": {
    "seams": "514 four-thread overlock: 14–16 stitches/3 cm (~12–14 SPI); 406 twin-needle cover hem: 14–16/3 cm, 4–6 mm gauge; 301 topstitch: 12–14/3 cm. 6 mm overlock allowance; 20–25 mm hem; tape shoulders, secure ends.",
    "thread": "Core-spun polyester Tex 24–30 needle; textured polyester Tex 18–24 looper; ballpoint Nm 70–90, sample-dependent.",
    "quality": "Wash stability ≤3% each direction; spirality ≤3%; pilling grade ≥4 at agreed 2,000-cycle Martindale evaluation; no seam grin or cracking after stretch."
  },
  "fleece": {
    "seams": "514 overlock 12–14 stitches/3 cm; 406 cover 12–14/3 cm; 301 topstitch 10–12/3 cm; 8–10 mm allowances, double-needle reinforcement at pocket/zip; bartack pocket openings.",
    "thread": "Core-spun polyester Tex 30–40; textured polyester looper; ballpoint Nm 80–100 after sew trial.",
    "quality": "≤3% wash dimensional change; pilling grade ≥4 at agreed 2,000-cycle evaluation; matched rib/body shade and recovery; no seam tunnelling or zip waviness."
  },
  "stretch": {
    "seams": "514 overlock 14–16/3 cm; 406 or 602 cover 14–18/3 cm; 607 flatseam where abrasion matters, 12–16/3 cm; 6–8 mm seams, gussets and low-bulk intersections; secure seam ends.",
    "thread": "Core-spun polyester Tex 24–30 and soft textured polyester Tex 18–24; stretch/ballpoint Nm 70–90.",
    "quality": "≤3% dimensional change; pilling ≥4; seam extension at least 90% of fabric extension at same agreed load, no popped stitches; moisture test before/after laundering."
  },
  "woven": {
    "seams": "301 lockstitch 12–14/3 cm; 516 safety stitch 12–14/3 cm on load seams; 504 edge finish; 10–12 mm allowances; bartacks at fly, pockets, belt loops and vent bases.",
    "thread": "Core-spun polyester Tex 30–40; Nm 80–100 selected for fabric, avoid needle cutting.",
    "quality": "≤3% wash change; no seam slippage at agreed load; verify tensile/tear, stretch recovery and pocket durability; seam allowance and stitch density checked."
  },
  "rugby": {
    "seams": "Reinforced 516 safety seam or proven 514 plus independent 401/301 reinforcement, 12–14/3 cm; double topstitch on shoulder/side seams; reinforced collar and gusset, no exposed hard trims.",
    "thread": "High-tenacity core-spun polyester Tex 40–60; Nm 90–110 after trial.",
    "quality": "Seam strength, burst and pull tests defined from contact-use risk; compare against approved reference; no seam failure or hard exposed attachments."
  },
  "shell": {
    "seams": "301 10–12/3 cm; 10 mm allowances, enclosed seams; 516 on unlined joins where appropriate; bartack stress zones; seam tape only on a validated waterproof construction.",
    "thread": "Core-spun polyester Tex 30–40; appropriate fine sharp/ballpoint Nm 75–100.",
    "quality": "Test tear, abrasion, water repellency and seam performance for claimed use. No waterproof, down-fill or insulation claim without reports."
  },
  "leather": {
    "seams": "301 walking-foot lockstitch 3–4 mm stitch length (about 6–8.5 SPI); 3–4 mm consistent edge margin, 8–12 mm assembly allowance where applicable; backtack hidden; skive only noncritical folds; reinforced anchor patches.",
    "thread": "Bonded polyester Tex 70–90 for bags, Tex 45–70 for small goods; leather-point needle matched to thread and leather, approved by trial.",
    "quality": "Inspect grain, thickness, seam strength, flex, rubbing, edge adhesion, hardware corrosion and load-bearing assembly. No loose edges, exposed adhesive or torn stitch holes."
  },
  "leatherwear": {
    "seams": "301 leather lockstitch 2.8–3.3 mm length (~8–9 SPI), consistent topstitch; 10 mm allowances, reinforced zip and pocket ends; lining 301/504; avoid excess perforation.",
    "thread": "Bonded or core-spun polyester Tex 40–60; leather point matched to hide, trial before production.",
    "quality": "Test flex, tear, rubbing, finish adhesion, lining seams, zip and movement fit; no motorcycle protection claim."
  },
  "equipment": {
    "seams": "Supplier engineering drawing must specify panel construction, reinforcement and joint/fastener method; validate physical joints, attachments and material compatibility. No generic garment stitch schedule.",
    "thread": "Where sewn, use bonded high-tenacity polyester/nylon sized to substrate and verified by joint test; record exact thread, stitch length and needle in approved drawing.",
    "quality": "Set sport-specific dimensions, weight, endurance and performance thresholds with qualified lab; reject failed functional, sharp-edge or structural checks."
  },
  "protective": {
    "seams": "Protective construction, seam placement, joint strength and closure must follow qualified design review and applicable test protocol; no unvalidated construction substitutions.",
    "thread": "Supplier must document bonded high-tenacity thread, seam geometry, stitch length, material and component traceability; validate in accredited-lab test.",
    "quality": "Independent safety/risk classification and conformity assessment where required; impact/retention/fit/durability tests as applicable. No release without reports and human approval."
  }
} as const;
export type StitchProfile=keyof typeof stitchProfiles;
export type ManufacturingSpec={id:string;name:string;group:typeof specGroups[number];fit:string;material:string;weight:string;profile:StitchProfile;construction:string;decoration:string;stage:string;sewing?:string;quality?:string};
export const manufacturingSpecs:readonly ManufacturingSpec[]=[
  {
    "id": "KL-L01",
    "name": "Pullover hoodie",
    "group": "Lifestyle clothing",
    "fit": "Men / women; distinct regular, relaxed and modest blocks",
    "material": "100% combed compact ring-spun cotton face; 85/15 cotton/polyester brushed fleece or loopback",
    "weight": "420 GSM standard; 480 GSM heritage brushed",
    "profile": "fleece",
    "construction": "Double-layer shaped hood, kangaroo pocket, 95/5 cotton/elastane 2×2 rib 420–500 GSM, taped back neck; adult cord ends secure",
    "decoration": "Tonal satin K or controlled flat embroidery; optional water-based print",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L02",
    "name": "Full-zip hoodie",
    "group": "Lifestyle clothing",
    "fit": "Men / women; regular and relaxed blocks",
    "material": "80/20 cotton/polyester compact face loopback or brushed fleece",
    "weight": "450 GSM",
    "profile": "fleece",
    "construction": "Two-way premium No.5 zipper with tested tape, zip guard, matched rib and paired pockets, hood lining 200–240 GSM",
    "decoration": "Full wordmark embroidery or low-profile woven badge; align across zip",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L03",
    "name": "Crewneck sweatshirt / fine fleece",
    "group": "Lifestyle clothing",
    "fit": "Men / women; regular and relaxed",
    "material": "85/15 cotton/polyester fleece, combed cotton face",
    "weight": "360 GSM; 400 GSM heavyweight",
    "profile": "fleece",
    "construction": "Rib collar/cuffs/hem 380–450 GSM, shoulder tape, balanced neck opening",
    "decoration": "K embroidery or soft water-based print",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L04",
    "name": "Premium cotton T-shirt",
    "group": "Lifestyle clothing",
    "fit": "Men / women; crew, V-neck and modest length fit options",
    "material": "100% combed compact ring-spun cotton single jersey; enzyme finish, mercerised version by approval",
    "weight": "200 GSM standard; 240 GSM heavyweight",
    "profile": "knit",
    "construction": "Rib neck 220–280 GSM with 5% elastane, taped shoulders, 25 mm hem",
    "decoration": "Fine satin embroidery on stabilised fabric or soft water-based print",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L05",
    "name": "Signature piqué polo / contrast collar",
    "group": "Lifestyle clothing",
    "fit": "Men / women; regular and tailored blocks",
    "material": "100% combed long-staple cotton double piqué, mercerised; separate stretch option 95/5 cotton/elastane",
    "weight": "220 GSM standard; 240 GSM heritage",
    "profile": "knit",
    "construction": "Flat-knit collar/cuff 260–320 GSM, reinforced 2/3-button placket, matched contrast tipping, side vents and spare button",
    "decoration": "Left chest K embroidery; no puckering or collar distortion",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L06",
    "name": "Long-sleeve polo",
    "group": "Lifestyle clothing",
    "fit": "Men / women; sleeve and bust shaping by block",
    "material": "95/5 combed cotton/elastane piqué",
    "weight": "230 GSM",
    "profile": "knit",
    "construction": "Rib or self cuff, fused placket, shoulder tape and side vents",
    "decoration": "Fine embroidery with backing suitable for skin contact",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L07",
    "name": "Lifestyle jogging pants",
    "group": "Lifestyle clothing",
    "fit": "Men / women; tapered and straight",
    "material": "80/15/5 cotton/polyester/elastane double-knit",
    "weight": "330 GSM",
    "profile": "fleece",
    "construction": "Elastic waistband with enclosed cord, articulated knee, zip pockets, rib cuff or open hem",
    "decoration": "Small K embroidery; align logo on leg",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L08",
    "name": "Lifestyle tracksuit / track jacket",
    "group": "Lifestyle clothing",
    "fit": "Men / women; separate top and bottom sizing",
    "material": "75/20/5 cotton/polyester/elastane double-knit or interlock",
    "weight": "320 GSM; heavy set 480 GSM fleece as separately approved variant",
    "profile": "fleece",
    "construction": "Matched dye lot for top/bottom, No.5 zip, reinforced pockets, rib or self cuffs",
    "decoration": "Tonal embroidery, woven badge or low-profile print",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L09",
    "name": "Three-quarter shorts / cropped joggers",
    "group": "Lifestyle clothing",
    "fit": "Men / women; separate knee/calf fit",
    "material": "80/15/5 cotton/polyester/elastane loopback",
    "weight": "280 GSM",
    "profile": "fleece",
    "construction": "Reinforced crotch and pockets, enclosed elastic, 25 mm hem",
    "decoration": "Tonal embroidery",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L10",
    "name": "Lifestyle outerwear / gilet",
    "group": "Lifestyle clothing",
    "fit": "Men / women; jacket and sleeveless blocks",
    "material": "Woven nylon or polyester shell; separate tested insulation and lining",
    "weight": "110–150 GSM shell; 60–120 GSM synthetic insulation by use",
    "profile": "shell",
    "construction": "Zip guard, lined pockets, insulated seams, hardware test, optional validated DWR",
    "decoration": "Small woven badge or embroidery on non-membrane panel",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-L11",
    "name": "Cargo trousers",
    "group": "Lifestyle clothing",
    "fit": "Men / women; distinct hip and rise",
    "material": "97/3 cotton/elastane stretch twill",
    "weight": "250 GSM",
    "profile": "woven",
    "construction": "YKK-equivalent fly zip, belt loops, reinforced pockets, knee shaping",
    "decoration": "Tonal embroidered K or woven tab",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S01",
    "name": "Performance T-shirt / training top",
    "group": "Performance clothing",
    "fit": "Men / women; fitted, regular, relaxed",
    "material": "88/12 polyester/elastane interlock with engineered capillary wicking",
    "weight": "170 GSM",
    "profile": "stretch",
    "construction": "Mesh underarm 110–130 GSM where approved, low-profile neck and chafe-free seams",
    "decoration": "Stretch heat transfer or sublimation; no untested moisture claim",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S02",
    "name": "Golf performance polo",
    "group": "Performance clothing",
    "fit": "Men / women; tailored and regular",
    "material": "92/8 polyester/elastane micro piqué; cotton-blend lifestyle alternative separate",
    "weight": "175 GSM",
    "profile": "stretch",
    "construction": "Structured soft collar, stable placket, swing-friendly gusset and longer back hem",
    "decoration": "Fine heat transfer or small embroidery on stabilised placket area",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S03",
    "name": "Tennis performance shirt / polo",
    "group": "Performance clothing",
    "fit": "Men / women; shoulder rotation and bust fit",
    "material": "88/12 polyester/elastane stretch jersey",
    "weight": "175 GSM",
    "profile": "stretch",
    "construction": "Mesh zones where approved, unrestricted armhole, longer back hem, optional soft collar",
    "decoration": "Sublimation or stretch transfer, smooth inside",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S04",
    "name": "Padel performance shirt",
    "group": "Performance clothing",
    "fit": "Men / women; rotation and lateral movement",
    "material": "90/10 polyester/elastane interlock; optional engineered mesh",
    "weight": "155 GSM",
    "profile": "stretch",
    "construction": "Gusset, vented panels, quick-dry knit and clean neckline",
    "decoration": "Sublimation/soft transfer; validate dye migration",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S05",
    "name": "Pickleball performance shirt",
    "group": "Performance clothing",
    "fit": "Men / women; movement cut",
    "material": "90/10 polyester/elastane micro mesh",
    "weight": "160 GSM",
    "profile": "stretch",
    "construction": "Ventilation panels, smooth neck and unrestricted reach",
    "decoration": "Sublimation/transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S06",
    "name": "Running shirt / tank / ladies sports top",
    "group": "Performance clothing",
    "fit": "Men / women; long and modest options",
    "material": "90/10 polyester/elastane lightweight jersey",
    "weight": "130 GSM; mesh 100–120 GSM",
    "profile": "stretch",
    "construction": "Flat low-chafe seams, bound armholes, optional reflective trim tested",
    "decoration": "Low-profile transfer; reflective claims only after testing",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S07",
    "name": "Tennis / padel / pickleball skort",
    "group": "Performance clothing",
    "fit": "Women; UK 6–24 fit blocks; modest longer option",
    "material": "90/10 polyester/elastane woven outer; 80/20 nylon/elastane interlock liner",
    "weight": "160 GSM outer; 220 GSM liner",
    "profile": "stretch",
    "construction": "Opaque inner shorts, 60–80 mm stable waistband, ball pocket, movement/coverage fit test",
    "decoration": "Soft stretch logo; no abrasive backing",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S08",
    "name": "Tennis / padel / pickleball shorts",
    "group": "Performance clothing",
    "fit": "Men / women; 5–9 inch inseam by block",
    "material": "90/10 polyester/elastane four-way woven; optional 88/12 liner",
    "weight": "150 GSM shell; 175 GSM liner",
    "profile": "woven",
    "construction": "Gusset, ball pockets, bound seam edges, secure elastic, vent or liner",
    "decoration": "Low-profile transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S09",
    "name": "Running shorts",
    "group": "Performance clothing",
    "fit": "Men / women; 3–7 inch inseam and modest option",
    "material": "90/10 polyester/elastane ripstop stretch; 88/12 jersey liner",
    "weight": "115 GSM shell; 155 GSM liner",
    "profile": "woven",
    "construction": "Split or gusset hem, anti-chafe liner, secure pocket, optional tested reflective details",
    "decoration": "Lightweight transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S10",
    "name": "Training / gym shorts",
    "group": "Performance clothing",
    "fit": "Men / women; separate rise and length",
    "material": "88/12 polyester/elastane woven or approved interlock",
    "weight": "180 GSM shell; optional 180 GSM liner",
    "profile": "stretch",
    "construction": "Reinforced gusset, deep secure pockets, squat-opacity and movement test",
    "decoration": "Stretch transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S11",
    "name": "Golf trousers",
    "group": "Performance clothing",
    "fit": "Men / women; waist, hip, rise and leg-length blocks",
    "material": "88/12 nylon/elastane four-way stretch woven",
    "weight": "225 GSM",
    "profile": "woven",
    "construction": "Non-slip waistband by approval, stable fly, belt loops, deep pockets and articulated fit",
    "decoration": "Subtle woven label or tonal embroidery",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S12",
    "name": "Golf shorts",
    "group": "Performance clothing",
    "fit": "Men / women; knee and shorter blocks",
    "material": "90/10 nylon/elastane stretch woven",
    "weight": "200 GSM",
    "profile": "woven",
    "construction": "Belt loops, fly, reinforced pockets, seated/stretch comfort",
    "decoration": "Tonal embroidery",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S13",
    "name": "Performance jogging pants / three-quarter training pants",
    "group": "Performance clothing",
    "fit": "Men / women; full and 3/4 lengths",
    "material": "90/10 polyester/elastane double-knit",
    "weight": "240 GSM",
    "profile": "stretch",
    "construction": "Articulated knees, gusset, secure zip pockets, elastic cuff",
    "decoration": "Stretch transfer or tonal badge",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S14",
    "name": "Performance tracksuit / warm-up jacket",
    "group": "Performance clothing",
    "fit": "Men / women; separate tops and bottoms",
    "material": "92/8 polyester/elastane tricot or double-knit",
    "weight": "250 GSM",
    "profile": "stretch",
    "construction": "Tested coil zip, mesh panel if approved, knee shaping and zip hem options",
    "decoration": "Sublimation on compatible panels; flat heat transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S15",
    "name": "Golf quarter-zip / technical midlayer",
    "group": "Performance clothing",
    "fit": "Men / women; swing-friendly block",
    "material": "88/12 polyester/elastane brushed interlock",
    "weight": "250 GSM",
    "profile": "stretch",
    "construction": "Quarter zip with chin guard, low-bulk cuffs and shoulder seams",
    "decoration": "Tonal embroidery on reinforced panel or transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-S16",
    "name": "Ladies leggings / modest performance trousers",
    "group": "Performance clothing",
    "fit": "Women; UK 6–24, independent inseams",
    "material": "75/25 nylon/elastane dense interlock",
    "weight": "250 GSM",
    "profile": "stretch",
    "construction": "High-rise double waistband, gusset, opacity under strain and stretch recovery test",
    "decoration": "Soft transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T01",
    "name": "Football match shirt",
    "group": "Team sports",
    "fit": "Adult men/women and separately validated youth sizing",
    "material": "100% polyester engineered interlock, mesh panels",
    "weight": "145 GSM body; 110 GSM mesh",
    "profile": "stretch",
    "construction": "Underarm airflow, football-specific sleeve and collar, avoid rough crest backing",
    "decoration": "Full dye sublimation plus tested transfer crests, names/numbers per competition",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T02",
    "name": "Football match / training shorts",
    "group": "Team sports",
    "fit": "Adult men/women; youth separately",
    "material": "100% polyester interlock or 90/10 stretch woven",
    "weight": "150 GSM",
    "profile": "stretch",
    "construction": "Enclosed elastic, internal adult drawcord, no hard attachments for match use",
    "decoration": "Sublimation and compliant numbers",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T03",
    "name": "Cricket whites shirt",
    "group": "Team sports",
    "fit": "Adult men/women; youth separately",
    "material": "100% polyester micro piqué or 92/8 performance blend",
    "weight": "185 GSM",
    "profile": "stretch",
    "construction": "White/cream shade standard, UV claims tested, soft collar and freedom of bowling motion",
    "decoration": "Tonal or club crest embroidery/transfer within rules",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T04",
    "name": "Cricket trousers",
    "group": "Team sports",
    "fit": "Adult men/women; graded waist and inseam",
    "material": "95/5 polyester/elastane woven",
    "weight": "220 GSM",
    "profile": "woven",
    "construction": "Reinforced knee and seat, secure waistband, opacity test",
    "decoration": "Club badge only per approved placement",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T05",
    "name": "Cricket coloured match jersey",
    "group": "Team sports",
    "fit": "Adult men/women; youth separately",
    "material": "100% polyester interlock, mesh zones",
    "weight": "165 GSM",
    "profile": "stretch",
    "construction": "Bowling reach, collar option, mesh ventilation and high-opacity lighter colours",
    "decoration": "Full sublimation names, numbers, sponsor layout by approval",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T06",
    "name": "Rugby match jersey",
    "group": "Team sports",
    "fit": "Men / women; contact-fit and separately engineered youth",
    "material": "92/8 high-tenacity polyester/elastane dense interlock",
    "weight": "270 GSM",
    "profile": "rugby",
    "construction": "Reinforced collar and shoulders, underarm gusset, no hard exposed trim",
    "decoration": "Sublimation; competition-approved sponsor and number placements",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T07",
    "name": "Rugby shorts",
    "group": "Team sports",
    "fit": "Men / women; separate fit",
    "material": "100% high-tenacity polyester woven ripstop",
    "weight": "250 GSM",
    "profile": "rugby",
    "construction": "Reinforced crotch, secure enclosed waistband, no external hardware",
    "decoration": "Sublimation on compatible fabric or soft transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T08",
    "name": "Club training and travel kit",
    "group": "Team sports",
    "fit": "Men/women, youth-specific safety review",
    "material": "92/8 polyester/elastane warm-up knit",
    "weight": "240 GSM",
    "profile": "stretch",
    "construction": "Track jacket, polo, training tee, shorts and joggers use approved family block; match shade",
    "decoration": "Sublimation, embroidery or tested names and numbers",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-T09",
    "name": "Basketball / volleyball kits",
    "group": "Team sports",
    "fit": "Men/women, youth separately",
    "material": "100% polyester breathable interlock / mesh",
    "weight": "155 GSM",
    "profile": "stretch",
    "construction": "Sport-specific reach, neckline, armhole, short and coverage; validate competition rules",
    "decoration": "Sublimation with approved numbers",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-F01",
    "name": "Boxing shorts / trunks",
    "group": "Combat apparel",
    "fit": "Men / women; adult fit by waist",
    "material": "100% polyester satin with optional stretch panels",
    "weight": "150 GSM body; 200 GSM waistband",
    "profile": "woven",
    "construction": "Wide elastic waist, split hem, smooth internal seams, no exposed metal",
    "decoration": "Sublimation or stitched satin patch, rule-checked",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-F02",
    "name": "MMA fight shorts",
    "group": "Combat apparel",
    "fit": "Men / women; adult combat movement block",
    "material": "90/10 polyester/elastane woven; 80/20 stretch gusset",
    "weight": "180 GSM body; 220 GSM gusset",
    "profile": "stretch",
    "construction": "Secure low-profile internal closure, no external pockets, hard fittings or sharp edges; grappling fit",
    "decoration": "Sublimation or bonded stretch branding, competition review",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-F03",
    "name": "Rash guard / grappling top",
    "group": "Combat apparel",
    "fit": "Men / women; compression and modest blocks",
    "material": "80/20 polyester/elastane interlock",
    "weight": "230 GSM",
    "profile": "stretch",
    "construction": "607 flatseam or proven low-profile cover construction; long/short sleeves; stretch recovery and chafe test",
    "decoration": "Full sublimation; no hard badge",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-F04",
    "name": "Grappling spats / compression shorts",
    "group": "Combat apparel",
    "fit": "Men / women; opaque graded compression fit",
    "material": "75/25 nylon/elastane interlock",
    "weight": "250 GSM",
    "profile": "stretch",
    "construction": "Flat seams, secure waistband, gusset, squat opacity and snag testing",
    "decoration": "Sublimation if polyester substrate; otherwise validated stretch transfer",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-F05",
    "name": "Boxing vest / walkout kit / Muay Thai shorts",
    "group": "Combat apparel",
    "fit": "Men / women; discipline-specific fit",
    "material": "100% polyester mesh for vest; polyester satin shorts; cotton fleece walkout top",
    "weight": "145 GSM vest; 150 GSM satin; 360 GSM fleece",
    "profile": "stretch",
    "construction": "Use discipline-specific approved pattern; walkout fleece uses KL-L03 stitching; smooth competition apparel",
    "decoration": "Sublimation or embroidery for walkout only; rule-check",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-F06",
    "name": "BJJ gi / martial arts uniform",
    "group": "Combat apparel",
    "fit": "Men / women; separate shrinkage-aware size blocks",
    "material": "100% combed cotton pearl weave jacket and cotton ripstop trousers",
    "weight": "450 GSM jacket; 230 GSM trousers",
    "profile": "rugby",
    "construction": "Reinforced collar, knees and load seams; federation-specific dimensions and fabric rules",
    "decoration": "Approved patches/embroidery only",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-E01",
    "name": "Boxing training / sparring gloves",
    "group": "Combat equipment",
    "fit": "Adult labelled weight sizes; training and sparring separate; fit trial",
    "material": "Proposed full-grain cowhide outer 1.0–1.4 mm or separately tested PU; qualified multilayer foam and smooth lining",
    "weight": "8–18 oz range by intended use; exact model tolerance set by qualified design",
    "profile": "protective",
    "construction": "Document foam composition/density, impact attenuation, closure retention, thumb attachment and glove mass by model; independent testing before sale",
    "decoration": "Debossed/printed mark away from impact and stitching; no structural compromise",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-E02",
    "name": "MMA training / competition gloves",
    "group": "Combat equipment",
    "fit": "Adult hand circumference sizes; distinct competition and sparring models",
    "material": "Cowhide or validated synthetic outer, model-specific padding and lining",
    "weight": "Thickness, mass and padding to be set by qualified lab and governing rules",
    "profile": "protective",
    "construction": "Risk assessment for finger/thumb fit, retention, impact and abrasion; no competition claim without approval",
    "decoration": "Low-profile print or deboss, never alter protective layers",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-E03",
    "name": "Headguards / shin guards / groin protection",
    "group": "Combat equipment",
    "fit": "Size-specific fit and coverage; independently assessed",
    "material": "Validated leather/synthetic shells and impact-absorbing system; soft lining",
    "weight": "Engineering specification per protective model",
    "profile": "protective",
    "construction": "Applicable PPE classification, impact/coverage/retention and instructions; no concussion-prevention guarantee",
    "decoration": "Nonintrusive markings only; required labels remain visible",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-E04",
    "name": "Focus mitts / Thai pads / kick shields",
    "group": "Combat equipment",
    "fit": "Trainer-specific sizes and grips",
    "material": "Full-grain or tested synthetic outer; engineered foam core; reinforced backing",
    "weight": "Model-specific mass and thickness established by impact tests",
    "profile": "protective",
    "construction": "Assess holder protection, strap retention, fatigue and impact loads; qualified test plan",
    "decoration": "Printed logo outside grip and impact-critical zones",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-E05",
    "name": "Punch bags / speed balls / double-end balls",
    "group": "Combat equipment",
    "fit": "Training model, mounting and intended fill class",
    "material": "Heavy-duty leather or coated textile, validated liner and load-bearing hardware",
    "weight": "Dimensions, mass and maximum fill/mounting load from engineering drawing",
    "profile": "equipment",
    "construction": "Test suspension, attachment fatigue, seams, leakage, inflation and instructions; no unsafe home-fill assumptions",
    "decoration": "Durable print with no weakening of load seams",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-E06",
    "name": "Hand wraps / gym bags",
    "group": "Combat equipment",
    "fit": "Adult wrap lengths and bag volumes by approved spec",
    "material": "Cotton/elastane wrap; high-tenacity polyester bag with coated lining",
    "weight": "Wrap 180–230 GSM; bag textile 600D–900D",
    "profile": "equipment",
    "construction": "Test hook-loop, wrap stretch/colourfastness, bag handle load and zip endurance; no protection rating implied",
    "decoration": "Woven label or tested print",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G01",
    "name": "Cricket bats",
    "group": "Sporting goods",
    "fit": "Adult and junior size profiles per approved sport rules",
    "material": "Traceable willow grade, cane handle and approved grip; no unsubstantiated grade claim",
    "weight": "Dimensions, mass and balance by signed model drawing",
    "profile": "equipment",
    "construction": "MCC Law 5 dimensional compliance for intended category; handle and blade integrity, rebound and durability by test; visual grain alone is not a performance rating",
    "decoration": "Approved decals; no structural alteration",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G02",
    "name": "Cricket balls",
    "group": "Sporting goods",
    "fit": "Men/women/youth match or practice grades",
    "material": "Selected leather cover, validated core and seam; separate practice construction",
    "weight": "Mass and circumference per intended MCC Law 4 category",
    "profile": "equipment",
    "construction": "Check roundness, seam consistency, compression/rebound, colourfastness and weather response; independent match approval",
    "decoration": "Stamp or print that does not alter grip",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G03",
    "name": "Cricket batting gloves / pads / protective gear",
    "group": "Sporting goods",
    "fit": "Graded adult/youth, fit and coverage",
    "material": "Validated protective assemblies, abrasion-resistant outer, moisture-managing lining",
    "weight": "Engineering and lab-defined mass and thickness by model",
    "profile": "protective",
    "construction": "Review PPE applicability and relevant cricket protection test methods; helmets separate specialist programme; do not claim certification",
    "decoration": "Nonintrusive brand mark, keep traceability visible",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G04",
    "name": "Football match / training balls",
    "group": "Sporting goods",
    "fit": "Size 5 adult; smaller sizes by governing rules",
    "material": "Textured PU outer, validated backing and bladder; separately approved thermal-bonded or stitched construction",
    "weight": "Adult size 5 target 430 g, 69 cm; IFAB range 410–450 g / 68–70 cm",
    "profile": "equipment",
    "construction": "Test circumference, roundness, mass, rebound, water uptake, pressure loss; match marks only through authorised programme",
    "decoration": "Print panels before validated assembly",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G05",
    "name": "Rugby balls",
    "group": "Sporting goods",
    "fit": "Adult size and junior models",
    "material": "Four-panel textured synthetic rubber composite with validated bladder",
    "weight": "Adult target 435 g within World Rugby 410–460 g",
    "profile": "equipment",
    "construction": "Verify dimensions, pressure, grip wet/dry, rebound and seam integrity against governing rules",
    "decoration": "Durable panel print",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G06",
    "name": "Tennis / padel rackets / pickleball paddles",
    "group": "Sporting goods",
    "fit": "Model-specific adult and junior dimensions",
    "material": "Qualified composite layup and grip; core material separately specified by discipline",
    "weight": "Weight, balance, stiffness and dimensions by approved model and sport rules",
    "profile": "equipment",
    "construction": "Structural fatigue/impact, grip retention and sport-specific dimensional/performance tests; no certification claim",
    "decoration": "Decals under approved finish",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G07",
    "name": "Racket / cricket / team equipment bags",
    "group": "Sporting goods",
    "fit": "Volume, compartment and carry-fit specification",
    "material": "600D–900D high-tenacity polyester or 420D nylon; coated lining",
    "weight": "Fabric denier plus measured GSM and abrasion performance",
    "profile": "equipment",
    "construction": "Reinforced load paths; hardware and strap load/cycle tests; check compartments against actual gear",
    "decoration": "Embroidery or transfer on non-load panel",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-G08",
    "name": "Resistance bands / skipping ropes / mats / cones",
    "group": "Sporting goods",
    "fit": "Resistance and dimension classes per model",
    "material": "Qualified elastomer, rope and foam compositions; latex disclosure where relevant",
    "weight": "Model-specific resistance, dimensions, mass and thickness",
    "profile": "equipment",
    "construction": "Tensile/fatigue, breakage, grip/slip, chemical risk and instructions as applicable; no guessed safe working loads",
    "decoration": "Tested durable print, no weakened substrate",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE01",
    "name": "Weekender / duffel / travel holdall",
    "group": "Leather goods",
    "fit": "Medium and large; signed dimension drawings",
    "material": "Full-grain cowhide, 1.5–1.8 mm; 250 GSM cotton twill or 210D lining",
    "weight": "Thickness target 1.6 mm; 2.0 mm reinforcement patches by test",
    "profile": "leather",
    "construction": "No.8–10 quality zip; reinforced handles, base feet, edge finish, bonded reinforcement; Kinetic Weave optional controlled panel",
    "decoration": "Blind deboss/foil on approved patch; no print on load seam",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE02",
    "name": "Handbag / tote / shoulder / crossbody bag",
    "group": "Leather goods",
    "fit": "Small/medium/large, strap drop and closure drawing",
    "material": "Full-grain cowhide 1.2–1.6 mm; smooth or pebbled; 220–250 GSM lining",
    "weight": "1.4 mm target; gusset 1.2 mm by approved design",
    "profile": "leather",
    "construction": "Clean symmetric panels, protected corners, plated hardware, reinforced strap anchors, magnetic/zip closure tested",
    "decoration": "Debossed K, controlled foil or engraved hardware",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE03",
    "name": "Laptop bag / briefcase / messenger / backpack",
    "group": "Leather goods",
    "fit": "13/14/15/16-inch model-specific fit; laptop dimensions rather than nominal screen alone",
    "material": "Full-grain cowhide 1.4–1.8 mm; soft lining and validated closed-cell padding",
    "weight": "1.6 mm shell; foam starting 5–8 mm subject to protection test",
    "profile": "leather",
    "construction": "Suspended padded sleeve, secure closure, reinforcement, actual device fit and loaded strap testing; no drop-proof claim",
    "decoration": "Deboss/metal mark on non-load panel",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE04",
    "name": "Wallet / cardholder / passport holder",
    "group": "Leather goods",
    "fit": "Signed card slot and folded dimensions",
    "material": "Full-grain calf/cowhide 0.8–1.2 mm; skived pocket leather",
    "weight": "1.0 mm target; 0.6–0.8 mm internal pockets by trial",
    "profile": "leather",
    "construction": "Even 2.5–3 mm stitch length for small goods; thin edges, no bulky folds; test card retention and repeated flex",
    "decoration": "Blind deboss or foil aligned to drawing; RFID claim requires testing",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE05",
    "name": "Zip purse / leather pouch / wash bag",
    "group": "Leather goods",
    "fit": "Small/large; closure and compartment drawings",
    "material": "Full-grain cowhide or goatskin 1.0–1.4 mm; suitable washable lining for wash bag",
    "weight": "1.2 mm target",
    "profile": "leather",
    "construction": "No.3–5 premium zipper; clean corner radii, smooth edge coating, zip pull retention",
    "decoration": "Deboss/foil or engraved pull",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE06",
    "name": "Leather belt / key case / document holder",
    "group": "Leather goods",
    "fit": "Belt length to centre hole; case dimension drawings",
    "material": "Full-grain cowhide; belt 3.0–3.8 mm; case 1.0–1.4 mm",
    "weight": "Belt 3.5 mm; small case 1.2 mm target",
    "profile": "leather",
    "construction": "Test buckle/fastener retention; sealed edges and smooth hole cuts; avoid weak bonded layers",
    "decoration": "Blind deboss/engraved hardware",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-LE07",
    "name": "Leather jacket",
    "group": "Leather goods",
    "fit": "Men/women; separate shoulder, bust, waist and sleeve blocks",
    "material": "Full-grain lambskin 0.7–0.9 mm or goatskin/cowhide 0.9–1.2 mm; woven viscose/polyester lining",
    "weight": "Lambskin 0.8 mm target; other hides by approved sample",
    "profile": "leatherwear",
    "construction": "Premium No.5 zipper, reinforced pocket entries, smooth lining and mobility fit; dye-lot matched panels",
    "decoration": "Small debossed label or approved internal woven branding; no protective riding claim",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A01",
    "name": "Studio sports bra",
    "group": "Studio activewear",
    "fit": "Women UK 6–24 starting range; separate cup coverage trials",
    "material": "82/18 nylon/elastane brushed double-knit; 140–170 GSM soft lining",
    "weight": "240–260 GSM body",
    "construction": "Wide 35–45 mm enclosed underband, smooth bound armhole, removable pad option with secure pocket; separate pad-free model.",
    "decoration": "Soft tonal transfer; no hard chest badge or rough backing.",
    "profile": "stretch",
    "sewing": "514 overlock 14–16/30 mm; 406 cover 14–16/30 mm; soft textured looper; Tex 24–30 core-spun, Nm 70–80 stretch needle.",
    "quality": "Underband recovery, fit/coverage and chafe; seam stretch and wash; light/medium support only after evidence.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A02",
    "name": "Adjustable support sports bra",
    "group": "Studio activewear",
    "fit": "Women; UK/US band 28–44, cups A–F prototype programme",
    "material": "78/22 polyester/elastane dense interlock, power-mesh back panel and soft lining",
    "weight": "260–300 GSM body; 160–200 GSM mesh",
    "construction": "Adjustable wide straps, enclosed edges, engineered cups and stable band, padded closure as approved.",
    "decoration": "Soft printed logo or external stretch transfer, no abrasive lining.",
    "profile": "stretch",
    "sewing": "514 / 406 on stretch seams; qualified reinforced strap and closure attachment; Tex 30 core-spun; Nm 75–90 trial.",
    "quality": "Independently measure motion, support, retention, strap pull, pressure and comfort; no high-support claim until verified.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A03",
    "name": "Contoured yoga tank",
    "group": "Studio activewear",
    "fit": "Women UK 6–24; fitted, longline and separately approved built-in bra option",
    "material": "84/16 nylon/elastane soft matte interlock",
    "weight": "210–230 GSM",
    "construction": "Soft binding, sculpted armhole, optional shelf bra subject to separate band/cup fit, no bulky seams.",
    "decoration": "Low-profile stretch transfer, no contrast bleed.",
    "profile": "stretch",
    "sewing": "514 14–16/30 mm; 406 14–18/30 mm; 6 mm allowance; Tex 24–30, Nm 70–80.",
    "quality": "Stretch/recovery, opacity, chafe and wash appearance; shelf support separately tested.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A04",
    "name": "High-rise biker short",
    "group": "Studio activewear",
    "fit": "Women UK 6–24; 6 and 8 in inseam options",
    "material": "78/22 nylon/elastane dense matte interlock",
    "weight": "250–280 GSM",
    "construction": "Double-layer 80–100 mm waistband, gusset, smooth leg opening; optional side pocket.",
    "decoration": "Small stretch transfer; no stiff logo at gusset or leg opening.",
    "profile": "stretch",
    "sewing": "514 / 607 14–16/30 mm; 406 cover 14–18/30 mm; Tex 24–30 and textured looper; Nm 70–90.",
    "quality": "Squat-opacity at intended stretch, recovery, chafe, seam burst, repeated laundering.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A05",
    "name": "Flared studio leggings",
    "group": "Studio activewear",
    "fit": "Women UK 6–24; petite / regular / tall length",
    "material": "80/20 nylon/elastane soft matte dense jersey",
    "weight": "250–280 GSM",
    "construction": "High-rise double waistband, gusset, controlled knee-to-flare shape, clean hem.",
    "decoration": "Subtle stretch transfer; optional tonal side branding.",
    "profile": "stretch",
    "sewing": "514 / 607 14–16/30 mm; 406 cover 14–18/30 mm; 6–8 mm allowance; Tex 24–30; Nm 70–90.",
    "quality": "Opacity and recovery; flare symmetry and hem drape; test seam extension and abrasion.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A06",
    "name": "Sculpt 7/8 leggings",
    "group": "Studio activewear",
    "fit": "Women UK 6–24; 24-inch regular inseam, full length option as separate model",
    "material": "78/22 polyester/elastane dense performance interlock; matte or subtle sheen by approval",
    "weight": "260–290 GSM",
    "construction": "Double-layer contoured waistband, gusset and minimal front seam where prototype permits; bonded seams only after peel and wash tests.",
    "decoration": "Low-migration stretch transfer or compatible sublimation.",
    "profile": "stretch",
    "sewing": "514 / 607 14–16/30 mm; 406 14–18/30 mm; Tex 24–30; Nm 70–90.",
    "quality": "Opacity at stretch, seam extension, dimensional recovery, moisture management and colourfastness.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A07",
    "name": "Cropped studio sweatshirt",
    "group": "Studio activewear",
    "fit": "Women UK 6–24; relaxed crop and longer version",
    "material": "85/15 combed cotton/polyester brushed fleece",
    "weight": "360–400 GSM",
    "construction": "Dropped shoulder, rib cuff and wide rib hem; retain intended waist coverage; optional side vents.",
    "decoration": "Fine K embroidery or soft water-based screen print.",
    "profile": "fleece",
    "sewing": "514 overlock 12–14/30 mm; 406 12–14/30 mm; Tex 30–40; Nm 80–100; 8–10 mm allowance.",
    "quality": "Pilling ≥4, ≤3% shrinkage, rib recovery and hem symmetry.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A08",
    "name": "Oversized studio sweatshirt",
    "group": "Studio activewear",
    "fit": "Men/unisex XS–3XL; separate women UK 6–24 oversized block",
    "material": "80/20 compact cotton-face polyester-blend fleece, brushed inner",
    "weight": "420–460 GSM",
    "construction": "Dropped shoulder, wide sleeve, 2×2 rib, taped neck, spacious body.",
    "decoration": "Tonal embroidery, low-profile badge or soft screen print.",
    "profile": "fleece",
    "sewing": "514 12–14/30 mm; 406 12–14/30 mm; 301 topstitch 10–12/30 mm; Tex 30–40, Nm 80–100.",
    "quality": "Wash stability and pilling; no twisted sleeves; test drape and rib recovery.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A09",
    "name": "Tennis / studio dress",
    "group": "Studio activewear",
    "fit": "Women UK 6–24; regular and modest length; separate inner-short sizing",
    "material": "85/15 polyester/elastane interlock; 80/20 nylon/elastane inner short",
    "weight": "190–220 GSM body; 220–250 GSM inner short",
    "construction": "Contoured bodice, unrestricted shoulder, flared skirt and opaque removable or integrated inner short; ball pocket if approved.",
    "decoration": "Soft transfer, nonabrasive seams and no hard logo.",
    "profile": "stretch",
    "sewing": "514 / 406 14–16/30 mm; 607 at chafe points; Tex 24–30; Nm 70–90; 6–8 mm allowance.",
    "quality": "Coverage in movement, opacity, seam stretch, ball pocket security and wash.",
    "stage": "Draft — sampling and approval required"
  },
  {
    "id": "KL-A10",
    "name": "Studio lounge jogger",
    "group": "Studio activewear",
    "fit": "Men/unisex and separate women; matching co-ord with KL-A08 / KL-A07",
    "material": "80/20 compact cotton/polyester loopback or brushed fleece",
    "weight": "380–420 GSM",
    "construction": "Relaxed seat, enclosed elastic, premium drawcord (adult), clean deep pockets and rib or open hem.",
    "decoration": "Small tonal embroidery or approved low-profile transfer.",
    "profile": "fleece",
    "sewing": "514 12–14/30 mm; 406 12–14/30 mm; reinforce pockets; Tex 30–40, Nm 80–100.",
    "quality": "Pilling, wash stability, matching dye lots, pocket strength and waistband recovery.",
    "stage": "Draft — sampling and approval required"
  }
];
export const commonQualityRules=[
  [
    "Material and GSM",
    "Condition swatches per ISO 139. Measure mass per unit area using agreed fabric method (e.g. ASTM D3776); target nominal ±5%, unless tighter approved range. Verify fibre composition with ISO 1833 series; record mill, lot, finish and certificates. Never claim recycled/organic content without evidence."
  ],
  [
    "Stitch quality",
    "Use listed stitch-class notation as an initial sewing schedule. Factory must approve machine, stitch density, seam width/allowance, thread Tex, needle, tension and seam stretch on actual fabric. Count stitches over 30 mm; no skipped stitches, raw edges, holes, loose tails, puckering, twisted seams or unsecured bartacks. Target topstitch alignment ±1 mm; seam allowance ±1 mm; symmetry ±3 mm."
  ],
  [
    "Garment dimensions",
    "Signed graded point-of-measure chart for each men's, women's, unisex or youth block; measure after conditioning and after laundering. Starting tolerances ±1 cm major flat dimensions/length, ±0.5 cm small openings/collars and logo placement ±3 mm (or approved tighter drawing). No generic conversion between men's and women's patterns."
  ],
  [
    "Colour and wash",
    "Approve physical lab dips, master swatch and contrast trim pairs; target CIEDE2000 ΔE00 ≤1.0 against master under agreed measurement geometry/illuminant; visual assessment for texture, metamerism and shade bands. ISO 105-C06 wash change/staining ≥4; ISO 105-X12 dry rubbing ≥4, wet ≥3–4; ISO 105-E04 perspiration ≥4; ISO 105-B02 light target ≥4 on applicable materials. Agree conditions with lab."
  ],
  [
    "Dimensional and surface stability",
    "ISO 6330/5077 or AATCC TM135 after three labelled-care washes: target ≤3% length/width, knit spirality ≤3%; ISO 12945-2 pilling grade ≥4 at agreed 2,000-cycle check, with material-specific exceptions agreed before order. Record initial and washed weight and appearance. Verify seam rupture/slippage, burst (knits) and stretch/recovery at approved loads."
  ],
  [
    "Moisture management",
    "Use generic KALËTHON moisture-management wording only after results. Starting targets: AATCC TM195 overall moisture management capacity ≥0.60 and AATCC TM197 vertical wicking ≥100 mm in 30 min (specified direction and protocol); compare AATCC TM201 drying rate against a preselected benchmark. Recheck after 20 labelled-care washes; agree absolute drying threshold before approving any claim. Dri-FIT and AEROREADY are other brands' terms."
  ],
  [
    "Decoration — embroidery",
    "Use approved master K/wordmark vector, never redraw. 40-weight colourfast trilobal polyester embroidery thread, 75/11 embroidery needle as a trial start; satin stitch spacing 0.35–0.45 mm, tatami 0.40–0.50 mm, appropriate underlay and stabiliser; minimum text stroke 1 mm, height 5 mm unless digitised proof passes. Trim jump threads; no visible bobbin, gaps, distortion, rough backing or puckering. Verify exact logo dimensions on signed artwork, not an assumed stitch count."
  ],
  [
    "Decoration — print & transfer",
    "Cotton: low-hand water-based screen print or approved high-opacity alternative. Polyester: low-migration stretch transfer or dye sublimation on compatible polyester. Factory records ink, press temperature/time/pressure and supplier cure specification; do not prescribe one universal setting. Logo placement ±3 mm; colour ΔE00 ≤1.5 where instrumentally measurable. After 20 labelled-care washes: no visible peel, crack, delamination or dye bleed; test stretch, rubbing and migration on actual dark/light substrate."
  ],
  [
    "Leather and hardware",
    "Approve hide species, tannage, grade, thickness (target ±0.1 mm small goods/garments, ±0.2 mm bags), colour and finish. Verify ISO 11640 rubbing, ISO 5402-1 flex and ISO 3376 tensile/extension where applicable; check restricted substances including chromium VI via appropriate lab method (ISO 17075 series), azo dyes and applicable market limits. Confirm hardware nickel release where relevant; no vague 'genuine leather' substitution. Edge coat smooth and bonded, no cracks or dye transfer."
  ],
  [
    "Safety and claims",
    "Equipment and protective products require qualified engineering risk review, current sport rules, applicable law and accredited-lab testing before publication. UK PPE classification/conformity assessed per intended use; technical file, instructions, traceability, declarations and marking where required. No fabricated CE/UKCA, FIFA, federation, impact, UV, waterproof, anti-odour or sustainability claims."
  ],
  [
    "Inspection and release",
    "Proposed internal lot inspection ISO 2859-1:2026 normal general level II; major AQL 1.5, minor AQL 2.5; zero observed critical defects and separate 100% safety-critical checks. Agree defect catalogue, lot/sample sizes and Ac/Re from current standard; not a blanket allowable defect percentage. Quarantine failed lots; rework and reinspect; no substitution without revised approval."
  ],
  [
    "Factory approval package",
    "Supplier identity, mill/tannery, BOM and trims, fabric/finish swatches, graded POM/drawing, approved artwork and stitch map, prototype/fit sample, size set, pre-production sealed sample, lab reports, signed cost and lead time, in-line/final QC, care/fibre/origin labels, packaging and batch traceability. Capture reviewer, date, version and evidence. No bulk order or commerce publication from draft alone."
  ]
] as const;
export const manufacturingReferences=[
  ["ALO Airbrush activewear (benchmark only)","https://content.aloyoga.com/products/w5473r-high-waist-airbrush-legging-white"],
  ["ALO Airlift activewear (benchmark only)","https://content.aloyoga.com/products/w54184r-airlift-high-waist-sleek-legging-black"],
  ["ALO sports bra fit guide (benchmark only)","https://www.aloyoga.com/it-sm/blogs/alo-blog/how-to-choose-the-right-sports-bra-for-you"],
  [
    "Ralph Lauren cotton mesh polo (benchmark only)",
    "https://www.ralphlauren.co.uk/en/the-iconic-classic-fit-mesh-polo-401480.html"
  ],
  [
    "BOSS mercerised stretch piqué (benchmark only)",
    "https://www.hugoboss.com/uk/zip-up-sweatshirt-in-mercerised-stretch-cotton-pique/hbeu50532755_404.html"
  ],
  [
    "Nike performance technology explainer (benchmark only)",
    "https://about.nike.com/en-GB/newsroom/collections/explainer-what-nike-dri-fit-aero-fit-therma-fit-and-storm-fit-actually-do"
  ],
  [
    "Coats sewing application guide",
    "https://www.coats.com/en-us/industries/apparel/applications/sports-and-activewear/t-shirts/"
  ],
  [
    "ISO 12945-2 pilling method",
    "https://www.iso.org/standard/75375.html"
  ],
  [
    "ISO 2859-1:2026 acceptance sampling",
    "https://www.iso.org/standard/2859-1"
  ],
  [
    "UK PPE requirements",
    "https://www.gov.uk/government/publications/personal-protective-equipment-enforcement-regulations-2018/regulation-2016425-and-the-personal-protective-equipment-enforcement-regulations-2018-great-britain"
  ],
  [
    "UK textile labelling",
    "https://www.gov.uk/guidance/textile-labelling"
  ],
  [
    "IFAB Law 2",
    "https://www.theifab.com/laws/2025-26/the-ball/"
  ],
  [
    "World Rugby Law 2",
    "https://passport.world.rugby/laws-of-the-game/laws-by-number/2-ball/"
  ]
] as const;
export function filterManufacturingSpecs(group:string,query:string){const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return manufacturingSpecs.filter(s=>(!group||s.group===group)&&terms.every(t=>[s.id,s.name,s.group,s.fit,s.material,s.weight,s.construction,s.decoration].join(" ").toLowerCase().includes(t)));}
export function factoryBrief(spec:ManufacturingSpec){const p=stitchProfiles[spec.profile];return [specPreamble,"",spec.id+" | "+spec.name+" | "+spec.stage,"Fit and range: "+spec.fit,"Material: "+spec.material,"Weight/thickness: "+spec.weight,"Construction: "+spec.construction,"Seams and sewing: "+(spec.sewing??p.seams),"Thread/needle: "+(spec.sewing?"See product-specific schedule above; confirm by sew trial.":p.thread),"Product quality: "+(spec.quality??p.quality),"Decoration: "+spec.decoration,"",...commonQualityRules.map(([name,value])=>name+": "+value),"","Supplier / factory: __________________","BOM & material lot: __________________","Signed drawing / graded POM: __________________","Sample / artwork revision: __________________","Lab report references: __________________","Reviewer / approval / date: __________________","DRAFT: no production or publication authorised."].join("\n");}

// Stable department slugs remain the source of catalogue and trade quote identity.
export const divisions = [
  { id: "lifestyle", name: "KALËTHON Lifestyle", line: "Considered essentials, tailoring-inspired sportswear and city layers.", departments: ["men", "women"], mode: "catalogue", visualDepartment: "men" },
  { id: "performance", name: "KALËTHON Performance", line: "Movement-led apparel for court, course and training.", departments: ["sport"], mode: "catalogue", visualDepartment: "sport" },
  { id: "studio", name: "KALËTHON Studio", line: "Studio-to-street activewear and relaxed layers.", departments: ["studio"], mode: "enquiry", visualDepartment: "studio" },
  { id: "leather", name: "KALËTHON Leather", line: "Bags, small leather goods and proposed leather jackets.", departments: ["leather"], mode: "enquiry", visualDepartment: "leather" },
  { id: "fight", name: "KALËTHON Fight", line: "Boxing and MMA apparel, equipment and protective concepts.", departments: ["fight"], mode: "enquiry", visualDepartment: "fight" },
  { id: "teams", name: "KALËTHON Teams & Pro", line: "Club identity, personalised kits and professional clothing.", departments: ["team-pro"], mode: "design", visualDepartment: "team-pro" },
  { id: "equipment", name: "KALËTHON Sports Goods", line: "Equipment concepts for cricket, football, racket sports and training.", departments: ["equipment"], mode: "enquiry", visualDepartment: "equipment" },
] as const;
export type Division = (typeof divisions)[number];
export function divisionForDepartment(slug: string): Division | undefined {
  return divisions.find(division => (division.departments as readonly string[]).includes(slug));
}
export const separateServices = [
  { name: "KALËTHON PLAY", description: "Separate player and organiser booking product." },
  { name: "KALËTHON VENUE", description: "Separate venue management and booking product." },
] as const;

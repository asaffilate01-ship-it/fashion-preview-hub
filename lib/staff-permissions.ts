export const adminSections = ["overview", "products", "orders", "inventory", "questions", "proofs", "production", "pricing", "handovers"] as const;
export type AdminSection = typeof adminSections[number];

const assignments: Record<string, readonly AdminSection[]> = {
  ADMIN_EMAILS: adminSections,
  MERCHANDISING_EMAILS: ["products", "inventory"],
  FULFILMENT_EMAILS: ["orders"],
  CUSTOMER_SERVICE_EMAILS: ["questions"],
  PRODUCTION_EMAILS: ["production"],
  TRADE_EMAILS: ["questions", "proofs", "pricing", "handovers"],
};

export function staffSections(email: string, configuration: Record<string, string | undefined>): AdminSection[] {
  const address = email.trim().toLowerCase();
  const sections = new Set<AdminSection>();
  if (!address) return [];
  for (const [key, assigned] of Object.entries(assignments)) {
    const members = configuration[key]?.split(",").map((entry) => entry.trim().toLowerCase());
    if (members?.includes(address)) assigned.forEach((section) => sections.add(section));
  }
  return adminSections.filter((section) => sections.has(section));
}

// Mobile navigation is a view of existing permissions, not a new permission grant.
export function mobileAdminSections(sections:readonly AdminSection[]){
 const priority:readonly AdminSection[]=["overview","orders","inventory","products","questions","production","proofs","pricing","handovers"];
 const allowed=priority.filter(s=>sections.includes(s));
 return allowed.length<=5?{primary:allowed,more:[] as AdminSection[]}:{primary:allowed.slice(0,4),more:allowed.slice(4)};
}

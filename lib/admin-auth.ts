import { headers } from "next/headers";
import { chatGPTSignInPath } from "@/app/chatgpt-auth";
import { redirect } from "next/navigation";
import { staffSections, type AdminSection } from "./staff-permissions";

export type AdminIdentity = { email: string; displayName: string; sections: AdminSection[] };

async function gatewayEmail() {
  const provider = process.env.ADMIN_IDENTITY_PROVIDER || "sites";
  if (provider !== "cloudflare-access" && provider !== "sites") return null;
  const requestHeaders = await headers();
  return requestHeaders.get(provider === "cloudflare-access" ? "cf-access-authenticated-user-email" : "oai-authenticated-user-email");
}

export async function getAdminIdentity(required?: AdminSection): Promise<AdminIdentity | null> {
  const email = await gatewayEmail();
  if (!email) return null;
  const sections = staffSections(email, process.env);
  if (!sections.length || (required && !sections.includes(required))) return null;
  return { email, displayName: email.split("@")[0], sections };
}

export async function requireAdminPage(returnTo = "/admin", required?: AdminSection) {
  const identity = await getAdminIdentity();
  if (!identity) {
    if (await gatewayEmail()) redirect("/");
    redirect(chatGPTSignInPath(returnTo));
  }
  if (required && !identity.sections.includes(required)) redirect("/admin");
  return identity;
}

export function adminSignInPath() {
  return chatGPTSignInPath("/admin");
}

import { getAdminIdentity } from "@/lib/admin-auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { availableConciergeProviders, conciergePilotConfigured, interpretConciergeBrief } from "@/lib/concierge-provider";
import { conciergeProviders } from "@/lib/concierge-providers";
import { z } from "zod";
import { admitAiRequest } from "@/lib/ai-admission";

export const dynamic = "force-dynamic";
const bodySchema = z.object({ prompt: z.string().trim().min(1).max(600), consent: z.literal(true), provider: z.enum(conciergeProviders).default("openai") }).strict();
const reply = (body: object, status = 200, extra: Record<string,string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...extra } });

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply({ message: "Same-origin requests required." }, 403);
  const staff = await getAdminIdentity("overview");
  if (!staff) return reply({ message: "Staff access required." }, 401);
  if (!availableConciergeProviders().length) return reply({ message: "AI pilot is not configured. Use local interpretation instead." }, 503);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply({ message: "JSON required." }, 415);
  if (Number(request.headers.get("content-length") || 0) > 4096) return reply({ message: "Brief is too long." }, 413);
  let body: unknown;
  try {
    const reader = request.body?.getReader();
    if (!reader) return reply({ message: "Brief required." }, 400);
    const decoder = new TextDecoder();
    let text = "", size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); return reply({ message: "Brief is too long." }, 413); }
      text += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(text + decoder.decode());
  } catch { return reply({ message: "Invalid request." }, 400); }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) return reply({ message: "A short shopping brief and explicit consent are required." }, 400);
  if (!conciergePilotConfigured(parsed.data.provider)) return reply({ message: "Selected AI provider is not configured. Use local interpretation." }, 503);
  const limit = checkRateLimit("concierge-staff:" + staff.email.toLowerCase(), 5, 60);
  const globalLimit = checkRateLimit("concierge-pilot-isolate", 20, 60);
  if (!limit.allowed || !globalLimit.allowed) return reply({ message: "AI pilot limit reached. Use local interpretation." }, 429, { "Retry-After": String(Math.max(limit.retryAfterSeconds, globalLimit.retryAfterSeconds)) });
  const admission = await admitAiRequest("concierge");
  if(admission !== "admitted") return reply({message:admission === "limited"?"Daily AI limit reached. Use local interpretation.":"AI usage controls are not ready. Use local interpretation."},admission === "limited"?429:503);
  const brief = await interpretConciergeBrief(parsed.data.provider, parsed.data.prompt);
  if (!brief) return reply({ message: "AI could not interpret the brief. Use local interpretation or choose preferences." }, 502);
  return reply({ brief, provider: parsed.data.provider });
}

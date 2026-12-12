import { NextResponse } from "next/server";
import { rateLimitResponse } from "@/lib/rate-limit";

import { verifyPreviewAccess } from "@/lib/try-on-access";

const PREDICTION_ID = /^[a-z0-9-]{20,100}$/i;

export async function GET(request: Request) {
  const limited = rateLimitResponse(request, "try-on-status", 120, 60, "Too many status checks. Please wait a moment.");
  if (limited) return limited;

  const apiKey = process.env.FASHN_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { code: "not_configured", message: "Virtual try-on is awaiting its secure API connection." },
      { status: 503 },
    );
  }

  const id = new URL(request.url).searchParams.get("id") || "";
  if (!PREDICTION_ID.test(id)) {
    return NextResponse.json({ message: "The preview reference was not valid." }, { status: 400 });
  }

  if (!await verifyPreviewAccess(id, apiKey, request.headers.get("authorization"))) {
    return NextResponse.json({ message: "This preview link is invalid or has expired." }, { status: 403, headers: { "Cache-Control": "private, no-store" } });
  }

  try {
    const response = await fetch(`https://api.fashn.ai/v1/status/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json({ message: "The virtual studio could not refresh this preview." }, { status: response.status });
    }

    const output = Array.isArray(data.output)
      ? data.output.filter((item: unknown) => typeof item === "string" && (/^data:image\/jpeg;base64,/i.test(item) || /^https:\/\//i.test(item))).slice(0, 1)
      : [];
    const errorMessage = data.error ? "The studio could not finish this preview. Please try again." : undefined;

    return NextResponse.json({
      id,
      status: typeof data.status === "string" ? data.status : "processing",
      output,
      message: errorMessage,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ message: "The virtual studio could not be reached." }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { rateLimitResponse } from "@/lib/rate-limit";

import { admitAiRequest } from "@/lib/ai-admission";
import { BodyTooLargeError, readBoundedJson } from "@/lib/bounded-json";
import { issuePreviewAccess } from "@/lib/try-on-access";
import { tryOnProducts } from "@/lib/try-on-catalogue";

const PRODUCT_IDS = new Set([...tryOnProducts.map((piece) => piece.id), "court-polo", "custom-polo", "form-tee", "performance-tank", "poise-hoodie", "club-zip-hoodie", "track-jacket", "motion-jogger", "club-tracksuit", "court-short", "court-skirt"]);
const DATA_URI = /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=\r\n]+$/i;
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function safeMessage(status: number) {
  if (status === 401) return "The virtual studio is not authorised yet.";
  if (status === 429) return "The virtual studio is busy or has reached its usage limit. Please try again shortly.";
  return "The virtual studio could not start. Please try again.";
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin) return NextResponse.json({message:"Invalid origin."},{status:403,headers:{"Cache-Control":"private, no-store"}});
  const limited = rateLimitResponse(request, "try-on", 6, 60, "The virtual studio is busy with your recent requests. Please wait a moment and try again.");
  if (limited) return limited;

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return NextResponse.json({ message: "The selected image is too large." }, { status: 413 });
  }

  const apiKey = process.env.FASHN_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { code: "not_configured", message: "Virtual try-on is awaiting its secure API connection." },
      { status: 503 },
    );
  }

  try {
    const input = await readBoundedJson(request, MAX_BODY_BYTES);
    if (!input || typeof input !== "object" || Array.isArray(input)) return NextResponse.json({message:"The try-on request was not valid."},{status:400});
    const body = input as Record<string, unknown>;
    if (body.consent !== true) return NextResponse.json({message:"Consent is required before sending a portrait to the virtual studio."},{status:400,headers:{"Cache-Control":"private, no-store"}});
    const { productId, modelImage, colourKey } = body;
    if (typeof productId !== "string") return NextResponse.json({message:"The try-on request was not valid."},{status:400});
    const piece = tryOnProducts.find((product) => product.id === productId);
    const colour = piece?.colourways.find((option) => option.key === colourKey);
    const imagePath = colour && (colour.image ?? piece?.image);
    const productImage = imagePath ? new URL(imagePath, "https://kalethon.com").href : body?.productImage;

    if (
      !PRODUCT_IDS.has(productId) ||
      (colourKey !== undefined && !imagePath) ||
      typeof modelImage !== "string" ||
      typeof productImage !== "string" ||
      modelImage.length > 6_500_000 ||
      productImage.length > 1_500_000 ||
      !DATA_URI.test(modelImage) ||
      (!imagePath && !DATA_URI.test(productImage))
    ) {
      return NextResponse.json({ message: "The try-on request was not valid." }, { status: 400 });
    }

    const admission = await admitAiRequest("try-on");
    if (admission !== "admitted") return NextResponse.json({code:admission === "limited"?"daily_limit":"not_configured",message:admission === "limited"?"The daily virtual studio limit has been reached.":"The virtual studio is not currently accepting new previews."},{status:admission === "limited"?429:503,headers:{"Cache-Control":"private, no-store"}});
    const response = await fetch("https://api.fashn.ai/v1/run", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model_name: "tryon-max",
        inputs: {
          product_image: productImage,
          model_image: modelImage,
          resolution: "1k",
          generation_mode: "fast",
          num_images: 1,
          output_format: "jpeg",
          return_base64: true,
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json({ message: safeMessage(response.status) }, { status: response.status });
    }

    if (typeof data.id !== "string" || !data.id) {
      return NextResponse.json({ message: safeMessage(502) }, { status: 502 });
    }
    return NextResponse.json({ id: data.id, access: await issuePreviewAccess(data.id, apiKey) }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof BodyTooLargeError) return NextResponse.json({message:"The selected image is too large."},{status:413,headers:{"Cache-Control":"private, no-store"}});
    return NextResponse.json({ message: "The virtual studio could not read this request." }, { status: 400, headers: {"Cache-Control":"private, no-store"} });
  }
}

import { NextResponse } from "next/server";
import {headers} from "next/headers";
import {BodyTooLargeError,readBoundedJson} from "@/lib/bounded-json";
import {customerEmail} from "@/lib/customer-account-policy";
import {assertProAccountRequest,proAccountEnabled} from "@/lib/pro-account-policy";
import {submitTrackedQuote} from "@/db/pro-account";
import { createCommerceQuestion } from "@/db/commerce";
import { rateLimitResponse } from "@/lib/rate-limit";
import { formatProQuoteForInbox, parseProQuoteRequest, QuoteValidationError } from "@/lib/pro-quote";

export const dynamic = "force-dynamic";

const noStore = { "Cache-Control": "private, no-store" };
const MAX_BODY_BYTES = 12_000;

export async function POST(request: Request) {
  const limited = rateLimitResponse(
    request, "pro-quote", 3, 600,
    "Too many quotation requests. Please wait a few minutes before trying again.",
  );
  if (limited) return limited;
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ message: "JSON is required." }, { status: 415, headers: noStore });
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return NextResponse.json({ message: "Your enquiry is too large." }, { status: 413, headers: noStore });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await readBoundedJson(request,MAX_BODY_BYTES);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new QuoteValidationError("Invalid request");
    body = parsed as Record<string, unknown>;
  } catch(error) {
    return NextResponse.json({message:error instanceof BodyTooLargeError?"Your enquiry is too large.":"Please submit a valid quotation request."},{status:error instanceof BodyTooLargeError?413:400,headers:noStore});
  }

  // A honeypot helps filter basic automated submissions without creating a record.
  if (body.website) return NextResponse.json({ ok: true }, { headers: noStore });

  try {
    const quote = parseProQuoteRequest(body);
    const inboxMessage = formatProQuoteForInbox(quote);
    if(body.trackingRequested===true){
      if(!proAccountEnabled(process.env))return NextResponse.json({message:"Account tracking is unavailable. You may send an untracked enquiry instead."},{status:503,headers:noStore});
      let origin=new URL(request.url).origin;
      try{if(process.env.SITE_URL?.trim())origin=new URL(process.env.SITE_URL.trim()).origin;}catch{return NextResponse.json({message:"Account tracking unavailable."},{status:503,headers:noStore});}
      if(request.headers.get("origin")!==origin)return NextResponse.json({message:"Same-origin request required."},{status:403,headers:noStore});
      const email=customerEmail((await headers()).get("oai-authenticated-user-email"));
      if(!email)return NextResponse.json({message:"Sign in before tracking a professional enquiry."},{status:401,headers:noStore});
      let identity;try{identity=assertProAccountRequest(email,body.requestId,quote);}catch{return NextResponse.json({message:"Use your verified account email to track this enquiry."},{status:403,headers:noStore});}
      const {env}=await import("cloudflare:workers");if(!env.DB)throw Error("DB unavailable");
      const result=await submitTrackedQuote(env.DB,identity.email,identity.requestId,quote,inboxMessage,new Date().toISOString());
      if(result.kind==="limited")return NextResponse.json({message:"Please wait before sending another enquiry."},{status:429,headers:noStore});
      if(result.kind==="conflict")return NextResponse.json({message:"This request reference already has different details. Review your account before submitting another enquiry."},{status:409,headers:noStore});
      return NextResponse.json({ok:true,tracked:true,reference:result.reference},{headers:noStore});
    }
    await createCommerceQuestion(inboxMessage);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (error) {
    if (error instanceof QuoteValidationError) {
      return NextResponse.json({ message: error.message }, { status: 400, headers: noStore });
    }
    // Database connectivity or storage errors must not create false success notices.
    return NextResponse.json({
      message: "The quotation service is temporarily unavailable. Please contact hello@kalethon.com.",
    }, { status: 503, headers: noStore });
  }
}

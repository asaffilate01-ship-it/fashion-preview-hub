import { NextResponse } from "next/server";
import { createCommerceQuestion } from "@/db/commerce";
import { rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limited = rateLimitResponse(request, "questions", 5, 300, "Too many enquiries sent from this connection. Please wait a few minutes and try again.");
  if (limited) return limited;

  if (!request.headers.get("content-type")?.includes("application/json")) return NextResponse.json({ message: "JSON is required." }, { status: 415 });
  try {
    const raw=await request.text();
    if(raw.length>12000)return NextResponse.json({message:"Enquiry too large."},{status:413});
    const body=JSON.parse(raw) as Record<string,unknown>;
    if(!body||typeof body!=="object"||Array.isArray(body))return NextResponse.json({message:"Invalid enquiry."},{status:400});
    if (body.website) return NextResponse.json({ ok: true });
    if (/^\s*\[(?:ACCOUNT RETURN|PRO QUOTE)\]/i.test(String(body.subject??""))) return NextResponse.json({message:"Use your account or select a customer service subject."},{status:400});
    await createCommerceQuestion({
      customerName: String(body.customerName ?? ""),
      customerEmail: String(body.customerEmail ?? ""),
      orderNumber: String(body.orderNumber ?? ""),
      subject: String(body.subject ?? ""),
      message: String(body.message ?? ""),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message=error instanceof Error?error.message:"";
    if(message==="Please complete every required field.")return NextResponse.json({message},{status:400});
    if(message==="Please wait before sending another question.")return NextResponse.json({message},{status:429});
    if(error instanceof SyntaxError)return NextResponse.json({message:"Invalid enquiry."},{status:400});
    return NextResponse.json({message:"The enquiry service is temporarily unavailable. Contact hello@kalethon.com."},{status:503});
  }
}

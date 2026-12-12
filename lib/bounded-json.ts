export class BodyTooLargeError extends Error {}
export async function readBoundedText(request: Request, limit: number): Promise<string> {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > limit)) throw new BodyTooLargeError();
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("Missing body");
  const decoder = new TextDecoder("utf-8", {fatal:true,ignoreBOM:true});
  let total=0, text="";
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if(done) break;
      total+=value.byteLength;
      if(total>limit){await reader.cancel().catch(()=>{});throw new BodyTooLargeError();}
      text+=decoder.decode(value,{stream:true});
    }
    text+=decoder.decode();
    return text;
  } finally {reader.releaseLock();}
}

export async function readBoundedJson(request: Request, limit: number): Promise<unknown> {
 return JSON.parse(await readBoundedText(request,limit));
}

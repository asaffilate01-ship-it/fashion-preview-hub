const encoder = new TextEncoder();

async function signingKey(secret: string) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function payload(id: string, expires: string) {
  return encoder.encode(`kalethon:try-on-status:${id}:${expires}`);
}

export async function issuePreviewAccess(id: string, secret: string) {
  const expires = String(Math.floor(Date.now() / 1000) + 600);
  const bytes = await crypto.subtle.sign("HMAC", await signingKey(secret), payload(id, expires));
  return expires + "." + Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyPreviewAccess(id: string, secret: string, header: string | null) {
  const parts = /^Bearer (\d{10})\.([a-f0-9]{64})$/.exec(header ?? "");
  if (!parts || Number(parts[1]) <= Date.now() / 1000) return false;
  const signature = Uint8Array.from(parts[2].match(/../g)!, (pair) => parseInt(pair, 16));
  return crypto.subtle.verify("HMAC", await signingKey(secret), signature, payload(id, parts[1]));
}

import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { pushConfigured, sendPush, type PushPayload, type PushSub } from "@/lib/push";

// Az adatbázis negyedóránkénti ellenőrzése ide küldi a kiküldendő értesítéseket,
// a titkos kulccsal (PUSH_SECRET). Mást nem csinál: nem olvas adatbázist.
function authorized(req: NextRequest) {
  const secret = process.env.PUSH_SECRET;
  const got = req.headers.get("x-push-secret");
  if (!secret || !got) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!pushConfigured()) return NextResponse.json({ error: "not configured" }, { status: 503 });
  let body: { subscription?: PushSub; payload?: PushPayload };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }
  const { subscription, payload } = body;
  if (!subscription?.endpoint?.startsWith("https://") || !subscription.keys?.p256dh || !subscription.keys?.auth || !payload?.title)
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  const result = await sendPush(subscription, {
    title: String(payload.title).slice(0, 120),
    body: String(payload.body ?? "").slice(0, 300),
    url: typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/",
    tag: typeof payload.tag === "string" ? payload.tag.slice(0, 100) : undefined,
  });
  return NextResponse.json({ result }, { status: result === "error" ? 502 : 200 });
}

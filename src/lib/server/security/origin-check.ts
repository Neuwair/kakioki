import { NextResponse } from "next/server";

export function checkOrigin(request: Request): NextResponse | null {
  const method = request.method;
  if (method === "GET" || method === "HEAD") {
    return null;
  }
  const origin = request.headers.get("origin");
  if (!origin) {
    return null;
  }
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host");
  if (!host) {
    return null;
  }
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    return NextResponse.json(
      { error: "Invalid Origin header" },
      { status: 400 }
    );
  }
  if (originHost !== host) {
    return NextResponse.json({ error: "Invalid Origin" }, { status: 403 });
  }
  return null;
}

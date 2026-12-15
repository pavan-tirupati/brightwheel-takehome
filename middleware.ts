import { NextResponse, type NextRequest } from "next/server";

// Each browser gets its own demo session, so testers never see each other's questions.
// Parent and operator views in the same browser share it (same cookie), so the demo still connects.
export function middleware(req: NextRequest) {
  const res = NextResponse.next();
  if (!req.cookies.get("fd_sid")) {
    const sid = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
    res.cookies.set("fd_sid", sid, { path: "/", maxAge: 60 * 60 * 24 * 30, sameSite: "lax", httpOnly: true, secure: req.nextUrl.protocol === "https:" });
  }
  return res;
}

export const config = { matcher: ["/((?!_next/|favicon).*)"] };

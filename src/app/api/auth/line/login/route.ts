import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { getAuthorizationUrl } from "@/lib/line";

import { bookingChoice, BOOKING_COOKIE } from "@/lib/bookingChoice";

export const runtime = "nodejs";

// Kick off LINE Login: make a random `state`, stash it in a short-lived
// cookie (CSRF protection), then redirect the user to LINE.
export async function GET(req: NextRequest) {
  const state = crypto.randomBytes(16).toString("hex");
  const res = NextResponse.redirect(getAuthorizationUrl(state));
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 600, // 10 minutes
  };
  res.cookies.set("line_oauth_state", state, options);
  const params = req.nextUrl.searchParams;
  const choice = bookingChoice(params.get("concertId"), params.get("planId"));
  if (choice) res.cookies.set(BOOKING_COOKIE, choice.query, options);
  else res.cookies.delete(BOOKING_COOKIE);
  return res;
}

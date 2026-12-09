import { NextRequest, NextResponse } from "next/server";
import {
  authenticate,
  createSessionToken,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/server/auth";

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("email" in body) ||
    !("password" in body) ||
    typeof body.email !== "string" ||
    typeof body.password !== "string" ||
    body.email.length > 320 ||
    body.password.length > 200
  ) {
    return NextResponse.json({ error: "Enter an email and password." }, { status: 400 });
  }

  const user = await authenticate(body.email, body.password);
  if (!user) {
    return NextResponse.json({ error: "The email or password is incorrect." }, { status: 401 });
  }

  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE_NAME, await createSessionToken(user.id), sessionCookieOptions);
  return response;
}

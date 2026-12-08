import { NextRequest, NextResponse } from "next/server";
import {
  authenticate,
  createSessionToken,
  getAuthConfigurationError,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
} from "@/server/auth";

export async function POST(request: NextRequest) {
  const configurationError = getAuthConfigurationError();
  if (configurationError) {
    return NextResponse.json({ error: configurationError }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("username" in body) ||
    !("password" in body) ||
    typeof body.username !== "string" ||
    typeof body.password !== "string" ||
    body.username.length > 100 ||
    body.password.length > 200
  ) {
    return NextResponse.json({ error: "Enter a username and password." }, { status: 400 });
  }

  const user = authenticate(body.username, body.password);
  if (!user) {
    return NextResponse.json({ error: "The username or password is incorrect." }, { status: 401 });
  }

  const response = NextResponse.json({ user });
  response.cookies.set(SESSION_COOKIE_NAME, createSessionToken(user), sessionCookieOptions);
  return response;
}

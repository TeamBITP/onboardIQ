import { NextRequest, NextResponse } from "next/server";
import { createSessionToken, createUser, SESSION_COOKIE_NAME, sessionCookieOptions } from "@/server/auth";
import { prisma } from "@/server/db";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    !("name" in body) ||
    !("password" in body) ||
    typeof body.email !== "string" ||
    typeof body.name !== "string" ||
    typeof body.password !== "string"
  ) {
    return NextResponse.json({ error: "Enter your name, email, and password." }, { status: 400 });
  }

  const email = body.email.trim().toLowerCase();
  const name = body.name.trim();

  if (!emailPattern.test(email) || email.length > 320) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (name.length < 2 || name.length > 100) {
    return NextResponse.json({ error: "Name must be between 2 and 100 characters." }, { status: 400 });
  }
  if (body.password.length < 12 || body.password.length > 200) {
    return NextResponse.json({ error: "Password must be between 12 and 200 characters." }, { status: 400 });
  }
  if (await prisma.user.findUnique({ where: { email } })) {
    return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  const user = await createUser({ email, name, password: body.password, role: "user" });
  if (!user) {
    return NextResponse.json({ error: "Could not create this account." }, { status: 500 });
  }

  const response = NextResponse.json({ user }, { status: 201 });
  response.cookies.set(SESSION_COOKIE_NAME, await createSessionToken(user.id), sessionCookieOptions);
  return response;
}

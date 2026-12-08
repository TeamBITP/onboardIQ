import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE_NAME = "onboardiq_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;

export type SessionUser = {
  username: "utkarsh" | "manager";
  name: string;
  initials: string;
  role: "user" | "manager";
};

const users: Record<SessionUser["username"], SessionUser> = {
  utkarsh: { username: "utkarsh", name: "Utkarsh Kumar", initials: "UK", role: "user" },
  manager: { username: "manager", name: "Manager", initials: "MG", role: "manager" },
};

function findUser(username: string) {
  if (username === "utkarsh") return users.utkarsh;
  if (username === "manager") return users.manager;
  return null;
}

export function getAuthConfigurationError() {
  const secret = process.env.ONBOARDIQ_AUTH_SECRET;
  const userPassword = process.env.ONBOARDIQ_USER_PASSWORD;
  const managerPassword = process.env.ONBOARDIQ_MANAGER_PASSWORD;

  if (
    !secret ||
    Buffer.byteLength(secret) < 32 ||
    !userPassword ||
    userPassword.length < 12 ||
    !managerPassword ||
    managerPassword.length < 12
  ) {
    return "Sign-in is not configured. Set ONBOARDIQ_AUTH_SECRET (at least 32 characters) and unique passwords of at least 12 characters in .env, then restart the app.";
  }
  return null;
}

function fixedTimeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export function authenticate(username: string, password: string) {
  const normalizedUsername = username.trim().toLowerCase();
  const user = findUser(normalizedUsername);
  const expectedPassword = normalizedUsername === "manager"
    ? process.env.ONBOARDIQ_MANAGER_PASSWORD
    : process.env.ONBOARDIQ_USER_PASSWORD;
  const matches = fixedTimeEqual(password, expectedPassword ?? "");

  return user && expectedPassword && matches ? user : null;
}

export function createSessionToken(user: SessionUser) {
  const payload = Buffer.from(JSON.stringify({
    username: user.username,
    expiresAt: Math.floor(Date.now() / 1000) + SESSION_DURATION_SECONDS,
  })).toString("base64url");
  const signature = createHmac("sha256", process.env.ONBOARDIQ_AUTH_SECRET!)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function getSession(request: NextRequest): SessionUser | null {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const secret = process.env.ONBOARDIQ_AUTH_SECRET;
  if (!token || !secret) return null;

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;

  const expectedSignature = createHmac("sha256", secret).update(payload).digest();
  const actualSignature = Buffer.from(signature, "base64url");
  if (actualSignature.length !== expectedSignature.length || !timingSafeEqual(actualSignature, expectedSignature)) {
    return null;
  }

  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof claims !== "object" ||
      claims === null ||
      !("username" in claims) ||
      !("expiresAt" in claims) ||
      typeof claims.username !== "string" ||
      typeof claims.expiresAt !== "number" ||
      claims.expiresAt <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return findUser(claims.username);
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DURATION_SECONDS,
};

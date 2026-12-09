import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "onboardiq_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 8;
const scrypt = promisify(scryptCallback);

export type SessionUser = {
  id: string;
  username: string;
  email: string;
  name: string;
  initials: string;
  role: "user" | "manager";
};

function fixedTimeEqual(left: string, right: string) {
  const leftHash = createHash("sha256").update(left).digest();
  const rightHash = createHash("sha256").update(right).digest();
  return timingSafeEqual(leftHash, rightHash);
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(password: string, storedHash: string) {
  const [algorithm, salt, expectedHex] = storedHash.split(":");
  if (algorithm !== "scrypt" || !salt || !expectedHex) return false;
  const derivedKey = await scrypt(password, salt, 64) as Buffer;
  return fixedTimeEqual(derivedKey.toString("hex"), expectedHex);
}

function toSessionUser(user: { id: string; username: string; email: string | null; name: string; role: string }): SessionUser | null {
  if (user.role !== "user" && user.role !== "manager") return null;
  if (!user.email) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    name: user.name,
    initials: user.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase(),
    role: user.role,
  };
}

export async function authenticate(email: string, password: string) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) return null;
  return toSessionUser(user);
}

export async function createUser(input: { email: string; name: string; password: string; role: "user" }) {
  const email = input.email.trim().toLowerCase();
  const baseUsername = email.split("@")[0].replace(/[^a-z0-9_]+/g, "").slice(0, 40) || "user";
  let username = baseUsername;
  let suffix = 1;
  while (await prisma.user.findUnique({ where: { username } })) {
    username = `${baseUsername}${suffix}`;
    suffix += 1;
  }
  const user = await prisma.user.create({
    data: { username, email, name: input.name.trim(), role: input.role, passwordHash: await hashPassword(input.password) },
  });
  return toSessionUser(user);
}

export async function createSessionToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await prisma.authSession.create({
    data: {
      tokenHash: createHash("sha256").update(token).digest("hex"),
      userId,
      expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
    },
  });
  return token;
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function getSession(request: NextRequest): Promise<SessionUser | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const session = await prisma.authSession.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
  return toSessionUser(session.user);
}

export async function revokeSession(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return;
  await prisma.authSession.updateMany({
    where: { tokenHash: hashSessionToken(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export const sessionCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_DURATION_SECONDS,
};

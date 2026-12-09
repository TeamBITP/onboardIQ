import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/server/auth";

const prisma = new PrismaClient();

async function main() {
  const userPassword = process.env.ONBOARDIQ_USER_PASSWORD;
  const managerPassword = process.env.ONBOARDIQ_MANAGER_PASSWORD;
  const userEmail = process.env.ONBOARDIQ_USER_EMAIL?.trim().toLowerCase();
  const managerEmail = process.env.ONBOARDIQ_MANAGER_EMAIL?.trim().toLowerCase();
  if (!userPassword || userPassword.length < 12 || !managerPassword || managerPassword.length < 12 || !userEmail || !managerEmail) {
    throw new Error("Set both account passwords and email addresses in .env before seeding users.");
  }

  await prisma.user.upsert({
    where: { username: "utkarsh" },
    update: { email: userEmail, passwordHash: await hashPassword(userPassword), name: "Utkarsh Kumar", role: "user", isActive: true },
    create: { username: "utkarsh", email: userEmail, name: "Utkarsh Kumar", role: "user", passwordHash: await hashPassword(userPassword) },
  });
  await prisma.user.upsert({
    where: { username: "manager" },
    update: { email: managerEmail, passwordHash: await hashPassword(managerPassword), name: "Manager", role: "manager", isActive: true },
    create: { username: "manager", email: managerEmail, name: "Manager", role: "manager", passwordHash: await hashPassword(managerPassword) },
  });
  console.log("Employee and manager users are stored in the database.");
}

main().catch((error: unknown) => {
  console.error("Could not seed users:", error);
  process.exitCode = 1;
}).finally(async () => {
  await prisma.$disconnect();
});

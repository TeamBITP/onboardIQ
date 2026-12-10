import { NextRequest, NextResponse } from "next/server";
import {
  NOTICE_DESCRIPTION_LIMIT,
  NOTICE_PRIORITIES,
  NOTICE_TITLE_LIMIT,
  type Notice,
} from "@/features/dashboard/notices";
import { getSession } from "@/server/auth";
import { prisma } from "@/server/db";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Sign in to view notices." }, { status: 401 });
  }
  try {
    const notices = await prisma.$queryRaw<Notice[]>`
      SELECT "id", "title", "description", "priority", "section"
      FROM "Notice"
      ORDER BY "id"
    `;
    return NextResponse.json(notices);
  } catch (error) {
    console.error("Could not load notices:", error);
    return NextResponse.json({ error: "Could not load notices." }, { status: 500 });
  }
}

async function saveNotice(request: NextRequest, editing: boolean) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Sign in to manage notices." }, { status: 401 });
  }
  if (session.role !== "manager") {
    return NextResponse.json({ error: "Only managers can manage notices." }, { status: 403 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (
    !body || typeof body !== "object" ||
    !("title" in body) || typeof body.title !== "string" ||
    !("description" in body) || typeof body.description !== "string" ||
    !("priority" in body)
  ) {
    return NextResponse.json({ error: "Enter a heading, description, and priority." }, { status: 400 });
  }

  const title = body.title.trim();
  const description = body.description.trim();
  const priority = NOTICE_PRIORITIES.find((value) => body.priority === value);
  if (!title || title.length > NOTICE_TITLE_LIMIT || !description || description.length > NOTICE_DESCRIPTION_LIMIT || !priority) {
    return NextResponse.json({ error: "Enter a valid heading, description, and priority." }, { status: 400 });
  }

  const id = "id" in body ? body.id : undefined;
  try {
    if (!editing) {
      const [notice] = await prisma.$queryRaw<Notice[]>`
        INSERT INTO "Notice" ("title", "description", "priority")
        VALUES (${title}, ${description}, ${priority})
        RETURNING "id", "title", "description", "priority", "section"
      `;
      return NextResponse.json(notice, { status: 201 });
    }
    if (typeof id !== "number" || !Number.isInteger(id) || id < 1 || id > 2147483647) {
      return NextResponse.json({ error: "Select a valid notice." }, { status: 400 });
    }
    const [notice] = await prisma.$queryRaw<Notice[]>`
      UPDATE "Notice"
      SET "title" = ${title}, "description" = ${description}, "priority" = ${priority}
      WHERE "id" = ${id}
      RETURNING "id", "title", "description", "priority", "section"
    `;
    if (!notice) {
      return NextResponse.json({ error: "This notice could not be found." }, { status: 404 });
    }
    return NextResponse.json(notice);
  } catch (error) {
    console.error("Could not save notice:", error);
    return NextResponse.json({ error: "Could not save the notice." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  return saveNotice(request, false);
}

export async function PATCH(request: NextRequest) {
  return saveNotice(request, true);
}

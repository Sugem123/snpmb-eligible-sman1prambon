import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getStorageMode } from "@/lib/db-service";

export async function GET() {
  const [user, storageMode] = await Promise.all([
    getSessionUser(),
    getStorageMode(),
  ]);

  return NextResponse.json({ user, storageMode }, { status: 200 });
}

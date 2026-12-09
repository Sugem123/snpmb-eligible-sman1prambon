import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  const response = NextResponse.json(
    { message: "Berhasil keluar dari sesi." },
    { status: 200 }
  );
  clearSessionCookie(response);
  return response;
}

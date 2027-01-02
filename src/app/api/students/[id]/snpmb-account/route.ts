import { NextResponse } from "next/server";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  ApiError,
  getDashboardData,
  getStudentSnpmbAccount,
  upsertStudentSnpmbAccount,
} from "@/lib/db-service";

export const dynamic = "force-dynamic";

const snpmbAccountSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Format email akun SNPMB tidak valid.")
    .max(150),
  username: z.string().trim().max(100).optional().default(""),
  password: z.string().max(150).optional().default(""),
  accountStatus: z
    .enum(["BELUM_DAFTAR", "SUDAH_REGISTRASI", "SIMPAN_PERMANEN"])
    .default("SUDAH_REGISTRASI"),
  note: z.string().trim().max(300).optional().default(""),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const account = await getStudentSnpmbAccount(id);
    return NextResponse.json({ account }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memuat data akun SNPMB siswa." },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireRole(["ADMIN", "PANITIA"]);
  if ("error" in auth) return auth.error;

  try {
    const { id } = await context.params;
    const body: unknown = await req.json();
    const parsed = snpmbAccountSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { error: firstIssue?.message ?? "Data akun SNPMB tidak valid." },
        { status: 400 }
      );
    }

    const account = await upsertStudentSnpmbAccount(id, parsed.data);
    const dashboard = await getDashboardData();
    return NextResponse.json({ account, dashboard }, { status: 200 });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal menyimpan data akun SNPMB siswa." },
      { status: 500 }
    );
  }
}

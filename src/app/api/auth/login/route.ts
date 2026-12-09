import { NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie } from "@/lib/auth";
import { ApiError, authenticateUser } from "@/lib/db-service";

const loginSchema = z.object({
  username: z.string().trim().min(1, "Username / NISN wajib diisi."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export async function POST(req: Request) {
  try {
    const body: unknown = await req.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Username dan kata sandi wajib diisi.",
          issues: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const result = await authenticateUser(
      parsed.data.username,
      parsed.data.password
    );

    if (!result) {
      return NextResponse.json(
        { error: "Username/NISN atau kata sandi salah, atau akun tidak aktif." },
        { status: 401 }
      );
    }

    const response = NextResponse.json(
      {
        user: result.user,
        storageMode: result.storageMode,
      },
      { status: 200 }
    );
    setSessionCookie(response, result.user);
    return response;
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json(
      { error: "Gagal memproses permintaan login." },
      { status: 500 }
    );
  }
}

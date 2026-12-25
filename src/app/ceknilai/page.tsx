import type { Metadata } from "next";
import CekNilaiView from "@/components/CekNilaiView";

export const metadata: Metadata = {
  title: "Cek Nilai Rapor Siswa — SNPMB SMAN 1 Prambon",
  description:
    "Halaman khusus pengecekan langsung nilai rapor siswa Semester 1–5 berdasarkan kelas dan nama siswa (hanya lihat).",
};

export default function CekNilaiPage() {
  return <CekNilaiView />;
}

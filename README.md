# Sistem Penentuan Siswa Eligible SNPMB (SNBP) — SMAN 1 Prambon

Aplikasi web full-stack untuk membantu operator sekolah, panitia SNBP, guru BK, dan siswa mengelola nilai rapor Semester 1–5, menentukan **Siswa Eligible SNPMB (SNBP)** secara otomatis sesuai aturan resmi Panitia SNPMB, memproses konfirmasi terima/tolak eligible beserta pengalihan kuota otomatis, serta menyediakan **Portal Acuan Keketatan SNPMB 2026** (146 PTN · 5.142+ Program Studi).

## Fitur Utama
- **Perhitungan Kuota & Pemeringkatan Resmi SNPMB**: Akreditasi A (40%), B (25%), C (5%) + Bonus e-Rapor (+5%), *tie-breaker* prestasi Top 3 (opsional) & tren nilai (`S5 - S1`), serta validasi administrasi NISN & TKA.
- **Konfirmasi Terima / Tolak Eligible + Recalculate Otomatis**: Khusus **Admin & Panitia**. Jika siswa menolak (`DECLINED`), kursi kuota otomatis dialihkan ke siswa cadangan peringkat berikutnya.
- **Portal Dashboard Khusus Siswa**: Melihat status eligible pribadi, nilai rapor S1–S5 (*read-only*), grafik perkembangan nilai, pengajuan pembetulan nilai (disetujui/ditolak oleh Panitia/Admin), serta pilihan **2 Jurusan/Program Studi** (mendukung 149 PTN + input manual PTN).
- **Portal Acuan Keketatan SNPMB 2026**: Pencarian **146 PTN & 5.142 Prodi SNBP** + **145 PTN & 5.135 Prodi SNBT 2026**, lengkap dengan daya tampung 2026, peminat, histori 2023–2026, syarat portofolio, dan estimasi peluang SNBP otomatis.
- **Manajemen Akun & RBAC (`ADMIN`, `PANITIA`, `SISWA`)**: Autentikasi cookie HTTP-only (HMAC-SHA256 + `scrypt`) dan kontrol akses ketat di API maupun UI.
- **Import & Export CSV 3-Format**: Auto-detect format *Long*, *Wide*, dan *Summary*, unduh 3 template CSV, dan export CSV siswa `ELIGIBLE` siap PDSS.

## Akun Evaluasi / Demo
| Peran | Username / NISN | Password |
| :--- | :--- | :--- |
| **Admin Sekolah** | `admin` | `admin123` |
| **Panitia SNBP** | `panitia` | `panitia123` |
| **Siswa Eligible** | `0071234501` | `siswa123` |
| **Siswa Cadangan** | `0071234510` | `siswa123` |

## Tech Stack
- **Next.js 15 (App Router)** + **TypeScript (Strict)**
- **Tailwind CSS** + **Lucide Icons** + **Recharts**
- **PostgreSQL 16** + **Prisma ORM** + **Zod**
- **Vitest** (52 unit tests) + **Docker Compose**

## Menjalankan dengan Docker Compose
```bash
docker compose up -d --build
```
Aplikasi akan berjalan di port `8106` (terhubung ke PostgreSQL 16 di container `snpmb-eligible-db`).

# BanyuBiru Presensi

Aplikasi presensi karyawan BanyuBiru (Ayam Garing Rempah): check-in/check-out
berbasis **geofence**, lembur, rekap HRD + unduhan CSV, penggajian, tunjangan,
cuti/izin, promo halaman login, dan RBAC empat role. Mobile-first, tema terang
dan gelap mengikuti palet logo (kuning–hijau–krem).

Fokus implementasi saat ini: **poin 1 & 2 rencana** (presensi harian/lembur dan
rekap HRD untuk penggajian), ditambah promo login untuk Owner dan pengelolaan
akun/role oleh Admin.

## Stack

- Next.js 15 (App Router, Server Actions) + React 19 + TypeScript
- Tailwind CSS v4
- Supabase Postgres + Supabase Auth, memakai **key baru**
  (`sb_publishable_…` / `sb_secret_…`), bukan anon/service_role legacy
- Semua akses database berjalan di server; tidak ada Supabase client di browser

## Role

| Role | Kemampuan |
| --- | --- |
| KARYAWAN | Presensi masuk/pulang, riwayat, ajukan lembur, ajukan cuti/izin |
| HRD | Semua karyawan + rekap presensi, unduh CSV, setujui lembur/cuti, penggajian, CRUD tunjangan |
| OWNER | Semua HRD + CRUD promo halaman login/beranda |
| ADMIN | Semua di atas + buat akun, ubah role, aktif/nonaktif akun, atur lokasi & geofence |

Developer tidak punya akun di aplikasi. Operasional database dilakukan lewat
Supabase (SQL/migrasi) dan server action dengan service key.

## Setup

### 1. Install

```bash
npm install
cp .env.example .env.local
```

### 2. Supabase

1. Buat project di [supabase.com](https://supabase.com).
2. Buka **Project Settings → API Keys**. Ambil:
   - **Publishable key** → `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - **Secret key** → `SUPABASE_SECRET_KEY`
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`

   Key legacy `anon` / `service_role` sengaja tidak dipakai.
3. Jalankan migrasi:
   - Dengan Supabase CLI: `supabase link --project-ref <ref>` lalu
     `supabase db push`
   - Atau buka SQL Editor, tempel isi
     `supabase/migrations/202612070001_init.sql`, lalu Run.
4. **Wajib:** matikan pendaftaran publik di **Authentication → Providers →
   Email → Allow new users to sign up = OFF**. Pendaftaran hanya lewat Admin.
   Sebagai lapisan kedua, profil hasil sign-up langsung dibuat `is_active =
   false` (hanya akun yang dibuat server action Admin yang otomatis aktif).

### 3. Akun Admin pertama

Buat user di **Authentication → Users → Add user** (email + password, centang
auto-confirm), lalu jalankan di SQL Editor:

```sql
update public.profiles
set role = 'ADMIN', is_active = true
where email = 'admin@perusahaan.id';
```

Masuk ke aplikasi, lalu:

- **Lokasi** → isi titik kantor (tombol “Gunakan lokasi saya”), radius, jam
  kerja, toleransi keterlambatan.
- **Pengguna** → buat akun karyawan/HRD/Owner. Kata sandi otomatis ditampilkan
  sekali; salin dan kirim lewat kanal internal.
- **Tunjangan** → isi komponen gaji (placeholder awal).

### 4. Jalankan

```bash
npm run dev      # http://localhost:3000
npm run build    # produksi
npm run start
```

> Geolocation browser hanya aktif pada HTTPS atau `localhost`.

## Alur presensi

1. Karyawan menekan **Presensi Masuk**. Browser mengirim lat/lng + akurasi GPS
   ke server action.
2. Server memverifikasi sesi dan role, lalu memanggil RPC `fn_clock_in`.
3. RPC memvalidasi (di database):
   - satu presensi per karyawan per hari (unique constraint),
   - akurasi GPS ≤ `max_accuracy_m`,
   - jarak haversine ke kantor ≤ `radius_m`,
   - keterlambatan dihitung dari jam masuk + toleransi (WIB).
4. Baris presensi + audit log disimpan, lalu UI diperbarui.
5. Presensi pulang memakai RPC `fn_clock_out` dengan validasi geofence yang
   sama, menghitung durasi kerja dan pulang cepat.

## Penggajian

Rumus transparan di `src/lib/payroll.ts`:

```
gaji pokok
+ tunjangan (FIXED nominal / PERCENT × gaji pokok)
+ lembur (menit ÷ 60 × gaji pokok ÷ 173)
− telat (menit × Rp1.000)
− izin tidak dibayar (hari × gaji pokok ÷ 22)
= estimasi take home pay
```

Cuti dan sakit tetap dibayar; izin dipotong per hari. Ubah konstanta dan
penjelasan halaman payroll bila kebijakan berubah.

## Rekap & CSV

- **HR → Rekap HRD** menampilkan presensi per tanggal/karyawan beserta lembur
  disetujui.
- Tombol **CSV** mengunduh
  `/api/hr/attendance?from=…&to=…&user=…` dengan kolom tanggal, kode, nama,
  departemen, jam masuk/pulang (WIB), terlambat, pulang cepat, durasi kerja,
  lembur disetujui, jarak masuk, dan catatan. Endpoint memeriksa sesi + role
  staff.

## Pertahanan keamanan

- **Key baru Supabase**, secret key hanya di modul `server-only`; dibundel
  terpisah dari client.
- **RLS aktif di semua tabel**: baca data sendiri; staff membaca lintas
  karyawan; tidak ada policy insert/update langsung untuk presensi.
- **Geofence ditegakkan di database** melalui `SECURITY DEFINER` RPC, sehingga
  klien tidak bisa memalsukan jarak hanya dengan mengubah JavaScript.
- **Server Actions** memvalidasi ulang sesi, role, input (Zod), dan rate limit
  (login, presensi, pengajuan).
- **Cookie sesi httpOnly + SameSite=Lax + Secure** (HTTPS), refresh via
  middleware; halaman terproteksi di-redirect sebelum dirender.
- **CSP nonce + strict-dynamic**, HSTS, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`.
- **Audit log** untuk presensi, perubahan role/status, approval, tunjangan,
  promo, dan lokasi.
- **Proteksi eskalasi**: hanya ADMIN yang bisa mengubah role, Admin tidak bisa
  menurunkan/menonaktifkan akun sendiri, minimal satu Admin aktif, penonaktifan
  akun juga mem-ban user di Supabase Auth.
- **Tanpa halaman sign-up**; pendaftaran publik harus dimatikan di dashboard.
- Password akun baru minimal 12 karakter dengan huruf besar/kecil, angka, dan
  simbol; login memberi pesan generik dan dibatasi percobaan.

## Batasan saat ini

- Satu lokasi kantor aktif (titik utama); dukungan multi-cabang bisa ditambah
  dengan tabel `offices` yang sudah ada.
- Rate limit berbasis memori per instance — lapisan tambahan, bukan pengganti
  rate limit Supabase.
- Gambar promo memakai URL HTTPS (belum ada unggah ke Storage).
- Poin rencana 3–5 (editor promo lanjutan, pop-up bagikan ke WA/IG/Threads)
  belum termasuk; promo saat ini tampil di login & beranda, klik membuka
  pop-up dengan tombol Maps dan Bagikan (Web Share API).
- Koreksi presensi manual oleh HRD belum tersedia.

## Struktur penting

```
src/middleware.ts                 sesi, auth gating, security headers
src/lib/auth.ts                   requireAuth / requireRole
src/lib/payroll.ts                rumus penggajian
src/app/actions/                  server actions (auth, presensi, HR, admin, promo)
src/app/(app)/                    halaman setelah login
src/app/login/                    login + promo
src/app/api/hr/attendance/        ekspor CSV
supabase/migrations/              skema, RLS, RPC geofence, audit
```

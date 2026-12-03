# SIPAD — Sistem Informasi Pengelolaan Tim Proyek Aplikasi Dasar / Lanjut

**SIPAD (Sistem Informasi PAD)** adalah aplikasi web untuk mengelola seluruh rangkaian proses pembentukan, evaluasi, dan pemantauan tim mahasiswa peserta mata kuliah **Proyek Aplikasi Dasar (PAD)** / **Proyek Aplikasi Lanjut (PAL)** pada Program Studi **D4 Rekayasa Perangkat Lunak, Sekolah Vokasi, Universitas Gadjah Mada (UGM)**.

Sistem ini dibangun untuk menggantikan pendataan manual, mempercepat penilaian kecocokan peran (*role matching*), menjaga keadilan komposisi tim lintas angkatan, mendokumentasikan informasi proyek, serta menyediakan kanal pengaduan (*Complaint Box*) dan pengarsipan data peserta di akhir periode.

> Dokumen spesifikasi kebutuhan perangkat lunak tersedia pada [`DOCS/SRS SIPAD.pdf`](DOCS/SRS%20SIPAD.pdf).

---

## Prinsip & Arsitektur Sistem

* **Human-in-the-Loop:** Sistem berperan sebagai alat bantu perhitungan skor dan eksekutor pengacakan tim, sedangkan validasi akhir, perubahan peran (*manual override*), dan penguncian data tetap dikendalikan oleh **Dosen Pengampu**.
* **Deterministic Scoring & Grouping:** Menggunakan *Weighted Scoring Engine* (tanpa AI/ML black-box) dan algoritma **Fisher-Yates Shuffle** sehingga hasil rekomendasi dan pengacakan transparan serta dapat diaudit.
* **Role-Based Access Control (RBAC):** Pembatasan akses API (Laravel Sanctum + middleware `role`) dan routing portal SPA untuk 5 peran pengguna (`admin`, `lecturer`, `student`, `practitioner`, `assistant`).

---

## Penjabaran Fitur

### 1. Autentikasi & Validasi Whitelist KRS
* Login via **Google OAuth** (`laravel/socialite`) dengan validasi email terverifikasi Google.
* Pembatasan domain wajib `@mail.ugm.ac.id` dan pemeriksaan status akun pada tabel `users` (`status = 'active'`). Akun yang tidak terdaftar di whitelist atau berstatus `archived` ditolak aksesnya.
* Mode pengembangan lokal (`APP_ENV=local`) menyediakan panel **Dev Quick Login** dan *sample data seeder* untuk pengujian seluruh peran tanpa perlu kredensial OAuth produksi.

### 2. Master Admin (`admin`)
* Menginisiasi dan memberikan hak akses **Dosen Pengampu** (`lecturer`) secara tunggal maupun massal berdasarkan email dan NIP.
* Mencabut hak akses dosen jika diperlukan serta mengakses seluruh modul administrasi dosen.

### 3. Dosen Pengampu (`lecturer`)
* **Monitoring & Konfigurasi Pendaftaran:**
  * Melihat ringkasan statistik peserta KRS, progres pengisian formulir profiling, jumlah tim khusus, dan status kunci data.
  * Mengatur jadwal pendaftaran, jadwal rilis tim, syarat pendaftaran, tahun ajaran, dan toggle **kewajiban Role Sekunder (`is_role_2_required`)**.
  * Mengelola daftar *skillset* untuk keempat peran (`PM`, `UIUX`, `FE`, `BE`).
* **Manajemen User & Whitelist KRS:**
  * Input manual email stakeholder (`student`, `lecturer`, `practitioner`, `assistant`) maupun import massal peserta KRS melalui file CSV/Excel (`.csv`, `.xlsx`, `.xls`).
  * Mengubah peran pengguna secara *inline* dan memantau status pengisian data (`Not Submitted`, `Form Filled`, `Locked` untuk mahasiswa; `Verified` untuk non-mahasiswa).
* **Tim Khusus / Bypass (GEMASTIK & LIDM Software):**
  * Mendaftarkan kelompok lomba eksternal (`is_bypass = true`) agar tidak ikut diacak dalam *auto-grouping* reguler.
* **Evaluasi, Override & Penguncian Peran:**
  * Meninjau daftar mahasiswa, skor kecocokan, checklist skillset, dan tautan portofolio dengan status `Pending`, `Verified`, `Overriden`, serta ikon gembok saat `is_locked = true`.
  * Melakukan verifikasi profil, memberi catatan evaluasi, mengubah peran final (*Manual Override*), mereset ke rekomendasi awal, mengekspor rekap ke CSV, serta mengunci/membuka kunci evaluasi secara global (`Lock Final Roles`).
* **Auto-Grouping Engine & Manajemen Tim:**
  * Membentuk tim reguler seimbang (1 `PM`, 1 `UIUX`, 1 `FE`, 1 `BE` per tim) setelah peran dikunci menggunakan **Fisher-Yates Shuffle** dalam database transaction.
  * Menetapkan **Asisten Praktikum** (*supervisor*) untuk setiap tim dan mereset pembagian tim apabila belum dikunci.
* **Student Archival Management:**
  * Memfilter mahasiswa aktif berdasarkan tahun ajaran/angkatan dan mengarsipkan akun secara massal (`active` → `archived`) di akhir periode.

### 4. Mahasiswa (`student`)
* **Profil & Pemilihan Peran (Profiling Form):**
  * Mahasiswa reguler memilih Role 1 (wajib) dan Role 2 (wajib atau opsional sesuai pengaturan dosen, anti-duplikat), mencentang skillset yang dikuasai, mengisi NIM (format UGM `YY/XXXXXX/XX/XXXXX`), serta melampirkan tautan portofolio.
  * Mahasiswa tim eksklusif (`is_bypass = true`) hanya memilih 1 peran tanpa opsi Role 2.
* **Weighted Scoring Engine:**
  * Menghitung skor kecocokan untuk Role 1 dan Role 2 secara otomatis saat submit:
    * $\text{Skor Role 1} = \left(\frac{\text{Skill Tercentang}}{\text{Total Skill Role}}\right) \times 70 + 30$
    * $\text{Skor Role 2} = \left(\frac{\text{Skill Tercentang}}{\text{Total Skill Role}}\right) \times 70 + 15$
* **Hasil Role & Informasi Tim:**
  * Melihat peran final yang ditetapkan, daftar anggota tim beserta perannya, dosen/asprak pembimbing, dan detail proyek (nama proyek, *Project Owner*, dan mitra proyek).
* **Kotak Pengaduan (Complaint Box):**
  * Melaporkan kendala atau anggota satu tim dengan deskripsi dan unggahan bukti pendukung (gambar/PDF) yang disimpan secara privat.

### 5. Praktisi Industri (`practitioner`)
* Meninjau profil mahasiswa, checklist skillset, skor, dan portofolio.
* Memberikan verifikasi, catatan evaluasi, serta *manual override* peran mahasiswa (selama belum dikunci oleh Dosen).
* Mengisi/memperbarui detail proyek tim dan meninjau laporan pengaduan.

### 6. Asisten Praktikum (`assistant`)
* Melihat daftar tim bimbingan yang ditugaskan kepadanya beserta anggota dan perannya.
* Mengisi/memperbarui detail proyek untuk tim bimbingannya.
* Meninjau tiket pengaduan dan mengunduh bukti pendukung khusus untuk tim bimbingannya.

---

## Tech Stack

| Lapisan | Teknologi | Versi / Keterangan |
| :--- | :--- | :--- |
| **Backend Framework** | PHP & Laravel | PHP `^8.2`, Laravel `^12.0` |
| **API Auth & OAuth** | Laravel Sanctum & Socialite | `laravel/sanctum ^4.0`, `laravel/socialite ^5.0` (Google OAuth) |
| **Import Data** | Maatwebsite Excel | `maatwebsite/excel ^3.1` (CSV/XLSX/XLS whitelist KRS) |
| **Frontend** | Vanilla JS (ES Modules SPA) + Blade | Modular SPA di `resources/js/student/` dirender melalui `portal.blade.php` |
| **Styling & Bundler** | Tailwind CSS & Vite | `tailwindcss ^4.3.4`, `@tailwindcss/vite ^4.3.4`, `vite ^6.0.11` |
| **HTTP Client** | Axios | `axios ^1.7.4` |
| **Database** | MySQL / SQLite | MySQL (default konfigurasi produksi/lokal), SQLite in-memory (testing) |
| **Testing & Quality** | PHPUnit & Laravel Pint | `phpunit/phpunit ^11.5.3`, `laravel/pint ^1.13` |

---

## Instalasi & Dependensi

### Prasyarat Sistem
* **PHP** `>= 8.2` (ekstensi standar Laravel: `pdo_mysql` / `pdo_sqlite`, `mbstring`, `openssl`, `fileinfo`, `zip`, `xml`)
* **Composer** `>= 2.x`
* **Node.js** `>= 18.x` & **npm**
* **MySQL / MariaDB** (atau gunakan **SQLite** untuk pengembangan cepat)

### Langkah Instalasi

1. **Clone repositori & masuk ke direktori proyek:**
   ```bash
   git clone <repository-url> SIPAD_FE
   cd SIPAD_FE
   ```

2. **Install dependensi PHP & JavaScript:**
   ```bash
   composer install
   npm install
   ```

3. **Salin file environment & buat application key:**
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```

4. **Siapkan database & jalankan migrasi + seeder:**
   Pastikan database sudah dibuat (atau sesuaikan `.env`), lalu jalankan:
   ```bash
   php artisan migrate --seed
   ```
   Seeder bawaan (`DatabaseSeeder`) akan mengisi data master 4 peran (`RoleSeeder`: `PM`, `UIUX`, `FE`, `BE`) beserta daftar skillset awalnya dan pengaturan awal aplikasi (`AppSettingSeeder`).

5. **Build aset frontend:**
   ```bash
   npm run build
   ```

> **Alternatif cepat (1 perintah):** Tersedia script `composer run setup` di `composer.json` yang menjalankan `composer install`, menyalin `.env`, `key:generate`, `migrate --force`, `npm install`, dan `npm run build`.

---

## Usage (Cara Menjalankan Proyek)

### Mode Development
Untuk menjalankan Laravel server, queue listener, log viewer (Pail), dan Vite HMR secara bersamaan:
```bash
composer run dev
```
Atau jalankan secara terpisah di dua terminal:
```bash
# Terminal 1 — Backend API & Web
php artisan serve

# Terminal 2 — Vite Frontend Dev Server
npm run dev
```
Aplikasi dapat diakses melalui `http://localhost:8000` (atau melalui virtual host Laragon seperti `http://sipad_fe.test` sesuai konfigurasi web server lokal Anda).

### Login & Pengujian Cepat di Environment Lokal
Saat `APP_ENV=local` di `.env`:
1. Buka halaman utama (`/login` atau `/`), lalu gunakan panel **Dev Login** untuk langsung mengisi data contoh (`Seed Sample Data`) atau masuk sebagai `Admin`, `Lecturer`, `Student` (Reguler / Bypass), `Practitioner`, atau `Assistant`.
2. Endpoint helper lokal berikut juga tersedia di prefix `/dev`:
   * `POST /dev/seed-sample-data` — Membuat user contoh untuk semua peran, profil, evaluasi, dan setting awal.
   * `GET /dev/users` — Melihat daftar user lokal terdaftar.
   * `POST /dev/generate-token` — Menghasilkan token Sanctum untuk pengujian API.

### Menjalankan Pengujian (Automated Tests)
Suite pengujian menggunakan SQLite in-memory (dikonfigurasi di `phpunit.xml`):
```bash
php artisan test
# atau
composer run test
```
Untuk memformat kode PHP sesuai standar Laravel Pint:
```bash
./vendor/bin/pint
```

---

## Struktur Proyek

```text
SIPAD_FE/
├── app/
│   ├── Enums/
│   │   └── UserRole.php                 # Enum & normalisasi peran (student, lecturer, admin, assistant, practitioner)
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Api/                     # Controller API RESTful (Auth, User, Profiling, Evaluation, Team, Complaint, Archival, Settings, Roles/Skills)
│   │   │   └── *.php                    # Controller web / legacy view handlers
│   │   ├── Middleware/
│   │   │   └── EnsureUserHasRole.php    # Middleware RBAC (`role:...`)
│   │   ├── Requests/                    # Form Request validation (Stakeholder & Lecturer)
│   │   └── Resources/                   # API JSON Resources (UserResource, StudentProfileResource, RoleResource, SkillResource)
│   ├── Imports/
│   │   └── KrsWhitelistImport.php       # Importer CSV/Excel peserta KRS ke tabel users & student_profiles
│   ├── Models/                          # Model Eloquent (User, StudentProfile, StudentRoleEvaluation, Role, Skill, Team, Project, Complaint, AppSetting)
│   ├── Rules/
│   │   └── NimFormat.php                # Validasi format NIM UGM (contoh: 23/500001/SV/10001)
│   └── Services/
│       └── ScoringEngineService.php     # Kalkulasi skor kecocokan peran (Skill 70% + Prioritas 30%)
├── config/                              # Konfigurasi Laravel (services.php untuk Google OAuth, sanctum.php, filesystems.php, dll.)
├── database/
│   ├── factories/                       # Factory untuk User, StudentProfile, StudentRoleEvaluation, dll.
│   ├── migrations/                      # Skema database (users, student_profiles, student_role_evaluations, roles, skills, teams, projects, complaints, app_settings)
│   └── seeders/                         # DatabaseSeeder, RoleSeeder, AppSettingSeeder
├── DOCS/
│   └── SRS SIPAD.pdf                    # Dokumen Software Requirements Specification (SRS) SIPAD
├── resources/
│   ├── css/app.css                      # Entry point Tailwind CSS v4
│   ├── js/student/                      # Aplikasi SPA Frontend (modular ES Modules)
│   │   ├── app.js                       # Bootstrap SPA, router klien, state handlers, aksi & export CSV
│   │   ├── api.js                       # Wrapper HTTP client Axios ke /api/v1
│   │   ├── state.js                     # Manajemen state terpusat per peran/halaman
│   │   ├── utils.js, icons.js, skills.js# Utilitas format, ikon SVG, dan helper skillset
│   │   └── views/                       # Komponen render per portal (authView, dashboardView, profileView, hasilRoleView, pengaduanView, dosenView, practitionerView, asprakView, masterAdminView, greenShared, layout, modals)
│   └── views/
│       └── student/portal.blade.php     # Shell HTML utama SPA yang memuat Vite bundle & __SIPAD_CONFIG__
├── routes/
│   ├── api.php                          # Definisi seluruh endpoint API (/api/* dan /api/v1/*)
│   └── web.php                          # Routing halaman SPA, callback OAuth, dan /dev helpers lokal
└── tests/
    ├── Feature/                         # Pengujian fitur API & UI (AuthSSO, Profiling, Evaluation, AutoGrouping, ComplaintBox, Archival, Settings, Whitelist)
    └── Unit/
```

---

## Panduan Konfigurasi Proyek

### 1. Konfigurasi Environment (`.env`)
Berikut variabel utama yang perlu diperhatikan pada file `.env`:

| Variabel | Contoh / Default | Fungsi |
| :--- | :--- | :--- |
| `APP_ENV` | `local` / `production` | Mengaktifkan route `/dev/*` dan panel Dev Quick Login saat bernilai `local`. |
| `APP_URL` | `http://localhost:8000` | Base URL aplikasi untuk generate link & asset. |
| `DB_CONNECTION` | `mysql` (atau `sqlite`) | Driver database utama. Untuk SQLite, arahkan `DB_DATABASE` ke path file `.sqlite` atau hapus baris `DB_HOST/PORT/USERNAME/PASSWORD`. |
| `DB_DATABASE` | `sipad` | Nama database MySQL yang digunakan. |
| `GOOGLE_CLIENT_ID` | *(dari Google Cloud Console)* | Client ID OAuth 2.0 untuk login Google UGM. |
| `GOOGLE_CLIENT_SECRET` | *(dari Google Cloud Console)* | Client Secret OAuth 2.0. |
| `GOOGLE_REDIRECT_URI` | `http://localhost:8000/auth/google/callback` | Callback URL yang harus didaftarkan persis pada Authorized Redirect URIs di Google Cloud Console. |
| `FILESYSTEM_DISK` | `local` | Lokasi penyimpanan file privat (seperti bukti pengaduan di `storage/app/private/complaints` serta avatar). |
| `SESSION_DRIVER` | `database` | Penyimpanan sesi Laravel. Pastikan tabel `sessions` sudah termigrasi. |

### 2. Pengaturan Aplikasi Dinamis (`app_settings`)
Selain `.env`, parameter operasional mata kuliah disimpan di tabel `app_settings` (diinisialisasi oleh `AppSettingSeeder`) dan dapat diubah langsung oleh **Dosen Pengampu** melalui halaman **Monitoring** (`PUT /api/v1/settings`):

* `is_role_2_required` / `is_role_2_mandatory` (`'true'` / `'false'`): Menentukan apakah mahasiswa reguler wajib memilih Role 2 saat mengisi formulir profiling dan memengaruhi status kelengkapan data (`Form Filled` vs `Not Submitted`).
* `registration_status` (`'open'` / `'closed'`): Status pembukaan pendaftaran mahasiswa.
* `registration_timeline`: Teks rentang jadwal pendaftaran yang tampil di portal.
* `team_release_date`: Jadwal rilis pengumuman kelompok PAD.
* `registration_terms`: Deskripsi syarat pendaftaran untuk mahasiswa.
* `academic_year` (contoh: `'2026/2027'`): Tahun ajaran aktif yang menjadi acuan fitur pengarsipan mahasiswa.

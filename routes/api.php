<?php

use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ComplaintController;
use App\Http\Controllers\Api\EvaluationController;
use App\Http\Controllers\Api\RoleController;
use App\Http\Controllers\Api\SkillController;
use App\Http\Controllers\Api\StakeholderController;
use App\Http\Controllers\Api\StudentArchivalController;
use App\Http\Controllers\Api\StudentProfilingController;
use App\Http\Controllers\Api\SystemSettingController;
use App\Http\Controllers\Api\TeamController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| PAD API Routes (v1 & Root aliases)
|--------------------------------------------------------------------------
*/

$registerRoutes = function () {
    // A. Modul Autentikasi & SSO UGM (Proses 1.0 & 3.0)
    Route::prefix('auth')->as('auth.')->group(function () {
        Route::post('/exchange', [AuthController::class, 'exchangeCode'])->name('exchange');
        Route::get('/google/redirect', [AuthController::class, 'googleRedirect'])->name('google.redirect');
        Route::get('/google', [AuthController::class, 'googleRedirect'])->name('google');
        Route::match(['get', 'post'], '/google/callback', [AuthController::class, 'googleCallback'])->name('google.callback');

        Route::middleware('auth:sanctum')->group(function () {
            Route::get('/me', [AuthController::class, 'me'])->name('me');
            Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
        });
    });

    // B. Modul Pengelolaan Pengguna, Whitelist KRS & Tim Eksklusif (Proses 1.0 — Fase 1)
    Route::middleware('auth:sanctum')->group(function () {
        // 1. Inisiasi Dosen Pengampu oleh Master Admin
        Route::post('/admin/lecturers', [UserController::class, 'initiateLecturers'])
            ->middleware('role:admin')
            ->name('admin.lecturers');

        // 2. Mengambil daftar seluruh pengguna terdaftar (Dosen, Master Admin)
        Route::get('/users', [UserController::class, 'index'])
            ->middleware('role:lecturer,admin')
            ->name('users.index');

        // 3. Input manual (typing) email stakeholder ke whitelist (Dosen)
        Route::post('/users/whitelist', [UserController::class, 'storeWhitelist'])
            ->middleware('role:lecturer,admin')
            ->name('users.whitelist');

        // 4. Import Engine CSV/Excel daftar email & NIM mahasiswa (Dosen, Master Admin)
        Route::post('/users/whitelist/import', [UserController::class, 'importWhitelist'])
            ->middleware('role:lecturer,admin')
            ->name('users.whitelist.import');

        // 5. Mendaftarkan tim eksklusif jalur GEMASTIK / LIDM Software (Dosen)
        Route::post('/teams/exclusive', [TeamController::class, 'storeExclusive'])
            ->middleware('role:lecturer,admin')
            ->name('teams.exclusive');

        // 6. Menghapus email dari daftar whitelist jika role belum dikunci (Dosen, Master Admin)
        Route::delete('/users/{id}', [UserController::class, 'destroy'])
            ->middleware('role:lecturer,admin')
            ->name('users.destroy');

        // 7. Mengubah peran akses pengguna terdaftar secara inline (Dosen, Master Admin)
        Route::match(['put', 'patch'], '/users/{user}/role', [StakeholderController::class, 'assignRole'])
            ->middleware('role:lecturer,admin')
            ->name('users.assign-role');
    });

    // C. Modul Konfigurasi Sistem & Master Data Role/Skill (Proses 2.0 — Fase 1)
    Route::middleware('auth:sanctum')->group(function () {
        // 1. Mengambil parameter konfigurasi dari app_settings (Semua User Login)
        Route::get('/settings', [SystemSettingController::class, 'index'])->name('settings.index');

        // 2. Memperbarui konfigurasi toggle kewajiban pilihan role ke-2 dan jadwal (Dosen)
        Route::put('/settings', [SystemSettingController::class, 'update'])
            ->middleware('role:lecturer,admin')
            ->name('settings.update');

        // 3. Mengambil daftar 4 roles beserta daftar skills di setiap role (Semua User Login)
        Route::get('/roles', [RoleController::class, 'index'])->name('roles.index');

        // 4. Mengambil atau mengelola daftar item skillset pada role tertentu (Dosen, Master Admin)
        Route::middleware('role:lecturer,admin')->group(function () {
            Route::get('/skills', [SkillController::class, 'index'])->name('skills.index');
            Route::post('/skills', [SkillController::class, 'store'])->name('skills.store');
            Route::match(['put', 'patch'], '/skills/{id}', [SkillController::class, 'update'])->name('skills.update');
            Route::delete('/skills/{id}', [SkillController::class, 'destroy'])->name('skills.destroy');
        });
    });

    // D. Modul Pendaftaran & Form Profiling Mahasiswa (Proses 3.0 — Fase 2, khusus Mahasiswa)
    Route::middleware(['auth:sanctum', 'role:student'])->prefix('student')->as('student.')->group(function () {
        // 1. Cek bypass / toggle role 2 & kembalikan kondisi form beserta master roles/skills
        Route::get('/profiling-config', [StudentProfilingController::class, 'profilingConfig'])->name('profiling-config');

        // 2. Simpan pengisian form profiling dan langsung hitung skor via ScoringEngineService
        Route::post('/profile', [StudentProfilingController::class, 'storeProfile'])->name('profile.store');

        // 3. Menampilkan pengumuman posisi final, daftar anggota kelompok, pembimbing, dan proyek
        Route::get('/my-team', [StudentProfilingController::class, 'myTeam'])->name('my-team');

        // 4. Mengambil daftar rekan satu tim (selain diri sendiri) untuk dropdown Kotak Pengaduan
        Route::get('/teammates', [StudentProfilingController::class, 'teammates'])->name('teammates');

        // 5. Unggah foto profil mahasiswa
        Route::post('/avatar', [StudentProfilingController::class, 'uploadAvatar'])->name('avatar.upload');
    });

    // E. Modul Evaluasi Skor, Override Dosen/Praktisi & Penguncian Role (Proses 4.0 — Fase 3)
    Route::middleware('auth:sanctum')->prefix('evaluations')->as('evaluations.')->group(function () {
        // Akses Dosen & Praktisi Industri
        Route::middleware('role:lecturer,practitioner,admin')->group(function () {
            // 1. Rekapitulasi seluruh mahasiswa (support search & filter)
            Route::get('/', [EvaluationController::class, 'index'])->name('index');

            // 2. Rincian profil untuk Pop-Up Modal Detail
            Route::get('/{userId}', [EvaluationController::class, 'show'])->name('show');

            // 3. Simpan atau perbarui catatan evaluasi portofolio / rekomendasi role
            Route::patch('/{userId}/note', [EvaluationController::class, 'updateNote'])->name('note.update');

            // 3b. Verifikasi profil mahasiswa oleh Dosen / Praktisi Industri
            Route::post('/{userId}/verify', [EvaluationController::class, 'verify'])->name('verify');

            // 4. Override final_role_id secara manual oleh Dosen / Praktisi Industri
            Route::patch('/{userId}/override', [EvaluationController::class, 'override'])->name('override');

            // 5. Reset final_role_id ke recommended_role_id saran sistem awal
            Route::post('/{userId}/reset', [EvaluationController::class, 'reset'])->name('reset');
        });

        // Akses Khusus Dosen & Master Admin (Locking)
        Route::middleware('role:lecturer,admin')->group(function () {
            // 6. Tombol Lock Final Roles: Mengunci seluruh evaluasi peran mahasiswa
            Route::post('/lock-all', [EvaluationController::class, 'lockAll'])->name('lock-all');

            // 7. Tombol Unlock Final Roles: Membuka kunci seluruh evaluasi peran mahasiswa
            Route::post('/unlock-all', [EvaluationController::class, 'unlockAll'])->name('unlock-all');
        });
    });

    // F. Modul Auto-Grouping Engine & Manajemen Proyek Tim (Proses 5.0 — Fase 4a)
    Route::middleware('auth:sanctum')->prefix('teams')->as('teams.')->group(function () {
        // 1. Eksekusi algoritma Auto-Grouping Engine (Dosen)
        Route::post('/auto-group', [TeamController::class, 'autoGroup'])
            ->middleware('role:lecturer,admin')
            ->name('auto-group');

        // 2. Reset hasil pembagian tim reguler (Dosen)
        Route::post('/reset-grouping', [TeamController::class, 'resetGrouping'])
            ->middleware('role:lecturer,admin')
            ->name('reset-grouping');

        // 3. Menampilkan daftar seluruh kelompok beserta anggota dan proyek (Dosen, Praktisi, Asprak)
        Route::get('/', [TeamController::class, 'index'])
            ->middleware('role:lecturer,practitioner,assistant,admin')
            ->name('index');

        // 4. Mengambil daftar asisten praktikum aktif beserta jumlah tim bimbingan (Dosen)
        Route::get('/assistants', [TeamController::class, 'assistants'])
            ->middleware('role:lecturer,admin')
            ->name('assistants');

        // 4a. Mengambil daftar mahasiswa aktif yang belum memiliki tim (Dosen, Admin, Asprak)
        Route::get('/available-students', [TeamController::class, 'availableStudents'])
            ->middleware('role:lecturer,admin,assistant')
            ->name('available-students');

        // 4a2. Membuat tim custom / tim kosong dari 0 (Dosen, Admin, Asprak)
        Route::post('/custom', [TeamController::class, 'storeCustom'])
            ->middleware('role:lecturer,admin,assistant')
            ->name('custom');

        // 4b. Menampilkan detail satu kelompok beserta anggota dan proyeknya (Dosen, Praktisi, Asprak)
        Route::get('/{teamId}', [TeamController::class, 'show'])
            ->whereNumber('teamId')
            ->middleware('role:lecturer,practitioner,assistant,admin')
            ->name('show');

        // 4c. Menambah dan menghapus anggota pada sebuah tim (Dosen, Admin, Asprak)
        Route::post('/{teamId}/members', [TeamController::class, 'addMember'])
            ->whereNumber('teamId')
            ->middleware('role:lecturer,admin,assistant')
            ->name('members.add');
        Route::delete('/{teamId}/members/{userId}', [TeamController::class, 'removeMember'])
            ->whereNumber('teamId')
            ->whereNumber('userId')
            ->middleware('role:lecturer,admin,assistant')
            ->name('members.remove');

        // 5. Menetapkan Asisten Praktikum (supervisor) ke kelompok tertentu (Dosen)
        Route::patch('/{teamId}/supervisor', [TeamController::class, 'assignSupervisor'])
            ->middleware('role:lecturer,admin')
            ->name('supervisor.assign');

        // 6. Menyimpan atau memperbarui metadata proyek pada tabel project (Dosen, Praktisi, Asprak)
        Route::match(['post', 'put', 'patch'], '/{teamId}/project', [TeamController::class, 'storeOrUpdateProject'])
            ->middleware('role:lecturer,practitioner,assistant,admin')
            ->name('project.store');

        // 7. Menghapus tim khusus GEMASTIK/LIDM, tim custom, atau tim reguler yang belum dikunci
        Route::delete('/{teamId}', [TeamController::class, 'destroy'])
            ->whereNumber('teamId')
            ->middleware('role:lecturer,admin,assistant')
            ->name('destroy');
        Route::delete('/exclusive/{teamId}', [TeamController::class, 'destroy'])
            ->whereNumber('teamId')
            ->middleware('role:lecturer,admin')
            ->name('exclusive.destroy');
    });

    // Alias daftar asisten praktikum aktif (Dosen, Master Admin)
    Route::get('/assistants', [TeamController::class, 'assistants'])
        ->middleware(['auth:sanctum', 'role:lecturer,admin'])
        ->name('assistants.index');

    // G. Modul Kotak Pengaduan / Digital Complaint Box (Proses 6.0 — Fase 4b)
    Route::middleware('auth:sanctum')->prefix('complaints')->as('complaints.')->group(function () {
        // Alias mengambil daftar rekan satu tim untuk dropdown pengaduan (Khusus Mahasiswa)
        Route::get('/teammates', [StudentProfilingController::class, 'teammates'])
            ->middleware('role:student')
            ->name('teammates');

        // 1. Mengirim tiket pengaduan anggota tim (Khusus Mahasiswa)
        Route::post('/', [ComplaintController::class, 'store'])
            ->middleware('role:student')
            ->name('store');

        // 2. Melihat daftar tiket pengaduan (Dosen, Praktisi, Asprak, Mahasiswa)
        Route::get('/', [ComplaintController::class, 'index'])->name('index');

        // 3. Melihat detail tiket pengaduan beserta URL/stream berkas bukti (Dosen, Praktisi, Asprak, Pelapor)
        Route::get('/{id}', [ComplaintController::class, 'show'])->name('show');
        Route::get('/{id}/evidence', [ComplaintController::class, 'downloadEvidence'])->name('evidence');
        Route::get('/{id}/download', [ComplaintController::class, 'downloadEvidence'])->name('download');

        // 4. Menandai bahwa laporan pengaduan telah ditinjau (Dosen, Praktisi, Asprak)
        Route::patch('/{id}/review', [ComplaintController::class, 'review'])
            ->middleware('role:lecturer,practitioner,assistant,admin')
            ->name('review');
    });

    // H. Modul Pengarsipan Mahasiswa / Student Archival Management (Proses 7.0 — Fase 5)
    Route::middleware(['auth:sanctum', 'role:lecturer,admin'])->prefix('students')->as('students.')->group(function () {
        // 1. Mengambil daftar mahasiswa aktif yang dapat diarsipkan (support filter Tahun Ajaran / Angkatan)
        Route::get('/archivable', [StudentArchivalController::class, 'archivable'])->name('archivable');

        // 2. Mengarsipkan akun mahasiswa terpilih (UPDATE users SET status = 'archived')
        Route::post('/archive', [StudentArchivalController::class, 'archive'])->name('archive');
        Route::post('/unarchive', [StudentArchivalController::class, 'unarchive'])->name('unarchive');
    });

    // I. Modul Audit Log (Hanya dapat diakses oleh Dosen & Master Admin sesuai hierarki role)
    Route::middleware(['auth:sanctum', 'role:lecturer,admin'])->prefix('audit-logs')->as('audit-logs.')->group(function () {
        Route::get('/', [AuditLogController::class, 'index'])->name('index');
        Route::get('/{id}', [AuditLogController::class, 'show'])
            ->whereNumber('id')
            ->name('show');
    });

    // Alias endpoints for backward compatibility with earlier tasks
    Route::post('/admin/initiate-lecturer', [UserController::class, 'initiateLecturers'])->name('admin.initiate-lecturer');
    Route::post('/initiate-lecturer', [UserController::class, 'initiateLecturers'])->name('initiate-lecturer');
    Route::post('/stakeholders/initiate-lecturer', [UserController::class, 'initiateLecturers'])->name('stakeholders.initiate-lecturer');

    Route::get('/stakeholders', [UserController::class, 'index'])->name('stakeholders.index');
    Route::post('/stakeholders', [UserController::class, 'storeWhitelist'])->name('stakeholders.store');
    Route::get('/stakeholders/{user}', [StakeholderController::class, 'show'])->name('stakeholders.show');
    Route::delete('/stakeholders/{user}', [UserController::class, 'destroy'])->name('stakeholders.destroy');

    Route::match(['put', 'patch'], '/stakeholders/{user}/role', [StakeholderController::class, 'assignRole'])->name('stakeholders.assign-role');
    Route::post('/stakeholders/assign-role', [StakeholderController::class, 'assignRole'])->name('stakeholders.assign-role-by-email');

    // J. Local / Testing Dev Sandbox Helpers for Mobile Client (CSRF-free)
    if (app()->environment('local', 'testing')) {
        Route::prefix('dev')->as('dev.')->group(function () {
            Route::get('/users', function () {
                $students = \App\Models\User::where('user_role', \App\Enums\UserRole::Student)
                    ->where('status', 'active')
                    ->with('studentProfile')
                    ->select('id', 'name', 'email', 'user_role', 'status')
                    ->latest('id')
                    ->limit(50)
                    ->get();

                return response()->json([
                    'status' => 'success',
                    'message' => 'Daftar mahasiswa aktif berhasil diambil.',
                    'data' => $students,
                ]);
            })->name('users');

            Route::post('/generate-token', function (\Illuminate\Http\Request $request) {
                $email = strtolower(trim((string) $request->input('email')));
                $user = \App\Models\User::where('email', $email)->first();

                $rawRole = (string) ($request->input('user_role') ?? $request->input('role') ?? 'student');
                $roleEnum = \App\Enums\UserRole::tryFrom(\App\Enums\UserRole::normalize($rawRole) ?? 'student')
                    ?? \App\Enums\UserRole::Student;

                if (! $user) {
                    if ($request->boolean('create_if_missing', true)) {
                        $user = \App\Models\User::create([
                            'name' => $request->input('name') ?: 'Dev '.ucfirst($roleEnum->value),
                            'email' => $email ?: 'dev.'.$roleEnum->value.'@mail.ugm.ac.id',
                            'user_role' => $roleEnum,
                            'status' => 'active',
                        ]);

                        if ($roleEnum === \App\Enums\UserRole::Student) {
                            \App\Models\StudentProfile::create([
                                'user_id' => $user->id,
                                'nim' => $request->input('nim') ?: '21/'.rand(100000, 999999).'/SV/19000',
                                'is_bypass' => $request->boolean('is_bypass', false),
                            ]);
                        }
                    } else {
                        return response()->json([
                            'status' => 'error',
                            'message' => 'Pengguna dengan email "'.$email.'" tidak ditemukan.',
                        ], 404);
                    }
                } elseif ($user->studentProfile && $request->has('is_bypass')) {
                    $user->studentProfile->is_bypass = $request->boolean('is_bypass');
                    $user->studentProfile->save();
                }

                $token = $user->createToken('mobile-dev-token')->plainTextToken;

                return response()->json([
                    'status' => 'success',
                    'message' => 'Token Sanctum berhasil dibuat untuk '.$user->email,
                    'token' => $token,
                    'token_type' => 'Bearer',
                    'user' => new \App\Http\Resources\UserResource($user->load(['studentProfile', 'evaluation'])),
                ]);
            })->name('generate-token');
        });
    }
};

// Route group with API versioning prefix (v1)
Route::prefix('v1')->as('v1.')->group($registerRoutes);

// Root api routes without v1 prefix for direct accessibility
$registerRoutes();

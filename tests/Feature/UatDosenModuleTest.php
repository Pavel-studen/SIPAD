<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AppSetting;
use App\Models\Complaint;
use App\Models\Role;
use App\Models\Skill;
use App\Models\StudentProfile;
use App\Models\StudentRoleEvaluation;
use App\Models\Team;
use App\Models\User;
use Database\Seeders\AppSettingSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UatDosenModuleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    private function createLockedRegularStudent(string $roleCode, string $nim): User
    {
        $role = Role::where('code', $roleCode)->firstOrFail();
        $student = User::factory()->student()->create(['status' => 'active']);

        StudentProfile::create([
            'user_id' => $student->id,
            'nim' => $nim,
            'is_bypass' => false,
            'role_1_id' => $role->id,
        ]);

        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'score_role_1' => 85.0,
            'recommended_score' => 85.0,
            'recommended_role_id' => $role->id,
            'final_role_id' => $role->id,
            'is_locked' => true,
        ]);

        return $student;
    }

    // 1. Monitoring - Normal & Negative
    public function test_uat_dosen_01_monitoring_summary_normal_and_empty_negative(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        // Negative Test: no students or teams yet -> returns empty / zero without fabricated data
        $this->getJson('/api/v1/evaluations?per_page=all')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);

        $this->getJson('/api/v1/teams')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // Normal Test: students with profiling + exclusive team + settings
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $s1 = $this->createLockedRegularStudent('PM', '22/500001/SV/21001');
        $s2 = User::factory()->student()->create(['status' => 'active']);
        StudentProfile::create(['user_id' => $s2->id, 'nim' => '22/500002/SV/21002', 'is_bypass' => true, 'role_1_id' => $rolePm->id]);
        $exclusiveTeam = Team::create(['team_type' => 'external', 'is_locked' => true]);
        $s2->studentProfile->update(['team_id' => $exclusiveTeam->id]);

        $evalRes = $this->getJson('/api/v1/evaluations?per_page=all')->assertStatus(200);
        $this->assertEquals(2, $evalRes->json('meta.total'));
        $this->assertTrue($evalRes->json('data.0.is_locked') || $evalRes->json('data.1.is_locked'));

        $teamRes = $this->getJson('/api/v1/teams')->assertStatus(200);
        $this->assertCount(1, $teamRes->json('data'));
        $this->assertEquals('external', $teamRes->json('data.0.team_type'));
    }

    // 2. Manajemen User - Tambah Stakeholder (Normal & Negative)
    public function test_uat_dosen_02_add_stakeholder_and_reject_duplicate(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        // Normal Test: add mahasiswa, assistant, practitioner
        $this->postJson('/api/v1/users/whitelist', [
            'email' => 'stakeholder.mhs@mail.ugm.ac.id',
            'role' => 'student',
            'nim' => '23/511111/SV/22111',
        ])->assertStatus(201)->assertJsonPath('data.user_role', 'student');

        $this->postJson('/api/v1/users/whitelist', [
            'email' => 'stakeholder.asprak@mail.ugm.ac.id',
            'role' => 'assistant',
        ])->assertStatus(201)->assertJsonPath('data.user_role', 'assistant');

        $this->postJson('/api/v1/users/whitelist', [
            'email' => 'stakeholder.praktisi@mail.ugm.ac.id',
            'role' => 'practitioner',
        ])->assertStatus(201)->assertJsonPath('data.user_role', 'practitioner');

        // Negative Test: duplicate email with same or conflicting role must be rejected
        $this->postJson('/api/v1/users/whitelist', [
            'email' => 'stakeholder.mhs@mail.ugm.ac.id',
            'role' => 'practitioner',
        ])->assertStatus(422)->assertJsonValidationErrors(['email']);

        $this->assertDatabaseHas('users', [
            'email' => 'stakeholder.mhs@mail.ugm.ac.id',
            'user_role' => 'student',
        ]);
    }

    // 3. Manajemen User - Daftar Pengguna (Search, Filter, Inline Role Update)
    public function test_uat_dosen_03_user_list_search_filter_and_role_change(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $u1 = User::factory()->student()->create(['name' => 'Zaky Mahasiswa', 'email' => 'zaky@mail.ugm.ac.id']);
        $u2 = User::factory()->practitioner()->create(['name' => 'Rina Praktisi', 'email' => 'rina@mail.ugm.ac.id']);

        // Normal: search & filter & valid role change
        $this->getJson('/api/v1/users?search=Zaky')
            ->assertStatus(200)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.email', 'zaky@mail.ugm.ac.id');

        $this->getJson('/api/v1/users?user_role=practitioner')
            ->assertStatus(200)
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.email', 'rina@mail.ugm.ac.id');

        $this->patchJson("/api/v1/users/{$u1->id}/role", ['role' => 'assistant'])
            ->assertStatus(200)
            ->assertJsonPath('data.user_role', 'assistant');

        // Negative: search not found & invalid role change rejected without mutating
        $this->getJson('/api/v1/users?search=TIDAK_ADA_XYZ')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);

        $this->patchJson("/api/v1/users/{$u2->id}/role", ['role' => 'super_invalid_role'])
            ->assertStatus(422);

        $this->assertDatabaseHas('users', ['id' => $u2->id, 'user_role' => 'practitioner']);
    }

    // 4. Policy & Profiling Settings (Normal & Negative)
    public function test_uat_dosen_04_policy_and_profiling_settings(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        // Normal: save valid registration schedule, release date, and Role 2 toggle (mandatory & optional)
        $this->putJson('/api/v1/settings', [
            'is_role_2_required' => true,
            'registration_timeline' => '1 Agustus 2026 - 28 Agustus 2026',
            'settings' => [
                'registration_start_date' => '2026-08-01',
                'registration_end_date' => '2026-08-28',
                'team_release_date' => '6 September 2026',
                'team_release_date_iso' => '2026-09-06',
            ],
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.is_role_2_required', true)
            ->assertJsonPath('data.registration_timeline', '1 Agustus 2026 - 28 Agustus 2026')
            ->assertJsonPath('data.team_release_date', '6 September 2026');

        // Toggle back to optional
        $this->putJson('/api/v1/settings', ['is_role_2_required' => false])
            ->assertStatus(200)
            ->assertJsonPath('data.is_role_2_required', false);

        // Negative: invalid date range (end < start) or invalid Role 2 value -> 422, previous settings retained
        $this->putJson('/api/v1/settings', [
            'is_role_2_required' => false,
            'settings' => [
                'registration_start_date' => '2026-08-28',
                'registration_end_date' => '2026-08-01',
            ],
        ])->assertStatus(422);

        $this->putJson('/api/v1/settings', [
            'is_role_2_required' => 'not-a-valid-setting',
        ])->assertStatus(422);

        $this->assertEquals('false', AppSetting::getValue('is_role_2_required'));
        $this->assertEquals('2026-08-01', AppSetting::getValue('registration_start_date'));
    }

    // 5. Monitoring - Kunci Data Mahasiswa (Normal & Negative)
    public function test_uat_dosen_05_lock_all_students(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        // Negative: when no student data exists, lock-all returns 422 error
        $this->postJson('/api/v1/evaluations/lock-all')->assertStatus(422);

        // Normal: when students exist (even one without evaluation row yet), lock-all locks all
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $s1 = User::factory()->student()->create();
        StudentRoleEvaluation::create([
            'user_id' => $s1->id,
            'recommended_role_id' => $rolePm->id,
            'final_role_id' => $rolePm->id,
            'is_locked' => false,
        ]);
        $s2 = User::factory()->student()->create();

        $this->postJson('/api/v1/evaluations/lock-all')
            ->assertStatus(200)
            ->assertJsonPath('data.is_locked', true)
            ->assertJsonPath('data.affected_rows', 2);

        $this->assertDatabaseHas('student_role_evaluations', ['user_id' => $s1->id, 'is_locked' => true]);
        $this->assertDatabaseHas('student_role_evaluations', ['user_id' => $s2->id, 'is_locked' => true]);
    }

    // 6. Pendaftaran Tim Eksklusif / Bypass (Normal & Negative)
    public function test_uat_dosen_06_exclusive_bypass_team_registration(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $s1 = User::factory()->student()->create(['email' => 'gemastik.a@mail.ugm.ac.id']);
        StudentProfile::create(['user_id' => $s1->id, 'nim' => '22/500010/SV/21010', 'is_bypass' => false]);

        // Normal: register existing student into exclusive team -> is_bypass = true
        $this->postJson('/api/v1/teams/exclusive', [
            'team_name' => 'Tim GEMASTIK Software 1',
            'project_associate' => 'GEMASTIK - Software Development',
            'members' => [['user_id' => $s1->id]],
        ])
            ->assertStatus(201)
            ->assertJsonPath('data.is_locked', true);

        $this->assertDatabaseHas('student_profiles', ['user_id' => $s1->id, 'is_bypass' => 1]);

        // Negative: non-existent student ID/email must fail with 404 and create no team
        $teamsBefore = Team::count();
        $this->postJson('/api/v1/teams/exclusive', [
            'team_name' => 'Tim Invalid',
            'members' => [['user_id' => 999999]],
        ])->assertStatus(404);

        $this->postJson('/api/v1/teams/exclusive', [
            'team_name' => 'Tim Invalid Email',
            'members' => [['email' => 'tidak.terdaftar@mail.ugm.ac.id']],
        ])->assertStatus(404);

        $this->assertEquals($teamsBefore, Team::count());
    }

    // 7. Evaluasi dan Penetapan Peran Mahasiswa (Normal & Negative)
    public function test_uat_dosen_07_evaluation_list_and_incomplete_data(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $roleUiux = Role::where('code', 'UIUX')->firstOrFail();
        $complete = User::factory()->student()->create(['name' => 'Lengkap Student']);
        StudentProfile::create(['user_id' => $complete->id, 'nim' => '22/500020/SV/21020', 'role_1_id' => $roleUiux->id, 'portfolio_link' => 'https://figma.com/@lengkap']);
        StudentRoleEvaluation::create([
            'user_id' => $complete->id,
            'score_role_1' => 88.0,
            'recommended_score' => 88.0,
            'recommended_role_id' => $roleUiux->id,
            'final_role_id' => $roleUiux->id,
        ]);

        $incomplete = User::factory()->student()->create(['name' => 'Belum Profiling']);

        // Normal: complete student shows scores, recommendation, and detail
        $this->getJson('/api/v1/evaluations?role=UIUX')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.has_evaluation', true);

        $this->getJson("/api/v1/evaluations/{$complete->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.evaluation.has_evaluation', true)
            ->assertJsonPath('data.student.portfolio_link', 'https://figma.com/@lengkap');

        // Negative: incomplete student has_evaluation = false and null scores/recommendations
        $this->getJson("/api/v1/evaluations/{$incomplete->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.evaluation.has_evaluation', false)
            ->assertJsonPath('data.evaluation.recommended_role_id', null)
            ->assertJsonPath('data.evaluation.recommended_score', null);
    }

    // 8. Evaluasi - Override (Normal & Negative)
    public function test_uat_dosen_08_override_normal_and_negative(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleBe = Role::where('code', 'BE')->firstOrFail();

        $student = User::factory()->student()->create();
        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'recommended_role_id' => $rolePm->id,
            'final_role_id' => $rolePm->id,
            'is_locked' => false,
        ]);

        // Negative: override without final_role_id -> 422
        $this->patchJson("/api/v1/evaluations/{$student->id}/override", [])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['final_role_id']);

        // Normal: valid override saves final_role and is_overridden = true
        $this->patchJson("/api/v1/evaluations/{$student->id}/override", ['final_role_id' => $roleBe->id])
            ->assertStatus(200)
            ->assertJsonPath('data.final_role_id', $roleBe->id)
            ->assertJsonPath('data.is_overridden', true);

        // Negative: override after locked -> 422, final_role stays BE
        StudentRoleEvaluation::where('user_id', $student->id)->update(['is_locked' => true]);
        $this->patchJson("/api/v1/evaluations/{$student->id}/override", ['final_role_id' => $rolePm->id])
            ->assertStatus(422);

        $this->assertDatabaseHas('student_role_evaluations', ['user_id' => $student->id, 'final_role_id' => $roleBe->id]);
    }

    // 9. Evaluasi - Reset (Normal & Negative)
    public function test_uat_dosen_09_reset_normal_and_negative(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleBe = Role::where('code', 'BE')->firstOrFail();

        $student = User::factory()->student()->create();
        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'recommended_role_id' => $rolePm->id,
            'final_role_id' => $rolePm->id,
            'is_overridden' => false,
            'is_locked' => false,
        ]);

        // Negative: reset when not overridden -> 422
        $this->postJson("/api/v1/evaluations/{$student->id}/reset")->assertStatus(422);

        // Normal: override then reset -> reverts to recommended_role_id and clears is_overridden
        StudentRoleEvaluation::where('user_id', $student->id)->update([
            'final_role_id' => $roleBe->id,
            'is_overridden' => true,
        ]);
        $this->postJson("/api/v1/evaluations/{$student->id}/reset")
            ->assertStatus(200)
            ->assertJsonPath('data.final_role_id', $rolePm->id)
            ->assertJsonPath('data.is_overridden', false);

        // Negative: reset when locked -> 422
        StudentRoleEvaluation::where('user_id', $student->id)->update([
            'final_role_id' => $roleBe->id,
            'is_overridden' => true,
            'is_locked' => true,
        ]);
        $this->postJson("/api/v1/evaluations/{$student->id}/reset")->assertStatus(422);
        $this->assertDatabaseHas('student_role_evaluations', ['user_id' => $student->id, 'final_role_id' => $roleBe->id]);
    }

    // 10. Evaluasi - Lock Final Role (Normal & Negative)
    public function test_uat_dosen_10_lock_final_role_and_reject_changes_after_lock(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleFe = Role::where('code', 'FE')->firstOrFail();

        $student = User::factory()->student()->create();
        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'recommended_role_id' => $rolePm->id,
            'final_role_id' => $rolePm->id,
            'is_locked' => false,
        ]);

        // Normal: lock final roles
        $this->postJson('/api/v1/evaluations/lock-all')
            ->assertStatus(200)
            ->assertJsonPath('data.is_locked', true);

        // Negative: attempting override after lock is rejected & role stays PM
        $this->patchJson("/api/v1/evaluations/{$student->id}/override", ['final_role_id' => $roleFe->id])
            ->assertStatus(422);
        $this->assertDatabaseHas('student_role_evaluations', ['user_id' => $student->id, 'final_role_id' => $rolePm->id]);
    }

    // 11. Auto-Grouping & Hasil Pengacakan (Normal & Negative)
    public function test_uat_dosen_11_auto_grouping_validation_and_results(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $pm = $this->createLockedRegularStudent('PM', '22/500030/SV/21030');
        $uiux = $this->createLockedRegularStudent('UIUX', '22/500031/SV/21031');
        $fe = $this->createLockedRegularStudent('FE', '22/500032/SV/21032');
        $be = $this->createLockedRegularStudent('BE', '22/500033/SV/21033');

        // Bypass student excluded from auto-grouping
        $bypass = User::factory()->student()->create();
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        StudentProfile::create(['user_id' => $bypass->id, 'nim' => '22/500034/SV/21034', 'is_bypass' => true, 'role_1_id' => $rolePm->id]);
        StudentRoleEvaluation::create(['user_id' => $bypass->id, 'final_role_id' => $rolePm->id, 'is_locked' => true]);

        // Negative 1: an unlocked regular student blocks auto-grouping
        StudentRoleEvaluation::where('user_id', $be->id)->update(['is_locked' => false]);
        $this->postJson('/api/v1/teams/auto-group')->assertStatus(422);

        // Lock back, then Normal: auto-group forms 1 balanced team with 4 roles and excludes bypass
        StudentRoleEvaluation::where('user_id', $be->id)->update(['is_locked' => true]);
        $this->postJson('/api/v1/teams/auto-group')
            ->assertStatus(200)
            ->assertJsonPath('data.teams_created_count', 1)
            ->assertJsonPath('data.teams.0.is_complete', true);

        $this->assertNull($bypass->fresh()->studentProfile->team_id);

        // Negative 2: incomplete team is flagged is_complete = false in results
        $incompleteTeam = Team::create(['team_type' => 'internal', 'is_locked' => false]);
        $teamsRes = $this->getJson('/api/v1/teams')->assertStatus(200);
        $flagged = collect($teamsRes->json('data'))->firstWhere('id', $incompleteTeam->id);
        $this->assertFalse($flagged['is_complete']);
    }

    // 12. Pengelolaan Informasi Proyek, Pengaduan, & Student Archival (Normal & Negative)
    public function test_uat_dosen_12_project_info_complaints_and_archival(): void
    {
        Storage::fake('local');
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $team = Team::create(['team_type' => 'internal']);

        // Project Info Negative: missing project_owner_name or project_associate -> 422
        $this->postJson("/api/v1/teams/{$team->id}/project", [
            'project_name' => 'Proyek Incomplete',
            'project_owner_name' => '',
            'project_associate' => 'Mitra A',
        ])->assertStatus(422);

        $this->postJson("/api/v1/teams/{$team->id}/project", [
            'project_name' => 'Proyek Incomplete',
            'project_owner_name' => 'Pak PO',
            'project_associate' => '',
        ])->assertStatus(422);

        // Project Info Normal: all 3 filled -> 200
        $this->postJson("/api/v1/teams/{$team->id}/project", [
            'project_name' => 'Sistem PAD Terintegrasi',
            'project_owner_name' => 'Dr. Ir. Hendra',
            'project_associate' => 'PT Solusi Digital',
        ])->assertStatus(200)->assertJsonPath('data.project_name', 'Sistem PAD Terintegrasi');

        // Pengaduan Normal & Negative
        $reporter = User::factory()->student()->create();
        $reported = User::factory()->student()->create();
        Storage::disk('local')->put('complaints/valid.pdf', '%PDF-1.4 Test');
        $validComplaint = Complaint::create([
            'reporter_id' => $reporter->id,
            'reported_id' => $reported->id,
            'team_id' => $team->id,
            'description' => 'Terlapor tidak aktif.',
            'evidence_file_path' => 'complaints/valid.pdf',
        ]);
        $missingFileComplaint = Complaint::create([
            'reporter_id' => $reporter->id,
            'reported_id' => $reported->id,
            'team_id' => $team->id,
            'description' => 'Bukti hilang.',
            'evidence_file_path' => 'complaints/nonexistent.pdf',
        ]);

        $this->getJson("/api/v1/complaints/{$validComplaint->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.evidence_exists', true);
        $this->get("/api/v1/complaints/{$validComplaint->id}/evidence")->assertStatus(200);

        $this->getJson('/api/v1/complaints/999999')->assertStatus(404);
        $this->get("/api/v1/complaints/{$missingFileComplaint->id}/evidence")->assertStatus(404);

        // Student Archival Normal & Negative
        $s23 = User::factory()->student()->create(['status' => 'active']);
        StudentProfile::create(['user_id' => $s23->id, 'nim' => '23/511111/SV/22111']);
        $s24 = User::factory()->student()->create(['status' => 'active']);
        StudentProfile::create(['user_id' => $s24->id, 'nim' => '24/522222/SV/23222']);

        $this->getJson('/api/v1/students/archivable?angkatan=2023')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data');

        // Negative: archiving empty / already archived / non-existent student fails cleanly
        $this->postJson('/api/v1/students/archive', ['user_ids' => []])->assertStatus(422);
        $this->postJson('/api/v1/students/archive', ['user_ids' => [$lecturer->id]])->assertStatus(422);

        // Normal: archive selected active student
        $this->postJson('/api/v1/students/archive', ['user_ids' => [$s23->id]])
            ->assertStatus(200)
            ->assertJsonPath('data.archived_count', 1);

        $this->assertEquals('archived', $s23->fresh()->status);

        // Negative: archiving already archived student rejects without changing active s24
        $this->postJson('/api/v1/students/archive', ['user_ids' => [$s23->id, $s24->id]])->assertStatus(422);
        $this->assertEquals('active', $s24->fresh()->status);
    }
}

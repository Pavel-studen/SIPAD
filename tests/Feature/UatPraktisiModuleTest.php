<?php

namespace Tests\Feature;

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
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UatPraktisiModuleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    // 1. Daftar Mahasiswa & Skillset (Normal & Negative)
    public function test_uat_praktisi_01_student_list_and_search(): void
    {
        $practitioner = User::factory()->practitioner()->create();
        $rolePm = Role::where('code', 'PM')->firstOrFail();

        $s1 = User::factory()->student()->create(['name' => 'Rizky Pratama']);
        StudentProfile::create(['user_id' => $s1->id, 'nim' => '22/511111/SV/22111', 'role_1_id' => $rolePm->id]);
        StudentRoleEvaluation::create(['user_id' => $s1->id, 'score_role_1' => 86.0, 'recommended_score' => 86.0, 'recommended_role_id' => $rolePm->id, 'final_role_id' => $rolePm->id]);

        $s2 = User::factory()->student()->create(['name' => 'Dewi Lestari']);
        StudentProfile::create(['user_id' => $s2->id, 'nim' => '22/522222/SV/22222', 'role_1_id' => $rolePm->id]);

        Sanctum::actingAs($practitioner);

        // Normal: list and search by NIM and Name
        $this->getJson('/api/v1/evaluations')
            ->assertStatus(200)
            ->assertJsonPath('meta.total', 2);

        $this->getJson('/api/v1/evaluations?search=22/511111')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Rizky Pratama');

        $this->getJson('/api/v1/evaluations?search=Dewi')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.nim', '22/522222/SV/22222');

        // Negative: non-matching NIM/name returns empty
        $this->getJson('/api/v1/evaluations?search=99/999999/XX/99999')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);
    }

    // 2. Detail Mahasiswa (Normal & Negative)
    public function test_uat_praktisi_02_student_detail_and_invalid_reference(): void
    {
        $practitioner = User::factory()->practitioner()->create();
        $roleUiux = Role::where('code', 'UIUX')->firstOrFail();
        $skill = Skill::where('role_id', $roleUiux->id)->firstOrFail();

        $student = User::factory()->student()->create(['name' => 'Aulia Rahman']);
        $profile = StudentProfile::create([
            'user_id' => $student->id,
            'nim' => '22/533333/SV/22333',
            'role_1_id' => $roleUiux->id,
            'portfolio_link' => 'https://dribbble.com/aulia',
        ]);
        $profile->skills()->attach($skill->id);
        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'score_role_1' => 90.0,
            'recommended_score' => 90.0,
            'recommended_role_id' => $roleUiux->id,
            'final_role_id' => $roleUiux->id,
        ]);

        Sanctum::actingAs($practitioner);

        // Normal: detail returns profile, roles, skillset, portfolio, score, recommendation
        $this->getJson("/api/v1/evaluations/{$student->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.student.nim', '22/533333/SV/22333')
            ->assertJsonPath('data.student.portfolio_link', 'https://dribbble.com/aulia')
            ->assertJsonPath('data.evaluation.recommended_role.code', 'UIUX')
            ->assertJsonPath('data.checked_skill_ids.0', $skill->id);

        // Negative: non-existent ID or non-student user ID -> 404
        $this->getJson('/api/v1/evaluations/999999')->assertStatus(404);
        $this->getJson("/api/v1/evaluations/{$practitioner->id}")->assertStatus(404);
    }

    // 3. Evaluasi Mahasiswa - Catatan Evaluasi (Normal & Negative)
    public function test_uat_praktisi_03_save_evaluation_note_and_visible_to_lecturer(): void
    {
        $practitioner = User::factory()->practitioner()->create();
        $lecturer = User::factory()->lecturer()->create();
        $student = User::factory()->student()->create();

        Sanctum::actingAs($practitioner);

        // Negative: empty or whitespace note rejected
        $this->patchJson("/api/v1/evaluations/{$student->id}/note", ['note' => '   '])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['note']);

        // Negative: non-existent student rejected
        $this->patchJson('/api/v1/evaluations/999999/note', ['note' => 'Catatan valid'])
            ->assertStatus(404);

        // Normal: valid note saved and visible when Lecturer inspects detail
        $this->patchJson("/api/v1/evaluations/{$student->id}/note", [
            'note' => 'Portofolio API sangat rapi, cocok di Backend.',
        ])->assertStatus(200)->assertJsonPath('data.evaluation_note', 'Portofolio API sangat rapi, cocok di Backend.');

        Sanctum::actingAs($lecturer);
        $this->getJson("/api/v1/evaluations/{$student->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.evaluation.evaluation_note', 'Portofolio API sangat rapi, cocok di Backend.');
    }

    // 4. Informasi Proyek (Normal & Negative)
    public function test_uat_praktisi_04_project_management_and_authorization(): void
    {
        $practitioner = User::factory()->practitioner()->create();
        $internalTeam = Team::create(['team_type' => 'internal']);
        $externalTeam = Team::create(['team_type' => 'external', 'is_locked' => true]);

        Sanctum::actingAs($practitioner);

        // Normal: save project info for regular/accessible team
        $this->postJson("/api/v1/teams/{$internalTeam->id}/project", [
            'project_name' => 'Smart Mitra Dashboard',
            'project_owner_name' => 'Budi PO',
            'project_associate' => 'PT Mitra Nusantara',
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.project_name', 'Smart Mitra Dashboard')
            ->assertJsonPath('data.owner_display_name', 'Budi PO');

        // Negative 1: exclusive/out-of-scope team rejected (403)
        $this->getJson("/api/v1/teams/{$externalTeam->id}")->assertStatus(403);
        $this->postJson("/api/v1/teams/{$externalTeam->id}/project", [
            'project_name' => 'Should Fail',
            'project_owner_name' => 'PO',
            'project_associate' => 'Mitra',
        ])->assertStatus(403);

        // Negative 2: incomplete project info rejected (422)
        $this->postJson("/api/v1/teams/{$internalTeam->id}/project", [
            'project_name' => 'Incomplete Project',
            'project_owner_name' => 'Budi PO',
            'project_associate' => '',
        ])->assertStatus(422);
    }

    // 5. List Aduan & Detail Aduan (Normal & Negative)
    public function test_uat_praktisi_05_complaints_list_and_detail(): void
    {
        Storage::fake('local');
        $practitioner = User::factory()->practitioner()->create();
        Sanctum::actingAs($practitioner);

        // Negative List: empty when no complaints exist
        $this->getJson('/api/v1/complaints')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // Create complaints (one with valid file, one with missing file)
        $team = Team::create(['team_type' => 'internal']);
        $reporter = User::factory()->student()->create();
        $reported = User::factory()->student()->create();
        Storage::disk('local')->put('complaints/bukti_praktisi.pdf', '%PDF-1.4 OK');

        $cValid = Complaint::create([
            'reporter_id' => $reporter->id,
            'reported_id' => $reported->id,
            'team_id' => $team->id,
            'description' => 'Keluhan sprint lambat.',
            'evidence_file_path' => 'complaints/bukti_praktisi.pdf',
        ]);

        $cMissingFile = Complaint::create([
            'reporter_id' => $reporter->id,
            'reported_id' => $reported->id,
            'team_id' => $team->id,
            'description' => 'Keluhan file hilang.',
            'evidence_file_path' => 'complaints/missing.pdf',
        ]);

        // Normal: list & detail & evidence download
        $this->getJson('/api/v1/complaints')->assertStatus(200)->assertJsonCount(2, 'data');
        $this->getJson("/api/v1/complaints/{$cValid->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.description', 'Keluhan sprint lambat.')
            ->assertJsonPath('data.evidence_exists', true);
        $this->get("/api/v1/complaints/{$cValid->id}/evidence")->assertStatus(200);

        // Negative Detail: unavailable complaint or missing evidence -> 404
        $this->getJson('/api/v1/complaints/999999')->assertStatus(404);
        $this->get("/api/v1/complaints/{$cMissingFile->id}/evidence")->assertStatus(404);
    }
}

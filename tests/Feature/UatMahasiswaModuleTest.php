<?php

namespace Tests\Feature;

use App\Models\AppSetting;
use App\Models\Complaint;
use App\Models\Project;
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

class UatMahasiswaModuleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    // 1. Dashboard Mahasiswa (Normal & Negative)
    public function test_uat_mahasiswa_01_dashboard_with_and_without_team(): void
    {
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleFe = Role::where('code', 'FE')->firstOrFail();

        $student = User::factory()->student()->create(['name' => 'Andi Mahasiswa']);
        StudentProfile::create(['user_id' => $student->id, 'nim' => '22/500100/SV/21100', 'role_1_id' => $rolePm->id]);
        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'recommended_role_id' => $rolePm->id,
            'final_role_id' => $rolePm->id,
        ]);

        Sanctum::actingAs($student);

        // Negative: no team assigned yet
        $this->getJson('/api/v1/student/my-team')
            ->assertStatus(200)
            ->assertJsonPath('data.has_team', false)
            ->assertJsonPath('data.final_role.code', 'PM')
            ->assertJsonPath('data.team', null);

        // Normal: assigned to team with members & project
        $team = Team::create(['team_type' => 'internal']);
        $student->studentProfile->update(['team_id' => $team->id]);

        $teammate = User::factory()->student()->create(['name' => 'Budi Rekan']);
        StudentProfile::create(['user_id' => $teammate->id, 'nim' => '22/500101/SV/21101', 'team_id' => $team->id, 'role_1_id' => $roleFe->id]);

        $po = User::factory()->lecturer()->create(['name' => 'Dr. PO']);
        Project::create([
            'project_name' => 'Aplikasi PAD Pintar',
            'project_owner' => $po->id,
            'project_associate' => 'Diskominfo',
            'project_team' => $team->id,
        ]);

        $this->getJson('/api/v1/student/my-team')
            ->assertStatus(200)
            ->assertJsonPath('data.has_team', true)
            ->assertJsonPath('data.final_role.code', 'PM')
            ->assertJsonPath('data.team.project.name', 'Aplikasi PAD Pintar')
            ->assertJsonCount(2, 'data.team.members');
    }

    // 2. Profiling Mahasiswa - Role 2 Wajib (Normal & Negative)
    public function test_uat_mahasiswa_02_profiling_role_2_mandatory(): void
    {
        AppSetting::setValue('is_role_2_required', 'true');
        AppSetting::setValue('is_role_2_mandatory', 'true');

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleUiux = Role::where('code', 'UIUX')->firstOrFail();
        $skillId = Skill::where('role_id', $rolePm->id)->firstOrFail()->id;

        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);

        // Negative: missing Role 2 rejected with 422
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500200/SV/21200',
            'role_1_id' => $rolePm->id,
            'role_2_id' => null,
            'skill_ids' => [$skillId],
        ])->assertStatus(422)->assertJsonValidationErrors(['role_2_id']);

        // Normal: Role 1 + different Role 2 succeeds
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500200/SV/21200',
            'role_1_id' => $rolePm->id,
            'role_2_id' => $roleUiux->id,
            'skill_ids' => [$skillId],
            'portfolio_link' => 'https://github.com/student200',
        ])->assertStatus(200)->assertJsonPath('data.profile.role_2_id', $roleUiux->id);
    }

    // 3. Profiling Mahasiswa - Role 2 Opsional (Normal & Negative)
    public function test_uat_mahasiswa_03_profiling_role_2_optional(): void
    {
        AppSetting::setValue('is_role_2_required', 'false');
        AppSetting::setValue('is_role_2_mandatory', 'false');

        $roleFe = Role::where('code', 'FE')->firstOrFail();
        $skillId = Skill::where('role_id', $roleFe->id)->firstOrFail()->id;

        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);

        // Negative 1: missing Role 1 -> 422
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500300/SV/21300',
            'role_1_id' => null,
            'skill_ids' => [$skillId],
        ])->assertStatus(422)->assertJsonValidationErrors(['role_1_id']);

        // Negative 2: duplicate Role 1 and Role 2 -> 422
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500300/SV/21300',
            'role_1_id' => $roleFe->id,
            'role_2_id' => $roleFe->id,
            'skill_ids' => [$skillId],
        ])->assertStatus(422)->assertJsonValidationErrors(['role_2_id']);

        // Normal: 1 role without Role 2 succeeds
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500300/SV/21300',
            'role_1_id' => $roleFe->id,
            'role_2_id' => null,
            'skill_ids' => [$skillId],
        ])->assertStatus(200)->assertJsonPath('data.profile.role_2_id', null);
    }

    // 4. Profiling Mahasiswa - Anggota Tim Eksklusif (Normal & Negative)
    public function test_uat_mahasiswa_04_profiling_exclusive_bypass_student(): void
    {
        $roleBe = Role::where('code', 'BE')->firstOrFail();
        $roleFe = Role::where('code', 'FE')->firstOrFail();
        $skillId = Skill::where('role_id', $roleBe->id)->firstOrFail()->id;

        $student = User::factory()->student()->create();
        StudentProfile::create(['user_id' => $student->id, 'nim' => '22/500400/SV/21400', 'is_bypass' => true]);
        Sanctum::actingAs($student);

        $this->getJson('/api/v1/student/profiling-config')
            ->assertStatus(200)
            ->assertJsonPath('data.config.is_bypass', true)
            ->assertJsonPath('data.config.allow_role_2', false);

        // Negative: sending more than 1 role is rejected
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500400/SV/21400',
            'role_1_id' => $roleBe->id,
            'role_2_id' => $roleFe->id,
            'skill_ids' => [$skillId],
        ])->assertStatus(422)->assertJsonValidationErrors(['role_2_id']);

        // Normal: single role succeeds
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500400/SV/21400',
            'role_1_id' => $roleBe->id,
            'skill_ids' => [$skillId],
            'portfolio_link' => 'https://github.com/gemastik-be',
        ])->assertStatus(200)->assertJsonPath('data.profile.role_1_id', $roleBe->id);
    }

    // 5. Profiling Mahasiswa - Validasi Data (Normal & Negative)
    public function test_uat_mahasiswa_05_profiling_data_and_portfolio_validation(): void
    {
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $skillId = Skill::where('role_id', $rolePm->id)->firstOrFail()->id;

        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);

        // Negative 1: empty NIM
        $this->postJson('/api/v1/student/profile', [
            'nim' => '',
            'role_1_id' => $rolePm->id,
        ])->assertStatus(422)->assertJsonValidationErrors(['nim']);

        // Negative 2: invalid portfolio URL format
        $this->postJson('/api/v1/student/profile', [
            'nim' => '22/500500/SV/21500',
            'role_1_id' => $rolePm->id,
            'skill_ids' => [$skillId],
            'portfolio_link' => 'not-a-valid-url',
        ])->assertStatus(422)->assertJsonValidationErrors(['portfolio_link']);

        // Normal: complete required fields + valid URL
        $this->postJson('/api/v1/student/profile', [
            'name' => 'Mahasiswa Valid',
            'nim' => '22/500500/SV/21500',
            'role_1_id' => $rolePm->id,
            'skill_ids' => [$skillId],
            'portfolio_link' => 'https://github.com/valid-portfolio',
        ])->assertStatus(200)->assertJsonPath('data.profile.portfolio_link', 'https://github.com/valid-portfolio');
    }

    // 6. Informasi Tim (Normal & Negative)
    public function test_uat_mahasiswa_06_team_info_isolation(): void
    {
        $otherTeam = Team::create(['team_type' => 'internal']);
        $otherStudent = User::factory()->student()->create(['name' => 'Other Team Student']);
        StudentProfile::create(['user_id' => $otherStudent->id, 'nim' => '22/500601/SV/21601', 'team_id' => $otherTeam->id]);

        $student = User::factory()->student()->create(['name' => 'Lonely Student']);
        StudentProfile::create(['user_id' => $student->id, 'nim' => '22/500600/SV/21600', 'team_id' => null]);

        Sanctum::actingAs($student);

        // Negative: ungrouped student sees no team and cannot see other team's data
        $this->getJson('/api/v1/student/my-team')
            ->assertStatus(200)
            ->assertJsonPath('data.has_team', false)
            ->assertJsonPath('data.team', null);

        // Student cannot access admin/staff /api/v1/teams directly
        $this->getJson('/api/v1/teams')->assertStatus(403);
    }

    // 7. Complaint Box & Validasi Bukti (Normal & Negative)
    public function test_uat_mahasiswa_07_complaint_box_and_evidence_validation(): void
    {
        Storage::fake('local');
        $team = Team::create(['team_type' => 'internal']);

        $reporter = User::factory()->student()->create();
        StudentProfile::create(['user_id' => $reporter->id, 'nim' => '22/500700/SV/21700', 'team_id' => $team->id]);

        $reported = User::factory()->student()->create();
        StudentProfile::create(['user_id' => $reported->id, 'nim' => '22/500701/SV/21701', 'team_id' => $team->id]);

        Sanctum::actingAs($reporter);

        // Negative 1: missing description or evidence file
        $this->postJson('/api/v1/complaints', [
            'reported_id' => $reported->id,
            'description' => '',
        ])->assertStatus(422)->assertJsonValidationErrors(['description', 'evidence_file']);

        // Negative 2: unsupported file format (.exe / .txt)
        $badFile = UploadedFile::fake()->create('script.exe', 100, 'application/octet-stream');
        $this->postJson('/api/v1/complaints', [
            'reported_id' => $reported->id,
            'description' => 'Lampiran format tidak valid.',
            'evidence_file' => $badFile,
        ])->assertStatus(422)->assertJsonValidationErrors(['evidence_file']);

        // Normal: valid PNG/PDF evidence stores complaint and marks has_complaints on reported student
        $validEvidence = UploadedFile::fake()->create('bukti_sprint.pdf', 200, 'application/pdf');
        $res = $this->postJson('/api/v1/complaints', [
            'reported_id' => $reported->id,
            'description' => 'Anggota tidak hadir rapat mingguan.',
            'evidence_file' => $validEvidence,
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('data.reporter.id', $reporter->id)
            ->assertJsonPath('data.reported.id', $reported->id);

        $complaint = Complaint::firstOrFail();
        Storage::disk('local')->assertExists($complaint->evidence_file_path);

        // Reported student now flagged has_complaints = true in evaluation list
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);
        $evalRow = collect($this->getJson('/api/v1/evaluations?per_page=all')->json('data'))
            ->firstWhere('user_id', $reported->id);
        $this->assertTrue($evalRow['has_complaints']);
    }
}

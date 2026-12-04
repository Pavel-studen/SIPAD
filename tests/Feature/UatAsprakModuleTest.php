<?php

namespace Tests\Feature;

use App\Models\Complaint;
use App\Models\Project;
use App\Models\Role;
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

class UatAsprakModuleTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    // 1. Dashboard Asisten Praktikum (Normal & Negative)
    public function test_uat_asprak_01_dashboard_assigned_and_unassigned_teams(): void
    {
        $asprak1 = User::factory()->assistant()->create(['name' => 'Asprak Satu']);
        $asprak2 = User::factory()->assistant()->create(['name' => 'Asprak Dua']);

        $team2 = Team::create(['team_type' => 'internal', 'supervisor' => $asprak2->id]);

        // Negative: Asprak 1 has no supervised teams yet and must not see Asprak 2's team
        Sanctum::actingAs($asprak1);
        $this->getJson('/api/v1/teams')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // Normal: assign a team to Asprak 1 -> dashboard lists only their team
        $team1 = Team::create(['team_type' => 'internal', 'supervisor' => $asprak1->id]);
        $student = User::factory()->student()->create(['name' => 'Anggota Satu']);
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        StudentProfile::create(['user_id' => $student->id, 'nim' => '22/544444/SV/22444', 'team_id' => $team1->id, 'role_1_id' => $rolePm->id]);
        StudentRoleEvaluation::create(['user_id' => $student->id, 'final_role_id' => $rolePm->id]);

        $res = $this->getJson('/api/v1/teams')->assertStatus(200);
        $this->assertCount(1, $res->json('data'));
        $this->assertEquals($team1->id, $res->json('data.0.id'));
        $this->assertNotEquals($team2->id, $res->json('data.0.id'));
    }

    // 2. Detail Tim Bimbingan (Normal & Negative)
    public function test_uat_asprak_02_team_detail_access_control(): void
    {
        $asprak1 = User::factory()->assistant()->create();
        $asprak2 = User::factory()->assistant()->create();

        $myTeam = Team::create(['team_type' => 'internal', 'supervisor' => $asprak1->id]);
        $otherTeam = Team::create(['team_type' => 'internal', 'supervisor' => $asprak2->id]);
        $unassignedTeam = Team::create(['team_type' => 'internal', 'supervisor' => null]);

        $roleBe = Role::where('code', 'BE')->firstOrFail();
        $student = User::factory()->student()->create(['name' => 'Fajar BE']);
        StudentProfile::create(['user_id' => $student->id, 'nim' => '22/555555/SV/22555', 'team_id' => $myTeam->id, 'role_1_id' => $roleBe->id]);
        StudentRoleEvaluation::create(['user_id' => $student->id, 'final_role_id' => $roleBe->id]);

        $po = User::factory()->lecturer()->create(['name' => 'Dr. PO']);
        Project::create([
            'project_name' => 'SIPAD Mobile',
            'project_owner' => $po->id,
            'project_associate' => 'SV UGM',
            'project_team' => $myTeam->id,
        ]);

        Sanctum::actingAs($asprak1);

        // Normal: supervised team detail shows members, role, and project info
        $this->getJson("/api/v1/teams/{$myTeam->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.members.0.name', 'Fajar BE')
            ->assertJsonPath('data.members.0.role.code', 'BE')
            ->assertJsonPath('data.project.project_name', 'SIPAD Mobile');

        // Negative: other assistant's team and unassigned team are rejected (403)
        $this->getJson("/api/v1/teams/{$otherTeam->id}")->assertStatus(403);
        $this->getJson("/api/v1/teams/{$unassignedTeam->id}")->assertStatus(403);
    }

    // 3. Input/Edit Detail Proyek (Normal & Negative)
    public function test_uat_asprak_03_input_and_edit_project_validation_and_scope(): void
    {
        $asprak1 = User::factory()->assistant()->create();
        $asprak2 = User::factory()->assistant()->create();

        $myTeam = Team::create(['team_type' => 'internal', 'supervisor' => $asprak1->id]);
        $otherTeam = Team::create(['team_type' => 'internal', 'supervisor' => $asprak2->id]);
        $unassignedTeam = Team::create(['team_type' => 'internal', 'supervisor' => null]);

        Sanctum::actingAs($asprak1);

        // Negative 1: missing required fields rejected (422)
        $this->postJson("/api/v1/teams/{$myTeam->id}/project", [
            'project_name' => 'Proyek Kurang PO',
            'project_owner_name' => '',
            'project_associate' => 'Mitra A',
        ])->assertStatus(422);

        $this->postJson("/api/v1/teams/{$myTeam->id}/project", [
            'project_name' => 'Proyek Kurang Mitra',
            'project_owner_name' => 'PO A',
            'project_associate' => '',
        ])->assertStatus(422);

        // Negative 2: out-of-scope or unassigned team rejected (403)
        $this->postJson("/api/v1/teams/{$otherTeam->id}/project", [
            'project_name' => 'Illegal Edit',
            'project_owner_name' => 'PO',
            'project_associate' => 'Mitra',
        ])->assertStatus(403);

        $this->postJson("/api/v1/teams/{$unassignedTeam->id}/project", [
            'project_name' => 'Illegal Unassigned Edit',
            'project_owner_name' => 'PO',
            'project_associate' => 'Mitra',
        ])->assertStatus(403);

        // Normal: complete project info saved and updatable for supervised team
        $this->postJson("/api/v1/teams/{$myTeam->id}/project", [
            'project_name' => 'Aplikasi Monitoring Lab',
            'project_owner_name' => 'Ir. Hendra',
            'project_associate' => 'Lab RPL SV UGM',
        ])
            ->assertStatus(200)
            ->assertJsonPath('data.project_name', 'Aplikasi Monitoring Lab')
            ->assertJsonPath('data.owner_display_name', 'Ir. Hendra')
            ->assertJsonPath('data.project_associate', 'Lab RPL SV UGM');
    }

    // 4. Pengaduan Asisten Praktikum (Normal & Negative)
    public function test_uat_asprak_04_complaints_scope_and_evidence(): void
    {
        Storage::fake('local');
        $asprak1 = User::factory()->assistant()->create();
        $asprak2 = User::factory()->assistant()->create();

        $myTeam = Team::create(['team_type' => 'internal', 'supervisor' => $asprak1->id]);
        $otherTeam = Team::create(['team_type' => 'internal', 'supervisor' => $asprak2->id]);

        $s1 = User::factory()->student()->create(['name' => 'Pelapor 1']);
        $s2 = User::factory()->student()->create(['name' => 'Terlapor 1']);
        $s3 = User::factory()->student()->create(['name' => 'Pelapor Lain']);
        $s4 = User::factory()->student()->create(['name' => 'Terlapor Lain']);

        Storage::disk('local')->put('complaints/asprak_ok.pdf', '%PDF-1.4 OK');
        Storage::disk('local')->put('complaints/other_secret.pdf', '%PDF-1.4 SECRET');

        $myComplaint = Complaint::create([
            'reporter_id' => $s1->id,
            'reported_id' => $s2->id,
            'team_id' => $myTeam->id,
            'description' => 'Terlapor tidak mengerjakan modul backend.',
            'evidence_file_path' => 'complaints/asprak_ok.pdf',
        ]);

        $otherComplaint = Complaint::create([
            'reporter_id' => $s3->id,
            'reported_id' => $s4->id,
            'team_id' => $otherTeam->id,
            'description' => 'Rahasia tim asprak lain.',
            'evidence_file_path' => 'complaints/other_secret.pdf',
        ]);

        Sanctum::actingAs($asprak1);

        // Normal: sees only supervised team's complaint, detail, and evidence
        $this->getJson('/api/v1/complaints')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $myComplaint->id);

        $this->getJson("/api/v1/complaints/{$myComplaint->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.reporter.name', 'Pelapor 1')
            ->assertJsonPath('data.reported.name', 'Terlapor 1')
            ->assertJsonPath('data.description', 'Terlapor tidak mengerjakan modul backend.');

        $this->get("/api/v1/complaints/{$myComplaint->id}/evidence")->assertStatus(200);

        // Negative: cannot access complaint or evidence from another assistant's team (403)
        $this->getJson("/api/v1/complaints/{$otherComplaint->id}")->assertStatus(403);
        $this->get("/api/v1/complaints/{$otherComplaint->id}/evidence")->assertStatus(403);
    }
}

<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\StudentProfile;
use App\Models\StudentRoleEvaluation;
use App\Models\Team;
use App\Models\User;
use Database\Seeders\AppSettingSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CustomTeamAndFiveMemberSupportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    protected function makeStudent(string $name, string $nim, ?string $role1Code = null, ?string $role2Code = null, bool $locked = true): User
    {
        $student = User::factory()->student()->create(['name' => $name, 'status' => 'active']);
        $role1 = $role1Code ? Role::where('code', $role1Code)->firstOrFail() : null;
        $role2 = $role2Code ? Role::where('code', $role2Code)->firstOrFail() : null;

        StudentProfile::create([
            'user_id' => $student->id,
            'nim' => $nim,
            'is_bypass' => false,
            'role_1_id' => $role1?->id,
            'role_2_id' => $role2?->id,
        ]);

        if ($role1) {
            StudentRoleEvaluation::create([
                'user_id' => $student->id,
                'recommended_role_id' => $role1->id,
                'recommended_score' => 85.0,
                'final_role_id' => $role1->id,
                'is_locked' => $locked,
            ]);
        }

        return $student;
    }

    public function test_lecturer_admin_and_assistant_can_create_empty_and_populated_custom_teams(): void
    {
        $admin = User::factory()->admin()->create();
        $lecturer = User::factory()->lecturer()->create();
        $assistant = User::factory()->assistant()->create(['name' => 'Asprak Custom']);
        $practitioner = User::factory()->practitioner()->create();
        $studentOnly = User::factory()->student()->create();

        // Student & practitioner forbidden
        Sanctum::actingAs($studentOnly);
        $this->postJson('/api/v1/teams/custom', ['name' => 'Forbidden'])->assertStatus(403);
        Sanctum::actingAs($practitioner);
        $this->postJson('/api/v1/teams/custom', ['name' => 'Forbidden'])->assertStatus(403);

        // Lecturer creates an empty custom team from 0
        Sanctum::actingAs($lecturer);
        $emptyRes = $this->postJson('/api/v1/teams/custom', [
            'name' => 'Tim Kosong Alpha',
            'supervisor_id' => $assistant->id,
            'members' => [],
        ]);
        $emptyRes->assertStatus(201)
            ->assertJsonPath('data.is_custom', true)
            ->assertJsonPath('data.name', 'Tim Kosong Alpha')
            ->assertJsonPath('data.members_count', 0)
            ->assertJsonPath('data.supervisor.id', $assistant->id);

        // Admin creates custom team with initial members
        $m1 = $this->makeStudent('Budi PM', '22/500001/SV/21001', 'PM', 'FE');
        $m2 = $this->makeStudent('Siti UIUX', '22/500002/SV/21002', 'UIUX', null);
        Sanctum::actingAs($admin);
        $populatedRes = $this->postJson('/api/v1/teams/custom', [
            'name' => 'Tim Custom Beta',
            'members' => [
                ['user_id' => $m1->id],
                ['user_id' => $m2->id],
            ],
        ]);
        $populatedRes->assertStatus(201)
            ->assertJsonPath('data.is_custom', true)
            ->assertJsonPath('data.members_count', 2);

        // Assistant creates custom team and is automatically set as supervisor
        Sanctum::actingAs($assistant);
        $asprakRes = $this->postJson('/api/v1/teams/custom', [
            'name' => 'Tim Bimbingan Asprak',
        ]);
        $asprakRes->assertStatus(201)
            ->assertJsonPath('data.is_custom', true)
            ->assertJsonPath('data.supervisor.id', $assistant->id);
    }

    public function test_custom_teams_and_members_are_preserved_during_auto_group_and_reset_grouping(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $customPm = $this->makeStudent('Custom PM', '22/510001/SV/21001', 'PM', null);
        $customRes = $this->postJson('/api/v1/teams/custom', [
            'name' => 'Tim Custom Tetap',
            'members' => [['user_id' => $customPm->id]],
        ])->assertStatus(201);
        $customTeamId = (int) $customRes->json('data.id');

        // Regular students (4 roles) for auto-grouping
        $regPm = $this->makeStudent('Reg PM', '22/510002/SV/21002', 'PM');
        $regUiux = $this->makeStudent('Reg UIUX', '22/510003/SV/21003', 'UIUX');
        $regFe = $this->makeStudent('Reg FE', '22/510004/SV/21004', 'FE');
        $regBe = $this->makeStudent('Reg BE', '22/510005/SV/21005', 'BE');

        $autoRes = $this->postJson('/api/v1/teams/auto-group');
        $autoRes->assertStatus(200)
            ->assertJsonPath('data.teams_created_count', 1)
            ->assertJsonPath('data.students_grouped_count', 4);

        // Custom team still exists and customPm remains in customTeamId
        $this->assertDatabaseHas('teams', ['id' => $customTeamId, 'is_custom' => true]);
        $this->assertEquals($customTeamId, $customPm->fresh()->studentProfile->team_id);

        // Reset grouping must NOT delete custom team or unassign customPm
        $this->postJson('/api/v1/teams/reset-grouping')
            ->assertStatus(200)
            ->assertJsonPath('data.reset_teams_count', 1);

        $this->assertDatabaseHas('teams', ['id' => $customTeamId, 'is_custom' => true]);
        $this->assertEquals($customTeamId, $customPm->fresh()->studentProfile->team_id);
        $this->assertNull($regPm->fresh()->studentProfile->team_id);
        $this->assertNull($regUiux->fresh()->studentProfile->team_id);
        $this->assertNull($regFe->fresh()->studentProfile->team_id);
        $this->assertNull($regBe->fresh()->studentProfile->team_id);
    }

    public function test_available_students_endpoint_lists_only_unassigned_students_with_role_codes(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $team = Team::create(['team_type' => 'internal']);

        $assigned = $this->makeStudent('Sudah Tim', '22/520001/SV/21001', 'PM', 'FE');
        $assigned->studentProfile->update(['team_id' => $team->id]);

        $freeWithTwoRoles = $this->makeStudent('Andi Free', '22/520002/SV/21002', 'UIUX', 'FE');
        $freeOneRole = $this->makeStudent('Budi Free', '22/520003/SV/21003', 'BE', null);
        $freeNoProfile = User::factory()->student()->create(['name' => 'Cici Baru', 'status' => 'active']);

        Sanctum::actingAs($lecturer);

        $res = $this->getJson('/api/v1/teams/available-students');
        $res->assertStatus(200);

        $items = collect($res->json('data'));
        $this->assertFalse($items->contains('user_id', $assigned->id));

        $andi = $items->firstWhere('user_id', $freeWithTwoRoles->id);
        $this->assertNotNull($andi);
        $this->assertEquals('UIUX', $andi['role_1_code']);
        $this->assertEquals('FE', $andi['role_2_code']);
        $this->assertStringContainsString('Andi Free - 22/520002/SV/21002 (UIUX/FE)', $andi['display_label']);

        $budi = $items->firstWhere('user_id', $freeOneRole->id);
        $this->assertEquals('BE', $budi['role_1_code']);
        $this->assertEquals('-', $budi['role_2_code']);

        $cici = $items->firstWhere('user_id', $freeNoProfile->id);
        $this->assertNotNull($cici);
        $this->assertEquals('-', $cici['role_1_code']);
        $this->assertEquals('-', $cici['role_2_code']);
    }

    public function test_team_member_add_remove_and_five_member_non_pm_constraints(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $assistant = User::factory()->assistant()->create();
        $otherAssistant = User::factory()->assistant()->create();

        $pm = $this->makeStudent('PM Satu', '22/530001/SV/21001', 'PM');
        $uiux = $this->makeStudent('UIUX Satu', '22/530002/SV/21002', 'UIUX');
        $fe = $this->makeStudent('FE Satu', '22/530003/SV/21003', 'FE');
        $be = $this->makeStudent('BE Satu', '22/530004/SV/21004', 'BE');

        $fifthPm = $this->makeStudent('Calon PM Lima', '22/530005/SV/21005', 'PM');
        $fifthFe = $this->makeStudent('Calon FE Lima', '22/530006/SV/21006', 'FE');
        $sixthBe = $this->makeStudent('Calon BE Enam', '22/530007/SV/21007', 'BE');

        $team = Team::create([
            'team_type' => 'internal',
            'is_custom' => false,
            'supervisor' => $assistant->id,
        ]);

        StudentProfile::whereIn('user_id', [$pm->id, $uiux->id, $fe->id, $be->id])
            ->update(['team_id' => $team->id]);

        // Another assistant cannot modify unsupervised team
        Sanctum::actingAs($otherAssistant);
        $this->postJson("/api/v1/teams/{$team->id}/members", ['user_id' => $fifthFe->id])->assertStatus(403);
        $this->deleteJson("/api/v1/teams/{$team->id}/members/{$be->id}")->assertStatus(403);

        // Lecturer / supervising assistant cannot add 5th member with PM role
        Sanctum::actingAs($lecturer);
        $this->postJson("/api/v1/teams/{$team->id}/members", ['user_id' => $fifthPm->id])
            ->assertStatus(422);

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleFe = Role::where('code', 'FE')->firstOrFail();
        $this->postJson("/api/v1/teams/{$team->id}/members", [
            'user_id' => $fifthFe->id,
            'role_id' => $rolePm->id,
        ])->assertStatus(422);

        // Adding 5th member with non-PM role succeeds & team remains is_complete = true
        $addFifthRes = $this->postJson("/api/v1/teams/{$team->id}/members", [
            'user_id' => $fifthFe->id,
            'role_id' => $roleFe->id,
        ]);
        $addFifthRes->assertStatus(200)
            ->assertJsonPath('data.members_count', 5)
            ->assertJsonPath('data.is_complete', true);

        // Adding 6th member is rejected
        $this->postJson("/api/v1/teams/{$team->id}/members", ['user_id' => $sixthBe->id])
            ->assertStatus(422);

        // Removing a member works and makes slot available again
        $removeRes = $this->deleteJson("/api/v1/teams/{$team->id}/members/{$fifthFe->id}");
        $removeRes->assertStatus(200)
            ->assertJsonPath('data.members_count', 4)
            ->assertJsonPath('data.is_complete', true);
        $this->assertNull($fifthFe->fresh()->studentProfile->team_id);

        // Supervising assistant can also add/remove on their supervised team
        Sanctum::actingAs($assistant);
        $this->postJson("/api/v1/teams/{$team->id}/members", ['user_id' => $sixthBe->id])
            ->assertStatus(200)
            ->assertJsonPath('data.members_count', 5);
    }
}

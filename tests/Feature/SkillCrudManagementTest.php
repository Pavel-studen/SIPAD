<?php

namespace Tests\Feature;

use App\Models\Role;
use App\Models\Skill;
use App\Models\User;
use Database\Seeders\AppSettingSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SkillCrudManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    public function test_non_lecturer_admin_roles_cannot_manage_skills(): void
    {
        foreach ([
            User::factory()->student()->create(),
            User::factory()->assistant()->create(),
            User::factory()->practitioner()->create(),
        ] as $user) {
            Sanctum::actingAs($user);
            $this->getJson('/api/v1/skills')->assertStatus(403);
            $this->postJson('/api/v1/skills', ['role_code' => 'FE', 'name' => 'Svelte'])->assertStatus(403);
        }
    }

    public function test_lecturer_and_admin_can_list_create_update_move_role_and_delete_skills(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $feRole = Role::where('code', 'FE')->firstOrFail();
        $beRole = Role::where('code', 'BE')->firstOrFail();

        Sanctum::actingAs($lecturer);

        // List skills filtered by role_code
        $listRes = $this->getJson('/api/v1/skills?role_code=FE');
        $listRes->assertStatus(200);
        $this->assertGreaterThan(0, count($listRes->json('data')));

        // Create skill
        $createRes = $this->postJson('/api/v1/skills', [
            'role_id' => $feRole->id,
            'name' => 'Next.js App Router',
        ]);
        $createRes->assertStatus(201)
            ->assertJsonPath('data.name', 'Next.js App Router')
            ->assertJsonPath('data.role_id', $feRole->id);
        $skillId = (int) $createRes->json('data.id');

        // Reject case-insensitive duplicate within same role
        $this->postJson('/api/v1/skills', [
            'role_id' => $feRole->id,
            'name' => 'next.js app router',
        ])->assertStatus(422);

        // Update name and move role from FE to BE
        $updateRes = $this->putJson("/api/v1/skills/{$skillId}", [
            'name' => 'GraphQL & Apollo Server',
            'role_id' => $beRole->id,
        ]);
        $updateRes->assertStatus(200)
            ->assertJsonPath('data.name', 'GraphQL & Apollo Server')
            ->assertJsonPath('data.role_id', $beRole->id);

        $this->assertDatabaseHas('skills', [
            'id' => $skillId,
            'role_id' => $beRole->id,
            'name' => 'GraphQL & Apollo Server',
        ]);

        // Delete skill
        $this->deleteJson("/api/v1/skills/{$skillId}")->assertStatus(200);
        $this->assertNull(Skill::find($skillId));
    }

    public function test_web_routes_for_skills_and_audit_logs_render_expected_sections(): void
    {
        $this->get('/dosen/skills')->assertStatus(200)->assertSee('initialSection: "dosen-skills"', false);
        $this->get('/dosen/skillset')->assertStatus(200)->assertSee('initialSection: "dosen-skills"', false);
        $this->get('/dosen/audit-log')->assertStatus(200)->assertSee('initialSection: "dosen-audit-logs"', false);
        $this->get('/master-admin/audit-log')->assertStatus(200)->assertSee('initialSection: "dosen-audit-logs"', false);
    }
}

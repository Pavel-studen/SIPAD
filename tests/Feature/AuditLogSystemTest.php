<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Role;
use App\Models\StudentProfile;
use App\Models\Team;
use App\Models\User;
use Database\Seeders\AppSettingSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AuditLogSystemTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    public function test_subordinate_staff_and_students_cannot_access_audit_logs(): void
    {
        foreach ([
            User::factory()->student()->create(),
            User::factory()->assistant()->create(),
            User::factory()->practitioner()->create(),
        ] as $user) {
            Sanctum::actingAs($user);
            $this->getJson('/api/v1/audit-logs')->assertStatus(403);
        }
    }

    public function test_actions_are_logged_and_visibility_enforces_strict_role_hierarchy(): void
    {
        $admin = User::factory()->admin()->create(['name' => 'Master Admin Satu']);
        $lecturer = User::factory()->lecturer()->create(['name' => 'Dosen Pengampu Satu']);
        $practitioner = User::factory()->practitioner()->create(['name' => 'Praktisi Industri Satu']);
        $assistant = User::factory()->assistant()->create(['name' => 'Asisten Lab Satu']);

        $student = User::factory()->student()->create(['name' => 'Mahasiswa Audit']);
        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $team = Team::create([
            'team_type' => 'internal',
            'supervisor' => $assistant->id,
        ]);
        StudentProfile::create([
            'user_id' => $student->id,
            'nim' => '22/540001/SV/21001',
            'role_1_id' => $rolePm->id,
            'team_id' => $team->id,
        ]);

        // 1. Admin action (level 4)
        Sanctum::actingAs($admin);
        $this->postJson('/api/v1/admin/lecturers', [
            'name' => 'Dosen Baru',
            'email' => 'dosen.baru@mail.ugm.ac.id',
            'role' => 'lecturer',
        ])->assertStatus(201);

        // 2. Lecturer action (level 3)
        Sanctum::actingAs($lecturer);
        $this->putJson('/api/v1/settings', [
            'academic_year' => '2026/2027',
        ])->assertStatus(200);

        // 3. Practitioner action (level 2)
        Sanctum::actingAs($practitioner);
        $this->postJson("/api/v1/evaluations/{$student->id}/verify", [
            'note' => 'Verified by practitioner',
        ])->assertStatus(200);

        // 4. Assistant action (level 1)
        Sanctum::actingAs($assistant);
        $this->postJson("/api/v1/teams/{$team->id}/project", [
            'project_name' => 'Audit Log Project',
            'project_owner_name' => 'Ir. Pemilik',
            'project_associate' => 'PT Mitra Audit',
        ])->assertStatus(200);

        $adminLog = AuditLog::where('actor_role', UserRole::Admin->value)->firstOrFail();
        $lecturerLog = AuditLog::where('actor_role', UserRole::Lecturer->value)->firstOrFail();
        $practitionerLog = AuditLog::where('actor_role', UserRole::Practitioner->value)->firstOrFail();
        $assistantLog = AuditLog::where('actor_role', UserRole::Assistant->value)->firstOrFail();

        // Lecturer (level 3) MUST ONLY see Practitioner (2) & Assistant (1) logs
        Sanctum::actingAs($lecturer);
        $lecturerView = $this->getJson('/api/v1/audit-logs')->assertStatus(200);
        $lecturerLogIds = collect($lecturerView->json('data'))->pluck('id')->all();

        $this->assertContains($practitionerLog->id, $lecturerLogIds);
        $this->assertContains($assistantLog->id, $lecturerLogIds);
        $this->assertNotContains($lecturerLog->id, $lecturerLogIds);
        $this->assertNotContains($adminLog->id, $lecturerLogIds);

        // Lecturer direct detail access to same-level or higher-level log returns 403
        $this->getJson("/api/v1/audit-logs/{$lecturerLog->id}")->assertStatus(403);
        $this->getJson("/api/v1/audit-logs/{$adminLog->id}")->assertStatus(403);
        $this->getJson("/api/v1/audit-logs/{$practitionerLog->id}")->assertStatus(200);

        // Master Admin (level 4) MUST ONLY see Lecturer (3), Practitioner (2), & Assistant (1) logs — never Admin (4)
        Sanctum::actingAs($admin);
        $adminView = $this->getJson('/api/v1/audit-logs')->assertStatus(200);
        $adminLogIds = collect($adminView->json('data'))->pluck('id')->all();

        $this->assertContains($lecturerLog->id, $adminLogIds);
        $this->assertContains($practitionerLog->id, $adminLogIds);
        $this->assertContains($assistantLog->id, $adminLogIds);
        $this->assertNotContains($adminLog->id, $adminLogIds);

        // Admin direct detail access to Admin-level log returns 403
        $this->getJson("/api/v1/audit-logs/{$adminLog->id}")->assertStatus(403);
        $this->getJson("/api/v1/audit-logs/{$lecturerLog->id}")->assertStatus(200);

        // Edge case: Assistant action targeting an Admin/Lecturer user is hidden from Lecturer
        $assistantTargetingLecturer = AuditLog::create([
            'actor_id' => $assistant->id,
            'actor_name' => $assistant->name,
            'actor_email' => $assistant->email,
            'actor_role' => UserRole::Assistant->value,
            'actor_role_level' => UserRole::Assistant->hierarchyLevel(),
            'action' => 'test.target_check',
            'module' => 'user',
            'description' => 'Target level check',
            'target_user_id' => $lecturer->id,
            'target_user_name' => $lecturer->name,
            'target_user_role' => UserRole::Lecturer->value,
            'target_user_role_level' => UserRole::Lecturer->hierarchyLevel(),
        ]);

        Sanctum::actingAs($lecturer);
        $this->getJson("/api/v1/audit-logs/{$assistantTargetingLecturer->id}")->assertStatus(403);

        Sanctum::actingAs($admin);
        $this->getJson("/api/v1/audit-logs/{$assistantTargetingLecturer->id}")->assertStatus(200);
    }
}

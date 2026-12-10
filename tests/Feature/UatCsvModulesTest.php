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

class UatCsvModulesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RoleSeeder::class);
        $this->seed(AppSettingSeeder::class);
    }

    public function test_module_b1_configuration_and_profiling_outside_registration_schedule(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $student = User::factory()->student()->create();
        $rolePm = Role::where('code', 'PM')->firstOrFail();

        Sanctum::actingAs($lecturer);

        // Set future registration window -> outside schedule for today
        $futureStart = now()->addDays(5)->toDateString();
        $futureEnd = now()->addDays(15)->toDateString();
        $releaseIso = now()->addDays(20)->toDateString();

        $this->putJson('/api/v1/settings', [
            'registration_timeline' => "{$futureStart} s/d {$futureEnd}",
            'is_role_2_required' => true,
            'settings' => [
                'registration_start_date' => $futureStart,
                'registration_end_date' => $futureEnd,
                'team_release_date' => $releaseIso,
                'team_release_date_iso' => $releaseIso,
            ],
        ])->assertStatus(200);

        // Student checks config and attempts profiling before start date -> blocked (422)
        Sanctum::actingAs($student);
        $this->getJson('/api/v1/student/profiling-config')
            ->assertStatus(200)
            ->assertJsonPath('data.config.is_registration_open', false)
            ->assertJsonPath('data.config.registration_window_status', 'not_started');

        $this->postJson('/api/v1/student/profile', [
            'nim' => '21/471001/SV/19001',
            'role_1_id' => $rolePm->id,
        ])->assertStatus(422);

        // Past registration window -> also blocked (422)
        Sanctum::actingAs($lecturer);
        $pastStart = now()->subDays(15)->toDateString();
        $pastEnd = now()->subDays(5)->toDateString();
        $this->putJson('/api/v1/settings', [
            'registration_timeline' => "{$pastStart} s/d {$pastEnd}",
            'settings' => [
                'registration_start_date' => $pastStart,
                'registration_end_date' => $pastEnd,
            ],
        ])->assertStatus(200);

        Sanctum::actingAs($student);
        $this->getJson('/api/v1/student/profiling-config')
            ->assertStatus(200)
            ->assertJsonPath('data.config.is_registration_open', false)
            ->assertJsonPath('data.config.registration_window_status', 'ended');

        $this->postJson('/api/v1/student/profile', [
            'nim' => '21/471001/SV/19001',
            'role_1_id' => $rolePm->id,
        ])->assertStatus(422);

        // Closed status -> blocked (422)
        Sanctum::actingAs($lecturer);
        $activeStart = now()->subDays(1)->toDateString();
        $activeEnd = now()->addDays(5)->toDateString();
        $this->putJson('/api/v1/settings', [
            'registration_status' => 'closed',
            'settings' => [
                'registration_start_date' => $activeStart,
                'registration_end_date' => $activeEnd,
            ],
        ])->assertStatus(200);

        Sanctum::actingAs($student);
        $this->getJson('/api/v1/student/profiling-config')
            ->assertStatus(200)
            ->assertJsonPath('data.config.is_registration_open', false)
            ->assertJsonPath('data.config.registration_window_status', 'closed');

        // Active open window -> allowed (200)
        Sanctum::actingAs($lecturer);
        $this->putJson('/api/v1/settings', [
            'registration_status' => 'open',
            'is_role_2_required' => false,
        ])->assertStatus(200);

        Sanctum::actingAs($student);
        $this->getJson('/api/v1/student/profiling-config')
            ->assertStatus(200)
            ->assertJsonPath('data.config.is_registration_open', true);

        $this->postJson('/api/v1/student/profile', [
            'nim' => '21/471001/SV/19001',
            'role_1_id' => $rolePm->id,
        ])->assertStatus(200);
    }

    public function test_module_b2_kelola_skillset_role_crud_search_and_profiling_sync(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $student = User::factory()->student()->create();
        $roleFe = Role::where('code', 'FE')->firstOrFail();

        Sanctum::actingAs($lecturer);

        // Negative: empty skill name rejected (422)
        $beforeCount = Skill::where('role_id', $roleFe->id)->count();
        $this->postJson('/api/v1/skills', [
            'role_id' => $roleFe->id,
            'name' => '   ',
        ])->assertStatus(422);
        $this->assertEquals($beforeCount, Skill::where('role_id', $roleFe->id)->count());

        // Normal: add and edit skillset
        $created = $this->postJson('/api/v1/skills', [
            'role_id' => $roleFe->id,
            'name' => 'Next.js App Router',
        ])->assertStatus(201);
        $skillId = $created->json('data.id');

        $this->patchJson("/api/v1/skills/{$skillId}", [
            'name' => 'Next.js 15 App Router',
        ])->assertStatus(200);

        // Search non-existent skill -> empty list
        $this->getJson("/api/v1/skills?role_id={$roleFe->id}&search=TIDAK_ADA_SKILL_XYZ")
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // Reflected in student profiling config
        Sanctum::actingAs($student);
        $configRes = $this->getJson('/api/v1/student/profiling-config')->assertStatus(200);
        $feRolePayload = collect($configRes->json('data.roles'))->firstWhere('code', 'FE');
        $feSkillNames = collect($feRolePayload['skills'])->pluck('name')->all();
        $this->assertContains('Next.js 15 App Router', $feSkillNames);
    }

    public function test_module_f_scoring_engine_formula_and_override_without_new_role(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $practitioner = User::factory()->practitioner()->create();
        $student = User::factory()->student()->create(['name' => 'Uji Scoring']);

        // Create two dedicated test roles with 4 skills each for exact formula check:
        // Role 1 with 2/4 checked -> (2/4)*70 + 30 = 65.0
        // Role 2 with 2/4 checked -> (2/4)*70 + 15 = 50.0
        $role1 = Role::where('code', 'PM')->firstOrFail();
        $role2 = Role::where('code', 'BE')->firstOrFail();
        $role3 = Role::where('code', 'FE')->firstOrFail();

        Skill::whereIn('role_id', [$role1->id, $role2->id])->delete();
        $r1Skills = collect(range(1, 4))->map(fn ($i) => Skill::create(['role_id' => $role1->id, 'name' => "PM Skill {$i}"]));
        $r2Skills = collect(range(1, 4))->map(fn ($i) => Skill::create(['role_id' => $role2->id, 'name' => "BE Skill {$i}"]));

        Sanctum::actingAs($student);
        $profileRes = $this->postJson('/api/v1/student/profile', [
            'nim' => '21/471099/SV/19099',
            'role_1_id' => $role1->id,
            'role_2_id' => $role2->id,
            'skill_ids' => [
                $r1Skills[0]->id,
                $r1Skills[1]->id,
                $r2Skills[0]->id,
                $r2Skills[1]->id,
            ],
            'portfolio_link' => 'https://github.com/uji-scoring',
        ])->assertStatus(200);

        $this->assertEquals(65.0, (float) $profileRes->json('data.evaluation.score_role_1'));
        $this->assertEquals(50.0, (float) $profileRes->json('data.evaluation.score_role_2'));
        $this->assertEquals($role1->id, $profileRes->json('data.evaluation.recommended_role_id'));

        // Praktisi saves note (visible to Dosen) and tries empty note (422)
        Sanctum::actingAs($practitioner);
        $this->patchJson("/api/v1/evaluations/{$student->id}/note", ['note' => '   '])->assertStatus(422);
        $this->patchJson("/api/v1/evaluations/{$student->id}/note", ['note' => 'Cocok di FE berdasarkan portofolio'])->assertStatus(200);

        Sanctum::actingAs($lecturer);
        $this->getJson("/api/v1/evaluations/{$student->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.evaluation.evaluation_note', 'Cocok di FE berdasarkan portofolio')
            ->assertJsonPath('data.evaluation.score_role_1', 65)
            ->assertJsonPath('data.evaluation.score_role_2', 50);

        // Negative: override without choosing a DIFFERENT final role -> rejected (422) and is_overridden stays false
        $this->patchJson("/api/v1/evaluations/{$student->id}/override", [
            'final_role_id' => $role1->id,
        ])->assertStatus(422);

        $this->assertDatabaseHas('student_role_evaluations', [
            'user_id' => $student->id,
            'final_role_id' => $role1->id,
            'is_overridden' => false,
        ]);

        // Normal: override with a new role -> succeeds and sets is_overridden = true
        $this->patchJson("/api/v1/evaluations/{$student->id}/override", [
            'final_role_id' => $role3->id,
        ])->assertStatus(200)
            ->assertJsonPath('data.final_role.code', 'FE')
            ->assertJsonPath('data.is_overridden', true);
    }

    public function test_module_i2_asprak_pengaduan_routes_and_list_aduan(): void
    {
        $asprak = User::factory()->assistant()->create();
        $otherAsprak = User::factory()->assistant()->create();
        $reporter = User::factory()->student()->create();
        $reported = User::factory()->student()->create(['name' => 'Terlapor Tim A']);
        StudentProfile::create(['user_id' => $reported->id, 'nim' => '21/471555/SV/19555']);

        $team = Team::create(['team_type' => 'internal', 'supervisor' => $asprak->id]);
        StudentProfile::updateOrCreate(['user_id' => $reporter->id], ['nim' => '21/471554/SV/19554', 'team_id' => $team->id]);
        StudentProfile::where('user_id', $reported->id)->update(['team_id' => $team->id]);

        // Web routes for Pengaduan list
        $this->get('/asisten/pengaduan')->assertStatus(200)->assertSee('asprak-complaints');
        $this->get('/dosen/pengaduan')->assertStatus(200)->assertSee('dosen-complaints');
        $this->get('/praktisi/pengaduan')->assertStatus(200)->assertSee('practitioner-complaints');

        // Empty complaints state first
        Sanctum::actingAs($asprak);
        $this->getJson('/api/v1/complaints')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');

        // Create complaint in Asprak's supervised team
        Storage::fake('local');
        Sanctum::actingAs($reporter);
        $this->post('/api/v1/complaints', [
            'reported_id' => $reported->id,
            'description' => 'Tidak mengerjakan modul backend sesuai kesepakatan sprint.',
            'evidence_file' => UploadedFile::fake()->create('bukti.pdf', 120, 'application/pdf'),
        ])->assertStatus(201);

        // Supervised Asprak sees it in List Aduan & detail
        Sanctum::actingAs($asprak);
        $listRes = $this->getJson('/api/v1/complaints')->assertStatus(200);
        $listRes->assertJsonCount(1, 'data');
        $complaintId = $listRes->json('data.0.id');

        $this->getJson("/api/v1/complaints/{$complaintId}")
            ->assertStatus(200)
            ->assertJsonPath('data.reported.name', 'Terlapor Tim A');

        // Unrelated Asprak gets empty List Aduan
        Sanctum::actingAs($otherAsprak);
        $this->getJson('/api/v1/complaints')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');
    }

    public function test_module_j_archival_filter_bulk_select_all_and_failure_preserves_state(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        $s2022a = User::factory()->student()->create(['status' => 'active']);
        $s2022b = User::factory()->student()->create(['status' => 'active']);
        $s2023 = User::factory()->student()->create(['status' => 'active']);
        StudentProfile::create(['user_id' => $s2022a->id, 'nim' => '22/500001/SV/21001']);
        StudentProfile::create(['user_id' => $s2022b->id, 'nim' => '22/500002/SV/21002']);
        StudentProfile::create(['user_id' => $s2023->id, 'nim' => '23/500003/SV/22003']);

        Sanctum::actingAs($lecturer);

        $filtered = $this->getJson('/api/v1/students/archivable?angkatan=2022')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');

        $ids = collect($filtered->json('data'))->pluck('user_id')->all();

        // Bulk archive (simulating Select All for filtered year)
        $this->postJson('/api/v1/students/archive', ['user_ids' => $ids])
            ->assertStatus(200)
            ->assertJsonPath('data.archived_count', 2);

        $this->assertDatabaseHas('users', ['id' => $s2022a->id, 'status' => 'archived']);
        $this->assertDatabaseHas('users', ['id' => $s2022b->id, 'status' => 'archived']);
        $this->assertDatabaseHas('users', ['id' => $s2023->id, 'status' => 'active']);

        // Active archivable list excludes archived students
        $this->getJson('/api/v1/students/archivable')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.user_id', $s2023->id);

        // Negative: invalid mixed ID fails transactionally and leaves remaining active student untouched
        $this->postJson('/api/v1/students/archive', ['user_ids' => [$s2023->id, 999999]])
            ->assertStatus(422);

        $this->assertDatabaseHas('users', ['id' => $s2023->id, 'status' => 'active']);
    }
}

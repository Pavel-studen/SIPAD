<?php

namespace Tests\Feature;

use App\Models\AppSetting;
use App\Models\Role;
use App\Models\StudentProfile;
use App\Models\StudentRoleEvaluation;
use App\Models\Team;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class UserManagementWhitelistTest extends TestCase
{
    use RefreshDatabase;

    /**
     * 1. POST /api/admin/lecturers tests
     */
    public function test_initiate_lecturers_unauthenticated_returns_401(): void
    {
        $response = $this->postJson('/api/admin/lecturers', [
            'email' => 'dosen@ugm.ac.id',
        ]);

        $response->assertStatus(401);
    }

    public function test_initiate_lecturers_forbidden_for_non_admin_users(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $response = $this->postJson('/api/admin/lecturers', [
            'email' => 'dosen2@ugm.ac.id',
        ]);

        $response->assertStatus(403);
    }

    public function test_master_admin_can_initiate_lecturers_single_and_bulk(): void
    {
        $admin = User::factory()->admin()->create();
        Sanctum::actingAs($admin);

        // Single initiation
        $responseSingle = $this->postJson('/api/admin/lecturers', [
            'email' => 'dinar@ugm.ac.id',
            'name' => 'Ir. Dinar Nugroho Pratomo, S.Kom., M.IM., M.Cs.',
            'role' => 'admin',
        ]);

        $responseSingle->assertStatus(201)
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'email' => 'dinar@ugm.ac.id',
                    'user_role' => 'admin',
                    'status' => 'active',
                ],
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'dinar@ugm.ac.id',
            'user_role' => 'admin',
        ]);

        // Bulk initiation
        $responseBulk = $this->postJson('/api/admin/lecturers', [
            'lecturers' => [
                ['email' => 'iwan@ugm.ac.id', 'name' => 'Ahmad Iwan Fadli, S.Kom., M.Eng.', 'role' => 'lecturer'],
                ['email' => 'dosen3@ugm.ac.id', 'name' => 'Dosen Tiga', 'role' => 'admin'],
            ],
        ]);

        $responseBulk->assertStatus(201);
        $this->assertDatabaseHas('users', ['email' => 'iwan@ugm.ac.id', 'user_role' => 'lecturer']);
        $this->assertDatabaseHas('users', ['email' => 'dosen3@ugm.ac.id', 'user_role' => 'admin']);
    }

    /**
     * 2. GET /api/users tests
     */
    public function test_get_users_unauthenticated_returns_401(): void
    {
        $response = $this->getJson('/api/users');

        $response->assertStatus(401);
    }

    public function test_get_users_forbidden_for_students(): void
    {
        $student = User::factory()->student()->create();
        Sanctum::actingAs($student);

        $response = $this->getJson('/api/users');

        $response->assertStatus(403);
    }

    public function test_dosen_and_master_admin_can_get_users_with_filters(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        User::factory()->student()->create([
            'name' => 'Budi Susanto',
            'email' => 'budi@mail.ugm.ac.id',
            'status' => 'active',
        ]);

        User::factory()->assistant()->create([
            'name' => 'Siti Asprak',
            'email' => 'siti@mail.ugm.ac.id',
            'status' => 'archived',
        ]);

        // Filter role
        $responseRole = $this->getJson('/api/users?user_role=mahasiswa');
        $responseRole->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'meta' => [
                    'total' => 1,
                ],
            ]);

        // Filter status
        $responseStatus = $this->getJson('/api/users?status=archived');
        $responseStatus->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'meta' => [
                    'total' => 1,
                ],
            ]);

        // Search by name
        $responseSearch = $this->getJson('/api/users?search=Budi');
        $responseSearch->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'meta' => [
                    'total' => 1,
                ],
            ]);
    }

    /**
     * 3. POST /api/users/whitelist tests
     */
    public function test_store_whitelist_typing_manual(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        // Single typing input
        $response = $this->postJson('/api/users/whitelist', [
            'email' => 'mahasiswa_krs@mail.ugm.ac.id',
            'name' => 'Mahasiswa Baru',
            'user_role' => 'mahasiswa',
            'nim' => '24/533333/SV/25000',
            'is_bypass' => false,
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'email' => 'mahasiswa_krs@mail.ugm.ac.id',
                    'user_role' => 'student',
                    'student_profile' => [
                        'nim' => '24/533333/SV/25000',
                        'is_bypass' => false,
                    ],
                ],
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'mahasiswa_krs@mail.ugm.ac.id',
            'user_role' => 'student',
        ]);

        $this->assertDatabaseHas('student_profiles', [
            'nim' => '24/533333/SV/25000',
            'is_bypass' => 0,
        ]);

        // Reject invalid NIM format
        $invalidNimResponse = $this->postJson('/api/users/whitelist', [
            'email' => 'invalid_nim@mail.ugm.ac.id',
            'user_role' => 'mahasiswa',
            'nim' => '24-533333-SV-25000',
        ]);

        $invalidNimResponse->assertStatus(422)
            ->assertJsonValidationErrors(['nim']);
    }

    /**
     * 4. POST /api/users/whitelist/import tests (Maatwebsite/Laravel-Excel)
     */
    public function test_import_krs_whitelist_csv(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $csvContent = "email,nim,name\n"
            ."krs1@mail.ugm.ac.id,23/500001/SV/10001,KRS Student One\n"
            ."krs2@mail.ugm.ac.id,23/500002/SV/10002,KRS Student Two\n"
            ."krs3@mail.ugm.ac.id,23/500003/SV/10003,KRS Student Three\n"
            ."krs_bad_nim@mail.ugm.ac.id,INVALID-NIM,KRS Bad NIM\n";

        $file = UploadedFile::fake()->createWithContent('daftar_krs.csv', $csvContent);

        $response = $this->postJson('/api/users/whitelist/import', [
            'file' => $file,
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'status' => 'success',
                'total_imported' => 3,
            ])
            ->assertJsonCount(1, 'errors');

        $this->assertDatabaseHas('users', ['email' => 'krs1@mail.ugm.ac.id', 'user_role' => 'student']);
        $this->assertDatabaseHas('users', ['email' => 'krs2@mail.ugm.ac.id', 'user_role' => 'student']);
        $this->assertDatabaseHas('users', ['email' => 'krs3@mail.ugm.ac.id', 'user_role' => 'student']);
        $this->assertDatabaseMissing('users', ['email' => 'krs_bad_nim@mail.ugm.ac.id']);

        $this->assertDatabaseHas('student_profiles', ['nim' => '23/500001/SV/10001', 'is_bypass' => 0]);
        $this->assertDatabaseHas('student_profiles', ['nim' => '23/500002/SV/10002', 'is_bypass' => 0]);
        $this->assertDatabaseHas('student_profiles', ['nim' => '23/500003/SV/10003', 'is_bypass' => 0]);
    }

    public function test_import_krs_whitelist_supports_optional_user_role_and_student_final_role_id(): void
    {
        $this->seed(RoleSeeder::class);

        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleFe = Role::where('code', 'FE')->firstOrFail();

        // Pre-existing student with role_1_id and final_role_id to ensure blank optional columns do not overwrite them
        $existingStudent = User::factory()->student()->create([
            'email' => 'existing.student@mail.ugm.ac.id',
            'name' => 'Existing Student',
        ]);
        StudentProfile::create([
            'user_id' => $existingStudent->id,
            'nim' => '23/500099/SV/10099',
            'is_bypass' => false,
            'role_1_id' => $rolePm->id,
        ]);
        StudentRoleEvaluation::create([
            'user_id' => $existingStudent->id,
            'final_role_id' => $rolePm->id,
            'updated_by' => $lecturer->id,
        ]);

        $csvContent = "email,nim,name,user_role,student_final_role_id\n"
            ."mhs.role1@mail.ugm.ac.id,23/500101/SV/10101,Mahasiswa Role Satu,student,{$rolePm->id}\n"
            ."mhs.role2@mail.ugm.ac.id,23/500102/SV/10102,Mahasiswa Default Role,,{$roleFe->id}\n"
            ."mhs.empty@mail.ugm.ac.id,23/500103/SV/10103,Mahasiswa Kosong Opsional,,\n"
            ."existing.student@mail.ugm.ac.id,23/500099/SV/10099,Existing Student Updated,,\n"
            ."staff.admin@mail.ugm.ac.id,,Admin Baru,admin,\n"
            ."staff.dosen@mail.ugm.ac.id,,Dosen Alias,dosen,\n"
            ."staff.asprak@mail.ugm.ac.id,,Asprak Baru,assistant,\n"
            ."staff.praktisi@mail.ugm.ac.id,,Praktisi Baru,practitioner,\n"
            ."bad.userrole@mail.ugm.ac.id,23/500104/SV/10104,Invalid User Role,superadmin,\n"
            ."bad.roletext@mail.ugm.ac.id,23/500105/SV/10105,Non Numeric Final Role,student,PM\n"
            ."bad.rolezero@mail.ugm.ac.id,23/500106/SV/10106,Zero Final Role,student,0\n"
            ."bad.rolemissing@mail.ugm.ac.id,23/500107/SV/10107,Missing Final Role,student,999\n"
            ."bad.nonstudentrole@mail.ugm.ac.id,,Admin With Final Role,admin,{$rolePm->id}\n";

        $file = UploadedFile::fake()->createWithContent('daftar_krs_extended.csv', $csvContent);

        $response = $this->postJson('/api/users/whitelist/import', [
            'file' => $file,
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'status' => 'success',
                'total_imported' => 8,
            ])
            ->assertJsonCount(5, 'errors');

        // 1. Student with explicit user_role=student and valid student_final_role_id
        $mhs1 = User::where('email', 'mhs.role1@mail.ugm.ac.id')->firstOrFail();
        $this->assertSame('student', $mhs1->user_role->value);
        $this->assertDatabaseHas('student_profiles', [
            'user_id' => $mhs1->id,
            'nim' => '23/500101/SV/10101',
            'role_1_id' => $rolePm->id,
        ]);
        $this->assertDatabaseHas('student_role_evaluations', [
            'user_id' => $mhs1->id,
            'final_role_id' => $rolePm->id,
            'updated_by' => $lecturer->id,
        ]);

        // 2. Student with blank user_role (defaults to student) and valid student_final_role_id
        $mhs2 = User::where('email', 'mhs.role2@mail.ugm.ac.id')->firstOrFail();
        $this->assertSame('student', $mhs2->user_role->value);
        $this->assertDatabaseHas('student_profiles', [
            'user_id' => $mhs2->id,
            'role_1_id' => $roleFe->id,
        ]);
        $this->assertDatabaseHas('student_role_evaluations', [
            'user_id' => $mhs2->id,
            'final_role_id' => $roleFe->id,
            'updated_by' => $lecturer->id,
        ]);

        // 3. Student with both optional columns empty -> approved without evaluation record
        $mhsEmpty = User::where('email', 'mhs.empty@mail.ugm.ac.id')->firstOrFail();
        $this->assertSame('student', $mhsEmpty->user_role->value);
        $this->assertDatabaseHas('student_profiles', [
            'user_id' => $mhsEmpty->id,
            'nim' => '23/500103/SV/10103',
            'role_1_id' => null,
        ]);
        $this->assertDatabaseMissing('student_role_evaluations', [
            'user_id' => $mhsEmpty->id,
        ]);

        // 4. Existing student re-imported with empty optional columns keeps existing role_1_id & final_role_id
        $this->assertDatabaseHas('student_profiles', [
            'user_id' => $existingStudent->id,
            'role_1_id' => $rolePm->id,
        ]);
        $this->assertDatabaseHas('student_role_evaluations', [
            'user_id' => $existingStudent->id,
            'final_role_id' => $rolePm->id,
        ]);

        // 5. Non-student users created with normalized role and no student profile or evaluation
        foreach ([
            'staff.admin@mail.ugm.ac.id' => 'admin',
            'staff.dosen@mail.ugm.ac.id' => 'lecturer',
            'staff.asprak@mail.ugm.ac.id' => 'assistant',
            'staff.praktisi@mail.ugm.ac.id' => 'practitioner',
        ] as $staffEmail => $expectedRole) {
            $staff = User::where('email', $staffEmail)->firstOrFail();
            $this->assertSame($expectedRole, $staff->user_role->value);
            $this->assertDatabaseMissing('student_profiles', ['user_id' => $staff->id]);
            $this->assertDatabaseMissing('student_role_evaluations', ['user_id' => $staff->id]);
        }

        // 6. Invalid rows were rejected
        foreach ([
            'bad.userrole@mail.ugm.ac.id',
            'bad.roletext@mail.ugm.ac.id',
            'bad.rolezero@mail.ugm.ac.id',
            'bad.rolemissing@mail.ugm.ac.id',
            'bad.nonstudentrole@mail.ugm.ac.id',
        ] as $rejectedEmail) {
            $this->assertDatabaseMissing('users', ['email' => $rejectedEmail]);
        }
    }

    /**
     * 5. POST /api/teams/exclusive tests
     */
    public function test_register_exclusive_team_gemastik_lidm(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $student1 = User::factory()->student()->create(['email' => 'gemastik1@mail.ugm.ac.id']);
        $student2 = User::factory()->student()->create(['email' => 'gemastik2@mail.ugm.ac.id']);

        $response = $this->postJson('/api/teams/exclusive', [
            'team_name' => 'Tim GEMASTIK Software UGM 1',
            'team_type' => 'external',
            'members' => [
                ['user_id' => $student1->id, 'nim' => '22/499991/SV/20001'],
                ['user_id' => $student2->id, 'nim' => '22/499992/SV/20002'],
            ],
        ]);

        $response->assertStatus(201)
            ->assertJson([
                'status' => 'success',
                'data' => [
                    'team_type' => 'external',
                    'is_locked' => true,
                ],
            ]);

        $teamId = $response->json('data.id');

        $this->assertDatabaseHas('teams', [
            'id' => $teamId,
            'team_type' => 'external',
            'is_locked' => 1,
        ]);

        $this->assertDatabaseHas('student_profiles', [
            'user_id' => $student1->id,
            'team_id' => $teamId,
            'is_bypass' => 1,
            'nim' => '22/499991/SV/20001',
        ]);

        $this->assertDatabaseHas('student_profiles', [
            'user_id' => $student2->id,
            'team_id' => $teamId,
            'is_bypass' => 1,
            'nim' => '22/499992/SV/20002',
        ]);

        $this->assertDatabaseHas('projects', [
            'project_name' => 'Tim GEMASTIK Software UGM 1',
            'project_team' => $teamId,
        ]);
    }

    /**
     * 6. DELETE /api/users/{id} tests
     */
    public function test_delete_user_from_whitelist_succeeds_when_not_locked(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $student = User::factory()->student()->create();
        StudentProfile::create([
            'user_id' => $student->id,
            'nim' => '23/999999/SV/11111',
            'is_bypass' => false,
        ]);

        $response = $this->deleteJson("/api/users/{$student->id}");

        $response->assertStatus(200)
            ->assertJson([
                'status' => 'success',
                'message' => 'Email pengguna berhasil dihapus dari daftar whitelist.',
            ]);

        $this->assertDatabaseMissing('users', ['id' => $student->id]);
    }

    public function test_delete_user_from_whitelist_rejected_when_role_is_locked(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $student = User::factory()->student()->create();
        StudentProfile::create([
            'user_id' => $student->id,
            'nim' => '23/888888/SV/22222',
            'is_bypass' => false,
        ]);

        // Lock the role in evaluation
        StudentRoleEvaluation::create([
            'user_id' => $student->id,
            'is_locked' => true,
        ]);

        $response = $this->deleteJson("/api/users/{$student->id}");

        $response->assertStatus(422)
            ->assertJson([
                'status' => 'error',
                'message' => 'Akses ditolak. Pengguna tidak dapat dihapus dari whitelist karena peran (role) sudah dikunci.',
            ]);

        $this->assertDatabaseHas('users', ['id' => $student->id]);
    }

    public function test_delete_user_from_whitelist_rejected_when_team_is_locked(): void
    {
        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $team = Team::create([
            'team_type' => 'internal',
            'is_locked' => true,
        ]);

        $student = User::factory()->student()->create();
        StudentProfile::create([
            'user_id' => $student->id,
            'team_id' => $team->id,
            'nim' => '23/777777/SV/33333',
            'is_bypass' => false,
        ]);

        $response = $this->deleteJson("/api/users/{$student->id}");

        $response->assertStatus(422)
            ->assertJson([
                'status' => 'error',
                'message' => 'Akses ditolak. Pengguna tidak dapat dihapus dari whitelist karena peran (role) sudah dikunci.',
            ]);

        $this->assertDatabaseHas('users', ['id' => $student->id]);
    }

    public function test_user_has_profile_respects_role_2_required_setting(): void
    {
        $this->seed(RoleSeeder::class);

        $lecturer = User::factory()->lecturer()->create();
        Sanctum::actingAs($lecturer);

        $rolePm = Role::where('code', 'PM')->firstOrFail();
        $roleFe = Role::where('code', 'FE')->firstOrFail();

        $oneRoleStudent = User::factory()->student()->create(['email' => 'satu.role@mail.ugm.ac.id']);
        StudentProfile::create([
            'user_id' => $oneRoleStudent->id,
            'nim' => '23/800001/SV/40001',
            'is_bypass' => false,
            'role_1_id' => $rolePm->id,
            'role_2_id' => null,
        ]);

        $twoRoleStudent = User::factory()->student()->create(['email' => 'dua.role@mail.ugm.ac.id']);
        StudentProfile::create([
            'user_id' => $twoRoleStudent->id,
            'nim' => '23/800002/SV/40002',
            'is_bypass' => false,
            'role_1_id' => $rolePm->id,
            'role_2_id' => $roleFe->id,
        ]);

        $bypassStudent = User::factory()->student()->create(['email' => 'bypass.role@mail.ugm.ac.id']);
        StudentProfile::create([
            'user_id' => $bypassStudent->id,
            'nim' => '23/800003/SV/40003',
            'is_bypass' => true,
            'role_1_id' => $rolePm->id,
            'role_2_id' => null,
        ]);

        // When role 2 is optional, 1 role is enough for Form Filled (has_profile = true)
        AppSetting::setValue('is_role_2_required', 'false');
        AppSetting::setValue('is_role_2_mandatory', 'false');

        $optionalRes = $this->getJson('/api/users?user_role=student&all=true');
        $optionalRes->assertStatus(200);
        $optionalData = collect($optionalRes->json('data'))->keyBy('id');

        $this->assertTrue($optionalData[$oneRoleStudent->id]['has_profile']);
        $this->assertTrue($optionalData[$twoRoleStudent->id]['has_profile']);
        $this->assertTrue($optionalData[$bypassStudent->id]['has_profile']);

        // When role 2 is required, regular student with only 1 role has has_profile = false (Not Submitted)
        AppSetting::setValue('is_role_2_required', 'true');
        AppSetting::setValue('is_role_2_mandatory', 'true');

        $requiredRes = $this->getJson('/api/users?user_role=student&all=true');
        $requiredRes->assertStatus(200);
        $requiredData = collect($requiredRes->json('data'))->keyBy('id');

        $this->assertFalse($requiredData[$oneRoleStudent->id]['has_profile']);
        $this->assertTrue($requiredData[$twoRoleStudent->id]['has_profile']);
        $this->assertTrue($requiredData[$bypassStudent->id]['has_profile']);
    }
}

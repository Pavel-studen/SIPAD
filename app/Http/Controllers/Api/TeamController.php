<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Project;
use App\Models\Role;
use App\Models\StudentProfile;
use App\Models\StudentRoleEvaluation;
use App\Models\Team;
use App\Models\User;
use App\Rules\NimFormat;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TeamController extends Controller
{
    /**
     * Standard relations to eager load when formatting teams.
     *
     * @return list<string>
     */
    protected function teamRelations(): array
    {
        return [
            'supervisorUser',
            'project.owner',
            'members.user',
            'members.evaluation.finalRole',
            'members.evaluation.recommendedRole',
            'members.role1',
            'members.role2',
        ];
    }

    /**
     * Get list of all teams, their members, and projects.
     * Filtered by supervisor = auth()->id() if user is an Assistant (Asprak).
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $userRole = $user->user_role instanceof UserRole ? $user->user_role->value : (string) $user->user_role;
        $normalized = UserRole::normalize($userRole);

        $query = Team::with($this->teamRelations());

        // Asprak only sees teams they supervise
        if ($normalized === UserRole::Assistant->value) {
            $query->where('supervisor', $user->id);
        } elseif ($request->filled('supervisor_id')) {
            $query->where('supervisor', (int) $request->input('supervisor_id'));
        }

        if ($request->filled('team_type')) {
            $query->where('team_type', $request->input('team_type'));
        }

        if ($request->has('is_custom') && $request->input('is_custom') !== null && $request->input('is_custom') !== '') {
            $query->where('is_custom', filter_var($request->input('is_custom'), FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->has('is_locked') && $request->input('is_locked') !== null && $request->input('is_locked') !== '') {
            $query->where('is_locked', filter_var($request->input('is_locked'), FILTER_VALIDATE_BOOLEAN));
        }

        $teams = $query->orderBy('id', 'asc')->get();

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar kelompok berhasil diambil.',
            'data' => $this->formatTeamsCollection($teams),
        ]);
    }

    /**
     * Get details for a single team with RBAC checks.
     */
    public function show(Request $request, int $teamId): JsonResponse
    {
        $team = Team::with($this->teamRelations())->find($teamId);

        if (! $team) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelompok tidak ditemukan.',
            ], 404);
        }

        $user = $request->user();
        $userRole = $user->user_role instanceof UserRole ? $user->user_role->value : (string) $user->user_role;
        $normalized = UserRole::normalize($userRole);

        if ($normalized === UserRole::Assistant->value && (int) ($team->supervisor ?? 0) !== (int) $user->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Kelompok ini bukan merupakan tim bimbingan Anda.',
            ], 403);
        }

        if ($normalized === UserRole::Practitioner->value && $team->team_type === 'external') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda tidak memiliki kewenangan mengakses tim eksklusif ini.',
            ], 403);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Detail kelompok berhasil diambil.',
            'data' => $this->formatTeamsCollection(collect([$team]))[0],
        ]);
    }

    /**
     * Get active students who do not belong to any team yet (for dropdowns).
     */
    public function availableStudents(Request $request): JsonResponse
    {
        $query = User::where('user_role', UserRole::Student->value)
            ->where('status', 'active')
            ->where(function ($q) {
                $q->whereDoesntHave('studentProfile')
                    ->orWhereHas('studentProfile', fn ($sp) => $sp->whereNull('team_id'));
            })
            ->with([
                'studentProfile.role1',
                'studentProfile.role2',
                'evaluation.finalRole',
                'evaluation.recommendedRole',
            ]);

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhereHas('studentProfile', fn ($sp) => $sp->where('nim', 'like', "%{$search}%"));
            });
        }

        $students = $query->orderBy('name', 'asc')->get();

        $data = $students->map(function (User $student): array {
            $profile = $student->studentProfile;
            $r1 = $profile?->role1;
            $r2 = $profile?->role2;
            $finalRole = $student->evaluation?->finalRole
                ?? $student->evaluation?->recommendedRole
                ?? $r1;

            $nim = $profile?->nim ?: '-';
            $r1Code = $r1?->code ? strtoupper($r1->code) : '-';
            $r2Code = $r2?->code ? strtoupper($r2->code) : '-';
            $displayName = $student->name ?: $student->email;

            return [
                'user_id' => $student->id,
                'name' => $student->name,
                'email' => $student->email,
                'nim' => $profile?->nim,
                'is_bypass' => (bool) ($profile?->is_bypass ?? false),
                'role_1' => $r1 ? [
                    'id' => $r1->id,
                    'code' => $r1->code,
                    'name' => $r1->name,
                ] : null,
                'role_2' => $r2 ? [
                    'id' => $r2->id,
                    'code' => $r2->code,
                    'name' => $r2->name,
                ] : null,
                'final_role' => $finalRole ? [
                    'id' => $finalRole->id,
                    'code' => $finalRole->code,
                    'name' => $finalRole->name,
                ] : null,
                'role_1_code' => $r1Code,
                'role_2_code' => $r2Code,
                'effective_role_code' => $finalRole?->code ? strtoupper($finalRole->code) : '-',
                'display_label' => sprintf('%s - %s (%s/%s)', $displayName, $nim, $r1Code, $r2Code),
            ];
        })->values();

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar mahasiswa yang belum memiliki tim berhasil diambil.',
            'data' => $data,
        ]);
    }

    /**
     * Create a custom team (empty from 0, or with up to 5 initial unassigned students).
     * Accessible by Dosen, Master Admin, and Asisten Praktikum.
     */
    public function storeCustom(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['nullable', 'string', 'max:128'],
            'team_name' => ['nullable', 'string', 'max:128'],
            'supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
            'members' => ['nullable', 'array', 'max:5'],
        ], [
            'members.max' => 'Jumlah anggota awal maksimal adalah 5 mahasiswa.',
            'supervisor_id.exists' => 'Pembimbing yang dipilih tidak ditemukan.',
        ]);

        $actor = $request->user();
        $actorRole = $actor->user_role instanceof UserRole ? $actor->user_role->value : (string) $actor->user_role;
        $normalizedActorRole = UserRole::normalize($actorRole);

        // Resolve supervisor
        $supervisorId = $validated['supervisor_id'] ?? null;
        if ($normalizedActorRole === UserRole::Assistant->value) {
            $supervisorId = $actor->id;
        } elseif ($supervisorId !== null) {
            $supervisor = User::find($supervisorId);
            $supRole = $supervisor?->user_role instanceof UserRole
                ? $supervisor->user_role->value
                : (string) ($supervisor?->user_role ?? '');
            $normalizedSupRole = UserRole::normalize($supRole);
            if (! $supervisor || $supervisor->status !== 'active' || ! in_array($normalizedSupRole, [UserRole::Assistant->value, UserRole::Lecturer->value], true)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'User yang dipilih bukan Asisten Praktikum atau Dosen aktif.',
                ], 422);
            }
        }

        // Normalize and validate optional initial members
        $rawMembers = (array) ($request->input('members') ?? []);
        $resolvedMembers = [];
        $seenUserIds = [];

        foreach ($rawMembers as $idx => $item) {
            $memberUserId = null;
            $explicitRoleId = null;

            if (is_numeric($item)) {
                $memberUserId = (int) $item;
            } elseif (is_array($item) && ! empty($item['user_id'])) {
                $memberUserId = (int) $item['user_id'];
                $explicitRoleId = ! empty($item['role_id']) ? (int) $item['role_id'] : null;
            }

            if (! $memberUserId) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Format data anggota tidak valid.',
                ], 422);
            }

            if (in_array($memberUserId, $seenUserIds, true)) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Terdapat mahasiswa duplikat dalam daftar anggota.',
                ], 422);
            }
            $seenUserIds[] = $memberUserId;

            $student = User::with(['studentProfile.role1', 'evaluation.finalRole', 'evaluation.recommendedRole'])
                ->find($memberUserId);

            if (! $student || $student->status !== 'active') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Mahasiswa yang dipilih tidak ditemukan atau tidak aktif.',
                ], 404);
            }

            $stRole = $student->user_role instanceof UserRole ? $student->user_role->value : (string) $student->user_role;
            if (UserRole::normalize($stRole) !== UserRole::Student->value) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Hanya akun mahasiswa yang dapat ditambahkan sebagai anggota tim.',
                ], 422);
            }

            if ($student->studentProfile && $student->studentProfile->team_id !== null) {
                return response()->json([
                    'status' => 'error',
                    'message' => "Mahasiswa {$student->name} sudah tergabung dalam kelompok lain.",
                ], 422);
            }

            $roleModel = null;
            if ($explicitRoleId !== null) {
                $roleModel = Role::find($explicitRoleId);
                if (! $roleModel) {
                    return response()->json([
                        'status' => 'error',
                        'message' => 'Role yang dipilih untuk anggota tidak valid.',
                    ], 422);
                }
            } else {
                $roleModel = $student->evaluation?->finalRole
                    ?? $student->evaluation?->recommendedRole
                    ?? $student->studentProfile?->role1;
            }

            $resolvedMembers[] = [
                'user' => $student,
                'explicit_role_id' => $explicitRoleId,
                'effective_role_code' => $roleModel?->code ? strtoupper($roleModel->code) : '',
                'index' => $idx,
            ];
        }

        // Enforce PM uniqueness & 5th-member non-PM rule
        $pmCount = collect($resolvedMembers)
            ->filter(fn (array $m): bool => $m['effective_role_code'] === 'PM')
            ->count();

        if ($pmCount > 1) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tim hanya boleh memiliki maksimal 1 Project Manager (PM).',
            ], 422);
        }

        if (count($resolvedMembers) === 5) {
            $fifthCode = $resolvedMembers[4]['effective_role_code'];
            if ($fifthCode === '' || $fifthCode === 'PM') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Anggota ke-5 pada tim harus memiliki role selain Project Manager (PM).',
                ], 422);
            }
        }

        $rawName = trim((string) ($validated['name'] ?? $validated['team_name'] ?? ''));
        $teamName = $rawName !== '' ? $rawName : null;

        $team = DB::transaction(function () use ($teamName, $supervisorId, $resolvedMembers, $actor) {
            $team = Team::create([
                'team_type' => 'internal',
                'is_custom' => true,
                'name' => $teamName,
                'is_locked' => false,
                'supervisor' => $supervisorId,
            ]);

            foreach ($resolvedMembers as $item) {
                /** @var User $student */
                $student = $item['user'];
                $explicitRoleId = $item['explicit_role_id'];

                $profile = StudentProfile::firstOrNew(['user_id' => $student->id]);
                $profile->team_id = $team->id;
                $profile->is_bypass = false;

                if ($explicitRoleId !== null) {
                    if (! $profile->role_1_id) {
                        $profile->role_1_id = $explicitRoleId;
                    }
                    $evaluation = StudentRoleEvaluation::firstOrNew(['user_id' => $student->id]);
                    $evaluation->final_role_id = $explicitRoleId;
                    $evaluation->updated_by = $actor->id;
                    $evaluation->save();
                }

                $profile->save();
            }

            return $team;
        });

        $team->load($this->teamRelations());
        $formatted = $this->formatTeamsCollection(collect([$team]))[0];

        AuditLogService::record(
            $request,
            'team.create_custom',
            'team',
            'Membuat tim custom #'.$team->id.($teamName ? " ({$teamName})" : '').' dengan '.count($resolvedMembers).' anggota.',
            [
                'target_type' => 'Team',
                'target_id' => $team->id,
                'new_values' => [
                    'team_id' => $team->id,
                    'name' => $teamName,
                    'supervisor_id' => $supervisorId,
                    'member_user_ids' => array_map(fn ($m) => $m['user']->id, $resolvedMembers),
                ],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Tim custom berhasil dibuat.',
            'data' => $formatted,
        ], 201);
    }

    /**
     * Add an unassigned student to an existing team (supports up to 5 members; 5th cannot be PM).
     */
    public function addMember(Request $request, int $teamId): JsonResponse
    {
        $team = Team::with($this->teamRelations())->find($teamId);
        if (! $team) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelompok tidak ditemukan.',
            ], 404);
        }

        $actor = $request->user();
        $actorRole = $actor->user_role instanceof UserRole ? $actor->user_role->value : (string) $actor->user_role;
        $normalizedActor = UserRole::normalize($actorRole);

        if ($normalizedActor === UserRole::Assistant->value && (int) ($team->supervisor ?? 0) !== (int) $actor->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda hanya dapat mengelola anggota kelompok yang Anda bimbing.',
            ], 403);
        }

        $validated = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'role_id' => ['nullable', 'integer', 'exists:roles,id'],
        ], [
            'user_id.required' => 'Mahasiswa wajib dipilih.',
            'user_id.exists' => 'Mahasiswa yang dipilih tidak ditemukan.',
            'role_id.exists' => 'Role yang dipilih tidak valid.',
        ]);

        $student = User::with(['studentProfile.role1', 'evaluation.finalRole', 'evaluation.recommendedRole'])
            ->find((int) $validated['user_id']);

        $studentRole = $student?->user_role instanceof UserRole ? $student->user_role->value : (string) ($student?->user_role ?? '');
        if (! $student || $student->status !== 'active' || UserRole::normalize($studentRole) !== UserRole::Student->value) {
            return response()->json([
                'status' => 'error',
                'message' => 'Hanya mahasiswa aktif yang dapat ditambahkan ke dalam tim.',
            ], 422);
        }

        if ($student->studentProfile && $student->studentProfile->team_id !== null) {
            return response()->json([
                'status' => 'error',
                'message' => 'Mahasiswa sudah tergabung dalam kelompok lain.',
            ], 422);
        }

        $currentCount = $team->members->count();
        if ($currentCount >= 5) {
            return response()->json([
                'status' => 'error',
                'message' => 'Jumlah anggota tim sudah mencapai batas maksimal (5 anggota).',
            ], 422);
        }

        $incomingRole = ! empty($validated['role_id'])
            ? Role::find((int) $validated['role_id'])
            : ($student->evaluation?->finalRole
                ?? $student->evaluation?->recommendedRole
                ?? $student->studentProfile?->role1);

        $incomingCode = strtoupper((string) ($incomingRole?->code ?? ''));

        $existingPmCount = $team->members->filter(function ($member) {
            $role = $member->evaluation?->finalRole
                ?? $member->evaluation?->recommendedRole
                ?? $member->role1;

            return strtoupper((string) ($role?->code ?? '')) === 'PM';
        })->count();

        if ($currentCount === 4) {
            if ($incomingCode === '') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Pilih role selain PM (UIUX/FE/BE) untuk menambahkan anggota ke-5.',
                ], 422);
            }
            if ($incomingCode === 'PM') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Anggota ke-5 pada tim tidak diperbolehkan memiliki role Project Manager (PM). Pilih role selain PM (UIUX/FE/BE).',
                ], 422);
            }
        }

        if ($team->team_type === 'internal' && $incomingCode === 'PM' && $existingPmCount >= 1) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tim sudah memiliki Project Manager (PM). Tidak dapat menambahkan anggota PM lagi.',
            ], 422);
        }

        DB::transaction(function () use ($team, $student, $validated, $actor) {
            $profile = StudentProfile::firstOrNew(['user_id' => $student->id]);
            $profile->team_id = $team->id;

            if ($team->team_type === 'external') {
                $profile->is_bypass = true;
            }

            if (! empty($validated['role_id'])) {
                $roleId = (int) $validated['role_id'];
                if (! $profile->role_1_id) {
                    $profile->role_1_id = $roleId;
                }
                $evaluation = StudentRoleEvaluation::firstOrNew(['user_id' => $student->id]);
                $evaluation->final_role_id = $roleId;
                $evaluation->updated_by = $actor->id;
                $evaluation->save();
            }

            $profile->save();
        });

        AuditLogService::record(
            $request,
            'team.add_member',
            'team',
            "Menambahkan mahasiswa {$student->name} ke Kelompok #{$team->id}.",
            [
                'target_type' => 'Team',
                'target_id' => $team->id,
                'target_user' => $student,
                'new_values' => [
                    'team_id' => $team->id,
                    'role_code' => $incomingCode ?: null,
                ],
            ]
        );

        $team->refresh()->load($this->teamRelations());

        return response()->json([
            'status' => 'success',
            'message' => 'Anggota berhasil ditambahkan ke kelompok.',
            'data' => $this->formatTeamsCollection(collect([$team]))[0],
        ]);
    }

    /**
     * Remove a student member from an existing team.
     */
    public function removeMember(Request $request, int $teamId, int $userId): JsonResponse
    {
        $team = Team::find($teamId);
        if (! $team) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelompok tidak ditemukan.',
            ], 404);
        }

        $actor = $request->user();
        $actorRole = $actor->user_role instanceof UserRole ? $actor->user_role->value : (string) $actor->user_role;
        $normalizedActor = UserRole::normalize($actorRole);

        if ($normalizedActor === UserRole::Assistant->value && (int) ($team->supervisor ?? 0) !== (int) $actor->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda hanya dapat mengelola anggota kelompok yang Anda bimbing.',
            ], 403);
        }

        $profile = StudentProfile::with('user')
            ->where('team_id', $team->id)
            ->where('user_id', $userId)
            ->first();

        if (! $profile) {
            return response()->json([
                'status' => 'error',
                'message' => 'Mahasiswa tidak ditemukan pada kelompok ini.',
            ], 404);
        }

        $student = $profile->user;

        DB::transaction(function () use ($team, $profile) {
            $profile->team_id = null;
            if ($team->team_type === 'external') {
                $profile->is_bypass = false;
            }
            $profile->save();
        });

        AuditLogService::record(
            $request,
            'team.remove_member',
            'team',
            'Mengeluarkan mahasiswa '.($student?->name ?? "ID {$userId}")." dari Kelompok #{$team->id}.",
            [
                'target_type' => 'Team',
                'target_id' => $team->id,
                'target_user' => $student,
                'old_values' => [
                    'team_id' => $team->id,
                ],
                'new_values' => [
                    'team_id' => null,
                ],
            ]
        );

        $team->load($this->teamRelations());

        return response()->json([
            'status' => 'success',
            'message' => 'Anggota berhasil dikeluarkan dari kelompok.',
            'data' => $this->formatTeamsCollection(collect([$team]))[0],
        ]);
    }

    /**
     * Execute Auto-Grouping Engine (Fisher-Yates Shuffle) for regular students.
     * Forms balanced 4-member teams (PM, UIUX, FE, BE).
     */
    public function autoGroup(Request $request): JsonResponse
    {
        // 1. Check if any non-custom regular teams are already locked
        $hasLockedRegularTeams = Team::where('team_type', 'internal')
            ->where('is_custom', false)
            ->where('is_locked', true)
            ->exists();

        if ($hasLockedRegularTeams) {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembagian tim reguler telah dikunci dan tidak dapat diacak ulang.',
            ], 422);
        }

        // 1b. Reject if any active regular student with a final role is not locked yet
        $hasUnlockedRegularEvaluations = StudentProfile::where('is_bypass', false)
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->whereHas('evaluation', function ($q) {
                $q->whereNotNull('final_role_id')->where('is_locked', false);
            })
            ->exists();

        if ($hasUnlockedRegularEvaluations) {
            return response()->json([
                'status' => 'error',
                'message' => 'Seluruh final role mahasiswa reguler harus dikunci terlebih dahulu sebelum menjalankan Auto-Grouping.',
            ], 422);
        }

        // 2. Retrieve eligible active regular students not already in a custom team
        $students = StudentProfile::where('is_bypass', false)
            ->whereDoesntHave('team', fn ($tq) => $tq->where('is_custom', true))
            ->whereHas('user', fn ($q) => $q->where('status', 'active'))
            ->whereHas('evaluation', function ($q) {
                $q->whereNotNull('final_role_id')
                    ->where('is_locked', true);
            })
            ->with(['evaluation.finalRole', 'user'])
            ->get();

        if ($students->isEmpty()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tidak ada mahasiswa reguler dengan posisi yang telah dikunci untuk dikelompokkan.',
            ], 422);
        }

        // 3. Partition into 4 role arrays: PM, UIUX, FE, BE
        $arrayPm = [];
        $arrayUiux = [];
        $arrayFe = [];
        $arrayBe = [];

        foreach ($students as $student) {
            $code = strtoupper((string) ($student->evaluation?->finalRole?->code ?? ''));
            match ($code) {
                'PM' => $arrayPm[] = $student,
                'UIUX' => $arrayUiux[] = $student,
                'FE' => $arrayFe[] = $student,
                'BE' => $arrayBe[] = $student,
                default => null,
            };
        }

        // 4. Determine number of complete 4-member teams that can be formed
        $teamCount = min(count($arrayPm), count($arrayUiux), count($arrayFe), count($arrayBe));

        if ($teamCount === 0) {
            return response()->json([
                'status' => 'error',
                'message' => 'Jumlah mahasiswa untuk setiap peran tidak mencukupi untuk membentuk tim seimbang (PM: '.count($arrayPm).', UI/UX: '.count($arrayUiux).', FE: '.count($arrayFe).', BE: '.count($arrayBe).'). Minimal dibutuhkan masing-masing 1 mahasiswa.',
            ], 422);
        }

        // 5. Prioritize overridden students first, then shuffle each sub-array using Fisher-Yates Algorithm
        $this->prioritizeAndShuffle($arrayPm);
        $this->prioritizeAndShuffle($arrayUiux);
        $this->prioritizeAndShuffle($arrayFe);
        $this->prioritizeAndShuffle($arrayBe);

        // 6. Persistence in Database
        $createdTeams = DB::transaction(function () use ($teamCount, $arrayPm, $arrayUiux, $arrayFe, $arrayBe) {
            // Reset any previous unlocked non-custom regular teams
            $existingUnlockedTeamIds = Team::where('team_type', 'internal')
                ->where('is_custom', false)
                ->where('is_locked', false)
                ->pluck('id');

            if ($existingUnlockedTeamIds->isNotEmpty()) {
                StudentProfile::whereIn('team_id', $existingUnlockedTeamIds)->update(['team_id' => null]);
                Project::whereIn('project_team', $existingUnlockedTeamIds)->delete();
                Team::whereIn('id', $existingUnlockedTeamIds)->delete();
            }

            $teams = [];
            for ($i = 0; $i < $teamCount; $i++) {
                $team = Team::create([
                    'team_type' => 'internal',
                    'is_custom' => false,
                    'is_locked' => false,
                    'supervisor' => null,
                ]);

                StudentProfile::whereIn('id', [
                    $arrayPm[$i]->id,
                    $arrayUiux[$i]->id,
                    $arrayFe[$i]->id,
                    $arrayBe[$i]->id,
                ])->update(['team_id' => $team->id]);

                $teams[] = $team;
            }

            return $teams;
        });

        $remainingCount = $students->count() - ($teamCount * 4);

        $teamIds = collect($createdTeams)->pluck('id');
        $teamsWithRelations = Team::whereIn('id', $teamIds)
            ->with($this->teamRelations())
            ->get();

        AuditLogService::record(
            $request,
            'team.auto_group',
            'team',
            "Menjalankan Auto-Grouping Engine dan membentuk {$teamCount} tim reguler seimbang.",
            [
                'target_type' => 'Team',
                'new_values' => [
                    'teams_created_count' => $teamCount,
                    'students_grouped_count' => $teamCount * 4,
                    'remaining_students_count' => $remainingCount,
                ],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => "Auto-Grouping Engine berhasil membentuk {$teamCount} tim reguler seimbang.",
            'data' => [
                'teams_created_count' => $teamCount,
                'students_grouped_count' => $teamCount * 4,
                'remaining_students_count' => $remainingCount,
                'teams' => $this->formatTeamsCollection($teamsWithRelations),
            ],
        ]);
    }

    /**
     * Reset grouping results for regular non-custom teams (Ulangi / Reset Pembagian Tim).
     */
    public function resetGrouping(Request $request): JsonResponse
    {
        $hasLockedRegularTeams = Team::where('team_type', 'internal')
            ->where('is_custom', false)
            ->where('is_locked', true)
            ->exists();

        if ($hasLockedRegularTeams) {
            return response()->json([
                'status' => 'error',
                'message' => 'Pembagian tim reguler telah dikunci dan tidak dapat direset.',
            ], 422);
        }

        $regularTeamIds = Team::where('team_type', 'internal')
            ->where('is_custom', false)
            ->where('is_locked', false)
            ->pluck('id');

        if ($regularTeamIds->isEmpty()) {
            return response()->json([
                'status' => 'success',
                'message' => 'Tidak ada tim reguler yang perlu direset.',
                'data' => [
                    'reset_teams_count' => 0,
                ],
            ]);
        }

        DB::transaction(function () use ($regularTeamIds) {
            StudentProfile::whereIn('team_id', $regularTeamIds)->update(['team_id' => null]);
            Project::whereIn('project_team', $regularTeamIds)->delete();
            Team::whereIn('id', $regularTeamIds)->delete();
        });

        AuditLogService::record(
            $request,
            'team.reset_grouping',
            'team',
            'Mereset hasil pembagian '.$regularTeamIds->count().' tim reguler.',
            [
                'target_type' => 'Team',
                'old_values' => ['reset_team_ids' => $regularTeamIds->values()->all()],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Hasil pembagian tim reguler berhasil direset.',
            'data' => [
                'reset_teams_count' => $regularTeamIds->count(),
            ],
        ]);
    }

    /**
     * Get list of active Lab Assistants (Asprak) with their supervised teams count.
     */
    public function assistants(Request $request): JsonResponse
    {
        $assistants = User::where('user_role', UserRole::Assistant->value)
            ->where('status', 'active')
            ->withCount('supervisedTeams')
            ->orderBy('name', 'asc')
            ->get();

        $data = $assistants->map(function (User $assistant) {
            $roleEnum = $assistant->user_role instanceof UserRole ? $assistant->user_role : UserRole::Assistant;

            return [
                'id' => $assistant->id,
                'name' => $assistant->name,
                'email' => $assistant->email,
                'role' => $roleEnum->value,
                'role_label' => $roleEnum->label(),
                'supervised_teams_count' => (int) $assistant->supervised_teams_count,
            ];
        })->values();

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar asisten praktikum berhasil diambil.',
            'data' => $data,
        ]);
    }

    /**
     * Assign Assistant (supervisor) to a specific team (Dosen).
     */
    public function assignSupervisor(Request $request, int $teamId): JsonResponse
    {
        $validated = $request->validate([
            'supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
        ], [
            'supervisor_id.exists' => 'Asisten Praktikum yang dipilih tidak ditemukan.',
        ]);

        $team = Team::find($teamId);
        if (! $team) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelompok tidak ditemukan.',
            ], 404);
        }

        $oldSupervisorId = $team->supervisor;
        $supervisorId = $validated['supervisor_id'] ?? null;
        if ($supervisorId === null) {
            $team->supervisor = null;
            $team->save();

            AuditLogService::record(
                $request,
                'team.unassign_supervisor',
                'team',
                "Melepas pembimbing pada Kelompok #{$team->id}.",
                [
                    'target_type' => 'Team',
                    'target_id' => $team->id,
                    'old_values' => ['supervisor_id' => $oldSupervisorId],
                    'new_values' => ['supervisor_id' => null],
                ]
            );

            return response()->json([
                'status' => 'success',
                'message' => 'Pembimbing kelompok berhasil dilepas.',
                'data' => [
                    'team_id' => $team->id,
                    'supervisor' => null,
                ],
            ]);
        }

        $supervisor = User::find($supervisorId);
        $supRole = $supervisor->user_role instanceof UserRole ? $supervisor->user_role->value : (string) $supervisor->user_role;
        $normalized = UserRole::normalize($supRole);

        if (! in_array($normalized, [UserRole::Assistant->value, UserRole::Lecturer->value], true)) {
            return response()->json([
                'status' => 'error',
                'message' => 'User yang dipilih bukan Asisten Praktikum atau Dosen.',
            ], 422);
        }

        $team->supervisor = $supervisor->id;
        $team->save();

        AuditLogService::record(
            $request,
            'team.assign_supervisor',
            'team',
            "Menetapkan {$supervisor->name} sebagai pembimbing Kelompok #{$team->id}.",
            [
                'target_type' => 'Team',
                'target_id' => $team->id,
                'target_user' => $supervisor,
                'old_values' => ['supervisor_id' => $oldSupervisorId],
                'new_values' => ['supervisor_id' => $supervisor->id],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Asisten Praktikum berhasil ditetapkan ke kelompok.',
            'data' => [
                'team_id' => $team->id,
                'supervisor' => [
                    'id' => $supervisor->id,
                    'name' => $supervisor->name,
                    'email' => $supervisor->email,
                    'role' => $normalized,
                ],
            ],
        ]);
    }

    /**
     * Store or update project metadata for a team (Dosen, Asprak, Praktisi).
     */
    public function storeOrUpdateProject(Request $request, int $teamId): JsonResponse
    {
        $team = Team::with('members')->find($teamId);
        if (! $team) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelompok tidak ditemukan.',
            ], 404);
        }

        $user = $request->user();
        $userRole = $user->user_role instanceof UserRole ? $user->user_role->value : (string) $user->user_role;
        $normalized = UserRole::normalize($userRole);

        // Assistant authorization: only allowed for their supervised teams
        if ($normalized === UserRole::Assistant->value && (int) ($team->supervisor ?? 0) !== (int) $user->id) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda hanya dapat mengelola proyek kelompok yang Anda bimbing.',
            ], 403);
        }

        // Practitioner authorization: blocked from managing exclusive external teams
        if ($normalized === UserRole::Practitioner->value && $team->team_type === 'external') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Praktisi tidak memiliki kewenangan mengelola proyek pada tim eksklusif ini.',
            ], 403);
        }

        $existingProject = Project::where('project_team', $team->id)->first();

        $validated = $request->validate([
            'project_name' => [
                'required',
                'string',
                'max:128',
                $existingProject ? Rule::unique('projects', 'project_name')->ignore($existingProject->id) : Rule::unique('projects', 'project_name'),
            ],
            'project_owner' => ['nullable', 'integer', 'exists:users,id'],
            'project_owner_name' => ['required_without:project_owner', 'nullable', 'string', 'max:128'],
            'project_associate' => ['required', 'string', 'max:64'],
            'project_description' => ['nullable', 'string', 'max:255'],
        ], [
            'project_name.required' => 'Nama proyek wajib diisi.',
            'project_name.unique' => 'Nama proyek sudah digunakan oleh kelompok lain.',
            'project_owner.exists' => 'User pemilik proyek tidak valid.',
            'project_owner_name.required_without' => 'Nama Project Owner wajib diisi.',
            'project_associate.required' => 'Mitra proyek wajib diisi.',
        ]);

        if (! $request->filled('project_owner') && trim((string) ($validated['project_owner_name'] ?? '')) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Nama Project Owner wajib diisi.',
                'errors' => [
                    'project_owner_name' => ['Nama Project Owner wajib diisi.'],
                ],
            ], 422);
        }

        if (trim((string) ($validated['project_associate'] ?? '')) === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Mitra proyek wajib diisi.',
                'errors' => [
                    'project_associate' => ['Mitra proyek wajib diisi.'],
                ],
            ], 422);
        }

        // Resolve project owner
        $ownerId = $request->input('project_owner');
        if (! $ownerId) {
            if ($existingProject) {
                $ownerId = $existingProject->project_owner;
            } else {
                $memberUserIds = $team->members()->pluck('user_id');
                $existingOwnerIds = Project::pluck('project_owner')->toArray();
                $availableMemberId = $memberUserIds->first(fn ($id) => ! in_array($id, $existingOwnerIds, true));

                if ($availableMemberId) {
                    $ownerId = $availableMemberId;
                } elseif (! in_array($user->id, $existingOwnerIds, true)) {
                    $ownerId = $user->id;
                } else {
                    $freeUser = User::whereNotIn('id', $existingOwnerIds)->first();
                    $ownerId = $freeUser?->id ?? $user->id;
                }
            }
        }

        $manualPoName = trim((string) ($validated['project_owner_name'] ?? ''));
        $descriptionValue = $validated['project_description'] ?? $existingProject?->project_description;

        if ($request->has('project_owner_name')) {
            $cleanedLines = collect(preg_split('/\r?\n/', (string) ($descriptionValue ?? '')))
                ->map(fn ($line) => trim((string) $line))
                ->filter(fn ($line) => $line !== '' && ! str_starts_with(strtoupper($line), 'PO:'))
                ->values();

            if ($manualPoName !== '') {
                $cleanedLines->prepend('PO: '.$manualPoName);
            }

            $joined = $cleanedLines->implode("\n");
            $descriptionValue = $joined !== '' ? mb_substr($joined, 0, 255) : null;
        }

        $oldValues = $existingProject ? [
            'project_name' => $existingProject->project_name,
            'project_associate' => $existingProject->project_associate,
            'project_description' => $existingProject->project_description,
        ] : null;

        $project = Project::updateOrCreate(
            ['project_team' => $team->id],
            [
                'project_name' => $validated['project_name'],
                'project_owner' => $ownerId,
                'project_associate' => $validated['project_associate'] ?? null,
                'project_description' => $descriptionValue,
            ]
        );

        $project->load('owner');

        AuditLogService::record(
            $request,
            $existingProject ? 'project.update' : 'project.create',
            'project',
            ($existingProject ? 'Memperbarui' : 'Menambahkan')." metadata proyek '{$project->project_name}' pada Kelompok #{$team->id}.",
            [
                'target_type' => 'Project',
                'target_id' => $project->id,
                'old_values' => $oldValues,
                'new_values' => [
                    'project_team' => $team->id,
                    'project_name' => $project->project_name,
                    'project_associate' => $project->project_associate,
                    'owner_display_name' => $this->extractProjectOwnerDisplayName($project),
                ],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Metadata proyek berhasil disimpan.',
            'data' => [
                'id' => $project->id,
                'project_team' => $project->project_team,
                'project_name' => $project->project_name,
                'project_associate' => $project->project_associate,
                'project_description' => $project->project_description,
                'owner_display_name' => $this->extractProjectOwnerDisplayName($project),
                'owner' => $project->owner ? [
                    'id' => $project->owner->id,
                    'name' => $project->owner->name,
                    'email' => $project->owner->email,
                ] : null,
                'updated_at' => $project->updated_at?->toISOString(),
            ],
        ]);
    }

    /**
     * Register an exclusive team (GEMASTIK / LIDM Software).
     * Creates team record, sets student_profiles.is_bypass = true, and binds student team_id.
     */
    public function storeExclusive(Request $request): JsonResponse
    {
        $request->validate([
            'team_type' => ['nullable', 'in:internal,external'],
            'team_name' => ['nullable', 'string', 'max:128'],
            'name' => ['nullable', 'string', 'max:128'],
            'project_name' => ['nullable', 'string', 'max:128'],
            'supervisor' => ['nullable', 'exists:users,id'],
            'supervisor_id' => ['nullable', 'exists:users,id'],
            'members' => ['nullable', 'array'],
            'members.*.nim' => ['nullable', 'string', 'max:50', new NimFormat],
            'student_ids' => ['nullable', 'array'],
            'emails' => ['nullable', 'array'],
        ]);

        // Consolidate member inputs before creating any database records
        $rawMembers = [];

        if ($request->has('members')) {
            $rawMembers = array_merge($rawMembers, (array) $request->input('members'));
        }

        if ($request->has('student_ids')) {
            foreach ((array) $request->input('student_ids') as $id) {
                $rawMembers[] = ['user_id' => $id];
            }
        }

        if ($request->has('emails')) {
            foreach ((array) $request->input('emails') as $email) {
                $rawMembers[] = ['email' => $email];
            }
        }

        if (count($rawMembers) === 0) {
            return response()->json([
                'status' => 'error',
                'message' => 'Minimal satu mahasiswa wajib dipilih untuk tim eksklusif.',
            ], 422);
        }

        // Resolve and verify every member exists as an active student in the system
        $resolvedMembers = [];
        foreach ($rawMembers as $memberItem) {
            $user = null;
            $nim = null;
            $roleId = null;

            if (is_numeric($memberItem)) {
                $user = User::find((int) $memberItem);
            } elseif (is_string($memberItem)) {
                $email = strtolower(trim($memberItem));
                $user = $email !== '' ? User::where('email', $email)->first() : null;
            } elseif (is_array($memberItem)) {
                if (! empty($memberItem['user_id'])) {
                    $user = User::find((int) $memberItem['user_id']);
                } elseif (! empty($memberItem['email'])) {
                    $email = strtolower(trim((string) $memberItem['email']));
                    $user = $email !== '' ? User::where('email', $email)->first() : null;
                }

                $nim = $memberItem['nim'] ?? null;
                $roleId = $memberItem['role_id'] ?? $memberItem['role_1_id'] ?? null;
            }

            if (! $user || $user->status !== 'active') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Data mahasiswa tidak ditemukan pada sistem.',
                ], 404);
            }

            $userRole = $user->user_role instanceof UserRole ? $user->user_role->value : (string) $user->user_role;
            if (UserRole::normalize($userRole) !== UserRole::Student->value) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Data mahasiswa tidak ditemukan pada sistem.',
                ], 404);
            }

            $resolvedMembers[] = [
                'user' => $user,
                'nim' => $nim,
                'role_id' => $roleId,
            ];
        }

        $team = DB::transaction(function () use ($request, $resolvedMembers) {
            $team = Team::create([
                'team_type' => $request->input('team_type', 'external'),
                'is_custom' => false,
                'is_locked' => true,
                'supervisor' => $request->input('supervisor') ?? $request->input('supervisor_id'),
            ]);

            $firstUserId = null;

            foreach ($resolvedMembers as $item) {
                /** @var User $user */
                $user = $item['user'];
                $nim = $item['nim'];
                $roleId = $item['role_id'];

                if (! $firstUserId) {
                    $firstUserId = $user->id;
                }

                $profile = StudentProfile::firstOrNew(['user_id' => $user->id]);
                $profile->team_id = $team->id;
                $profile->is_bypass = true;

                if ($nim) {
                    $profile->nim = $nim;
                }

                if ($roleId) {
                    $profile->role_1_id = $roleId;
                }

                $profile->save();
            }

            // Create Project metadata if project/team name provided
            $projectName = $request->input('team_name') ?? $request->input('project_name') ?? $request->input('name');
            if ($projectName && $firstUserId) {
                $existingOwnerIds = Project::pluck('project_owner')->toArray();
                $memberUserIds = collect($team->members()->pluck('user_id'))->push($firstUserId)->unique();
                $ownerId = $memberUserIds->first(fn ($id) => ! in_array($id, $existingOwnerIds, true));

                if (! $ownerId && $request->user() && ! in_array($request->user()->id, $existingOwnerIds, true)) {
                    $ownerId = $request->user()->id;
                }
                if (! $ownerId) {
                    $freeUser = User::whereNotIn('id', $existingOwnerIds)->first();
                    $ownerId = $freeUser?->id ?? $firstUserId;
                }

                Project::updateOrCreate(
                    ['project_team' => $team->id],
                    [
                        'project_name' => (string) $projectName,
                        'project_owner' => $ownerId,
                        'project_associate' => (string) $request->input('project_associate', 'Jalur GEMASTIK / LIDM Software'),
                        'project_description' => (string) $request->input('project_description', 'Tim Jalur Eksklusif GEMASTIK / LIDM'),
                    ]
                );
            }

            return $team;
        });

        $team->load(['members.user', 'project', 'supervisorUser']);

        AuditLogService::record(
            $request,
            'team.create_exclusive',
            'team',
            "Mendaftarkan tim eksklusif #{$team->id} (".($team->project?->project_name ?? 'Tanpa Nama').') dengan '.count($resolvedMembers).' anggota.',
            [
                'target_type' => 'Team',
                'target_id' => $team->id,
                'new_values' => [
                    'team_id' => $team->id,
                    'team_type' => $team->team_type,
                    'project_name' => $team->project?->project_name,
                    'member_user_ids' => array_map(fn ($m) => $m['user']->id, $resolvedMembers),
                ],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Tim eksklusif jalur GEMASTIK / LIDM Software berhasil didaftarkan.',
            'data' => [
                'id' => $team->id,
                'team_type' => $team->team_type,
                'is_locked' => (bool) $team->is_locked,
                'supervisor' => $team->supervisor,
                'project' => $team->project,
                'members' => UserResource::collection($team->members->map->user->filter()),
            ],
        ], 201);
    }

    /**
     * Delete a team (exclusive GEMASTIK/LIDM, custom team, or unlocked regular team) and release its members.
     */
    public function destroy(Request $request, int $teamId): JsonResponse
    {
        $team = Team::with(['members', 'project'])->find($teamId);
        if (! $team) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kelompok tidak ditemukan.',
            ], 404);
        }

        $actor = $request->user();
        $actorRole = $actor->user_role instanceof UserRole ? $actor->user_role->value : (string) $actor->user_role;
        $normalizedActor = UserRole::normalize($actorRole);

        if ($normalizedActor === UserRole::Assistant->value) {
            if (! $team->is_custom || $team->is_locked || (int) ($team->supervisor ?? 0) !== (int) $actor->id) {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Akses ditolak. Asisten Praktikum hanya dapat menghapus tim custom bimbingan yang belum dikunci.',
                ], 403);
            }
        }

        if ($team->team_type === 'internal' && $team->is_locked) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tim reguler yang sudah dikunci tidak dapat dihapus.',
            ], 422);
        }

        $oldSummary = [
            'id' => $team->id,
            'name' => $team->name,
            'team_type' => $team->team_type,
            'is_custom' => (bool) $team->is_custom,
            'project_name' => $team->project?->project_name,
        ];

        DB::transaction(function () use ($team) {
            StudentProfile::where('team_id', $team->id)->update([
                'team_id' => null,
                'is_bypass' => false,
            ]);
            Project::where('project_team', $team->id)->delete();
            $team->delete();
        });

        AuditLogService::record(
            $request,
            'team.delete',
            'team',
            "Menghapus Kelompok #{$teamId}".($oldSummary['name'] ? " ({$oldSummary['name']})" : '').'.',
            [
                'target_type' => 'Team',
                'target_id' => $teamId,
                'old_values' => $oldSummary,
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Tim berhasil dihapus dan anggota dikembalikan ke daftar reguler.',
            'data' => [
                'deleted_team_id' => $teamId,
            ],
        ]);
    }

    /**
     * Partition students into overridden (`is_overridden = true`) and regular (`is_overridden = false`),
     * shuffle each sub-array with Fisher-Yates, and place overridden students first.
     *
     * @param  list<StudentProfile>  $items
     */
    protected function prioritizeAndShuffle(array &$items): void
    {
        $overridden = [];
        $regular = [];

        foreach ($items as $student) {
            if ((bool) ($student->evaluation?->is_overridden ?? false)) {
                $overridden[] = $student;
            } else {
                $regular[] = $student;
            }
        }

        $this->fisherYatesShuffle($overridden);
        $this->fisherYatesShuffle($regular);

        $items = array_merge($overridden, $regular);
    }

    /**
     * In-place Fisher-Yates array shuffling.
     *
     * @template T
     *
     * @param  list<T>  $items
     */
    protected function fisherYatesShuffle(array &$items): void
    {
        $count = count($items);
        for ($i = $count - 1; $i > 0; $i--) {
            $j = random_int(0, $i);
            $temp = $items[$i];
            $items[$i] = $items[$j];
            $items[$j] = $temp;
        }
    }

    /**
     * Format a collection of Team models into standard JSON array.
     *
     * @param  Collection<int, Team>|\Illuminate\Database\Eloquent\Collection<int, Team>  $teams
     * @return list<array<string, mixed>>
     */
    protected function formatTeamsCollection($teams): array
    {
        return $teams->map(function (Team $team) {
            $formattedMembers = $team->members->map(function ($member) {
                $finalRole = $member->evaluation?->finalRole
                    ?? $member->evaluation?->recommendedRole
                    ?? $member->role1;

                return [
                    'id' => $member->id,
                    'user_id' => $member->user_id,
                    'name' => $member->user?->name,
                    'email' => $member->user?->email,
                    'nim' => $member->nim,
                    'is_bypass' => (bool) $member->is_bypass,
                    'role' => $finalRole ? [
                        'id' => $finalRole->id,
                        'code' => $finalRole->code,
                        'name' => $finalRole->name,
                    ] : null,
                    'role_1' => $member->role1 ? [
                        'id' => $member->role1->id,
                        'code' => $member->role1->code,
                        'name' => $member->role1->name,
                    ] : null,
                    'role_2' => $member->role2 ? [
                        'id' => $member->role2->id,
                        'code' => $member->role2->code,
                        'name' => $member->role2->name,
                    ] : null,
                ];
            })->values();

            $roleCodes = $formattedMembers
                ->map(fn ($m) => strtoupper((string) ($m['role']['code'] ?? '')))
                ->filter()
                ->unique()
                ->values()
                ->all();

            $memberCount = $formattedMembers->count();
            $pmCount = $formattedMembers
                ->filter(fn ($m) => strtoupper((string) ($m['role']['code'] ?? '')) === 'PM')
                ->count();

            $isComplete = $team->team_type === 'internal'
                ? (in_array($memberCount, [4, 5], true) && count(array_intersect(['PM', 'UIUX', 'FE', 'BE'], $roleCodes)) === 4 && $pmCount === 1)
                : ($memberCount > 0);

            return [
                'id' => $team->id,
                'name' => $team->name,
                'team_type' => $team->team_type,
                'is_custom' => (bool) $team->is_custom,
                'is_locked' => (bool) $team->is_locked,
                'is_complete' => $isComplete,
                'max_members' => 5,
                'supervisor' => $team->supervisorUser ? [
                    'id' => $team->supervisorUser->id,
                    'name' => $team->supervisorUser->name,
                    'email' => $team->supervisorUser->email,
                ] : null,
                'project' => $team->project ? [
                    'id' => $team->project->id,
                    'project_name' => $team->project->project_name,
                    'project_associate' => $team->project->project_associate,
                    'project_description' => $team->project->project_description,
                    'owner_display_name' => $this->extractProjectOwnerDisplayName($team->project),
                    'owner' => $team->project->owner ? [
                        'id' => $team->project->owner->id,
                        'name' => $team->project->owner->name,
                        'email' => $team->project->owner->email,
                    ] : null,
                ] : null,
                'members_count' => $memberCount,
                'members' => $formattedMembers,
            ];
        })->values()->all();
    }

    /**
     * Extract project owner display name (prefers manual "PO: ..." line in project_description).
     */
    protected function extractProjectOwnerDisplayName(?Project $project): ?string
    {
        if (! $project) {
            return null;
        }

        $desc = (string) ($project->project_description ?? '');
        if (preg_match('/^PO:\s*(.+)$/mi', $desc, $matches) === 1) {
            $manualOwner = trim($matches[1]);
            if ($manualOwner !== '') {
                return $manualOwner;
            }
        }

        return $project->owner?->name;
    }
}

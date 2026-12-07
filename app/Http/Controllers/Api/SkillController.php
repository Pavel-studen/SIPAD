<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\SkillResource;
use App\Models\Role;
use App\Models\Skill;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SkillController extends Controller
{
    /**
     * List skills with optional filtering by role_id, role_code, or search term.
     */
    public function index(Request $request): JsonResponse
    {
        $query = Skill::query()->with('role')->orderBy('role_id')->orderBy('id');

        if ($request->filled('role_id')) {
            $query->where('role_id', (int) $request->input('role_id'));
        } elseif ($request->filled('role_code')) {
            $roleCode = strtoupper(trim((string) $request->input('role_code')));
            $query->whereHas('role', fn ($q) => $q->where('code', $roleCode));
        }

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where('name', 'like', "%{$search}%");
        }

        $skills = $query->get();

        $data = $skills->map(function (Skill $skill): array {
            return [
                'id' => $skill->id,
                'role_id' => $skill->role_id,
                'name' => $skill->name,
                'role' => $skill->role ? [
                    'id' => $skill->role->id,
                    'code' => $skill->role->code,
                    'name' => $skill->role->name,
                ] : null,
                'created_at' => $skill->created_at?->toISOString(),
                'updated_at' => $skill->updated_at?->toISOString(),
            ];
        })->values();

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar skillset berhasil diambil.',
            'data' => $data,
        ]);
    }

    /**
     * Store a new skill item for a specific role.
     */
    public function store(Request $request): JsonResponse
    {
        $roleId = $request->input('role_id');

        if (! $roleId && $request->filled('role_code')) {
            $role = Role::where('code', strtoupper((string) $request->input('role_code')))->first();
            if ($role) {
                $roleId = $role->id;
            }
        }

        $request->merge(['role_id' => $roleId]);

        $validated = $request->validate([
            'role_id' => ['required', 'exists:roles,id'],
            'name' => ['required', 'string', 'max:100'],
        ], [
            'role_id.required' => 'Role ID atau Role Code wajib ditentukan.',
            'role_id.exists' => 'Role yang dipilih tidak ditemukan dalam sistem.',
            'name.required' => 'Nama skill wajib diisi.',
            'name.max' => 'Nama skill maksimal 100 karakter.',
        ]);

        $trimmedName = trim((string) $validated['name']);
        if ($trimmedName === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Nama skill wajib diisi.',
                'errors' => ['name' => ['Nama skill wajib diisi.']],
            ], 422);
        }

        $duplicateExists = Skill::where('role_id', (int) $validated['role_id'])
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($trimmedName)])
            ->exists();

        if ($duplicateExists) {
            return response()->json([
                'status' => 'error',
                'message' => 'Skillset dengan nama tersebut sudah terdaftar pada role ini.',
                'errors' => ['name' => ['Skillset dengan nama tersebut sudah terdaftar pada role ini.']],
            ], 422);
        }

        $skill = Skill::create([
            'role_id' => (int) $validated['role_id'],
            'name' => $trimmedName,
        ]);
        $skill->load('role');

        AuditLogService::record(
            $request,
            'skill.create',
            'skill',
            "Menambahkan skillset '{$skill->name}' pada role ".($skill->role?->code ?? $skill->role_id).'.',
            [
                'target_type' => 'Skill',
                'target_id' => $skill->id,
                'new_values' => [
                    'role_id' => $skill->role_id,
                    'role_code' => $skill->role?->code,
                    'name' => $skill->name,
                ],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Item skillset berhasil ditambahkan ke role.',
            'data' => new SkillResource($skill),
        ], 201);
    }

    /**
     * Update an existing skill item.
     */
    public function update(Request $request, int|string $id): JsonResponse
    {
        $skill = Skill::with('role')->find($id);

        if (! $skill) {
            return response()->json([
                'status' => 'error',
                'message' => 'Skill tidak ditemukan.',
            ], 404);
        }

        $roleId = $request->input('role_id');
        if (! $roleId && $request->filled('role_code')) {
            $role = Role::where('code', strtoupper((string) $request->input('role_code')))->first();
            if ($role) {
                $roleId = $role->id;
            }
        }
        if ($roleId) {
            $request->merge(['role_id' => $roleId]);
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:100'],
            'role_id' => ['sometimes', 'required', 'exists:roles,id'],
        ], [
            'name.required' => 'Nama skill wajib diisi.',
            'name.max' => 'Nama skill maksimal 100 karakter.',
            'role_id.exists' => 'Role yang dipilih tidak ditemukan.',
        ]);

        $targetRoleId = (int) ($validated['role_id'] ?? $skill->role_id);
        $targetName = array_key_exists('name', $validated) ? trim((string) $validated['name']) : $skill->name;

        if ($targetName === '') {
            return response()->json([
                'status' => 'error',
                'message' => 'Nama skill wajib diisi.',
                'errors' => ['name' => ['Nama skill wajib diisi.']],
            ], 422);
        }

        $duplicateExists = Skill::where('role_id', $targetRoleId)
            ->where('id', '!=', $skill->id)
            ->whereRaw('LOWER(name) = ?', [mb_strtolower($targetName)])
            ->exists();

        if ($duplicateExists) {
            return response()->json([
                'status' => 'error',
                'message' => 'Skillset dengan nama tersebut sudah terdaftar pada role tujuan.',
                'errors' => ['name' => ['Skillset dengan nama tersebut sudah terdaftar pada role tujuan.']],
            ], 422);
        }

        $oldValues = [
            'role_id' => $skill->role_id,
            'role_code' => $skill->role?->code,
            'name' => $skill->name,
        ];

        $skill->update([
            'role_id' => $targetRoleId,
            'name' => $targetName,
        ]);
        $skill->load('role');

        AuditLogService::record(
            $request,
            'skill.update',
            'skill',
            "Memperbarui skillset '{$oldValues['name']}' menjadi '{$skill->name}' (role ".($skill->role?->code ?? $skill->role_id).').',
            [
                'target_type' => 'Skill',
                'target_id' => $skill->id,
                'old_values' => $oldValues,
                'new_values' => [
                    'role_id' => $skill->role_id,
                    'role_code' => $skill->role?->code,
                    'name' => $skill->name,
                ],
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Item skillset berhasil diperbarui.',
            'data' => new SkillResource($skill),
        ]);
    }

    /**
     * Remove an existing skill item.
     */
    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $skill = Skill::with('role')->find($id);

        if (! $skill) {
            return response()->json([
                'status' => 'error',
                'message' => 'Skill tidak ditemukan.',
            ], 404);
        }

        $oldValues = [
            'id' => $skill->id,
            'role_id' => $skill->role_id,
            'role_code' => $skill->role?->code,
            'name' => $skill->name,
        ];

        $skill->delete();

        AuditLogService::record(
            $request,
            'skill.delete',
            'skill',
            "Menghapus skillset '{$oldValues['name']}' dari role ".($oldValues['role_code'] ?? $oldValues['role_id']).'.',
            [
                'target_type' => 'Skill',
                'target_id' => $oldValues['id'],
                'old_values' => $oldValues,
            ]
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Item skillset berhasil dihapus.',
        ]);
    }
}

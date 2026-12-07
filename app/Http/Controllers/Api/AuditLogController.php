<?php

namespace App\Http\Controllers\Api;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AuditLogController extends Controller
{
    /**
     * List audit logs strictly visible to the authenticated viewer (strictly below viewer's role level).
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $viewer */
        $viewer = $request->user();
        $viewerRole = AuditLog::resolveUserRole($viewer);

        if (! $viewerRole || ! $viewerRole->canViewAuditLogs()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda tidak memiliki izin untuk melihat audit log.',
            ], 403);
        }

        $query = AuditLog::query()->visibleTo($viewer)->latest('id');

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $query->where(function ($q) use ($search) {
                $q->where('actor_name', 'like', "%{$search}%")
                    ->orWhere('actor_email', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('target_user_name', 'like', "%{$search}%")
                    ->orWhere('action', 'like', "%{$search}%");
            });
        }

        if ($request->filled('actor_role')) {
            $normalizedRole = UserRole::normalize((string) $request->input('actor_role'));
            if ($normalizedRole !== null) {
                $query->where('actor_role', $normalizedRole);
            }
        }

        if ($request->filled('module')) {
            $query->where('module', trim((string) $request->input('module')));
        }

        if ($request->filled('action')) {
            $query->where('action', trim((string) $request->input('action')));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', (string) $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', (string) $request->input('date_to'));
        }

        $perPage = max(1, min(100, (int) $request->input('per_page', 15)));
        $paginated = $query->paginate($perPage);

        $visibleRoles = array_map(
            fn (UserRole $r): array => [
                'value' => $r->value,
                'label' => $r->label(),
            ],
            UserRole::visibleAuditRolesFor($viewerRole)
        );

        return response()->json([
            'status' => 'success',
            'message' => 'Daftar audit log berhasil diambil.',
            'data' => $paginated->getCollection()->map(fn (AuditLog $log): array => $this->formatAuditLog($log))->values(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'per_page' => $paginated->perPage(),
                'total' => $paginated->total(),
                'viewer_role' => $viewerRole->value,
                'viewer_role_label' => $viewerRole->label(),
                'visible_roles' => $visibleRoles,
            ],
        ]);
    }

    /**
     * Show a single audit log detail if visible to the authenticated viewer.
     */
    public function show(Request $request, int $id): JsonResponse
    {
        /** @var User $viewer */
        $viewer = $request->user();
        $viewerRole = AuditLog::resolveUserRole($viewer);

        if (! $viewerRole || ! $viewerRole->canViewAuditLogs()) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda tidak memiliki izin untuk melihat audit log.',
            ], 403);
        }

        $log = AuditLog::find($id);
        if (! $log) {
            return response()->json([
                'status' => 'error',
                'message' => 'Data audit log tidak ditemukan.',
            ], 404);
        }

        if (! $log->isVisibleTo($viewer)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak. Anda tidak memiliki izin untuk melihat riwayat audit ini.',
            ], 403);
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Detail audit log berhasil diambil.',
            'data' => $this->formatAuditLog($log),
        ]);
    }

    /**
     * Format an AuditLog model for JSON responses.
     *
     * @return array<string, mixed>
     */
    protected function formatAuditLog(AuditLog $log): array
    {
        $actorRoleEnum = UserRole::tryFrom((string) $log->actor_role);
        $targetRoleEnum = $log->target_user_role ? UserRole::tryFrom((string) $log->target_user_role) : null;

        return [
            'id' => $log->id,
            'actor_id' => $log->actor_id,
            'actor_name' => $log->actor_name,
            'actor_email' => $log->actor_email,
            'actor_role' => $log->actor_role,
            'actor_role_label' => $actorRoleEnum?->label() ?? $log->actor_role,
            'action' => $log->action,
            'module' => $log->module,
            'description' => $log->description,
            'target_type' => $log->target_type,
            'target_id' => $log->target_id,
            'target_user_id' => $log->target_user_id,
            'target_user_name' => $log->target_user_name,
            'target_user_role' => $log->target_user_role,
            'target_user_role_label' => $targetRoleEnum?->label() ?? $log->target_user_role,
            'old_values' => $log->old_values,
            'new_values' => $log->new_values,
            'ip_address' => $log->ip_address,
            'created_at' => $log->created_at?->toISOString(),
        ];
    }
}

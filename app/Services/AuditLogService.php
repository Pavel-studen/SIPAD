<?php

namespace App\Services;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Http\Request;

class AuditLogService
{
    /**
     * Record an audit log entry for an auditable staff user action.
     *
     * @param  array<string, mixed>  $context
     */
    public static function record(
        Request|User|null $actorOrRequest,
        string $action,
        string $module,
        string $description,
        array $context = []
    ): ?AuditLog {
        $request = $actorOrRequest instanceof Request ? $actorOrRequest : null;
        $actor = $actorOrRequest instanceof Request
            ? $actorOrRequest->user()
            : $actorOrRequest;

        if (! $actor instanceof User) {
            return null;
        }

        $actorRole = AuditLog::resolveUserRole($actor);
        if (! $actorRole || ! $actorRole->isAuditableStaff()) {
            return null;
        }

        $targetUser = $context['target_user'] ?? null;
        if (! $targetUser instanceof User && ! empty($context['target_user_id'])) {
            $targetUser = User::find((int) $context['target_user_id']);
        }

        $targetUserId = $targetUser instanceof User
            ? $targetUser->id
            : ($context['target_user_id'] ?? null);
        $targetUserName = $targetUser instanceof User
            ? ($targetUser->name ?: $targetUser->email)
            : ($context['target_user_name'] ?? null);

        $targetUserRoleEnum = $targetUser instanceof User
            ? AuditLog::resolveUserRole($targetUser)
            : (isset($context['target_user_role'])
                ? UserRole::tryFrom(UserRole::normalize((string) $context['target_user_role']) ?? '')
                : null);

        $userAgent = $request?->userAgent();
        if (is_string($userAgent) && strlen($userAgent) > 255) {
            $userAgent = substr($userAgent, 0, 255);
        }

        return AuditLog::create([
            'actor_id' => $actor->id,
            'actor_name' => $actor->name ?: $actor->email,
            'actor_email' => $actor->email,
            'actor_role' => $actorRole->value,
            'actor_role_level' => $actorRole->hierarchyLevel(),
            'action' => $action,
            'module' => $module,
            'description' => $description,
            'target_type' => $context['target_type'] ?? null,
            'target_id' => isset($context['target_id']) ? (int) $context['target_id'] : null,
            'target_user_id' => $targetUserId ? (int) $targetUserId : null,
            'target_user_name' => $targetUserName,
            'target_user_role' => $targetUserRoleEnum?->value,
            'target_user_role_level' => $targetUserRoleEnum?->hierarchyLevel(),
            'old_values' => $context['old_values'] ?? null,
            'new_values' => $context['new_values'] ?? null,
            'ip_address' => $request?->ip(),
            'user_agent' => $userAgent,
        ]);
    }
}

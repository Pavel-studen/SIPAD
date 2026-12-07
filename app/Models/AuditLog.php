<?php

namespace App\Models;

use App\Enums\UserRole;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends Model
{
    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'actor_id',
        'actor_name',
        'actor_email',
        'actor_role',
        'actor_role_level',
        'action',
        'module',
        'description',
        'target_type',
        'target_id',
        'target_user_id',
        'target_user_name',
        'target_user_role',
        'target_user_role_level',
        'old_values',
        'new_values',
        'ip_address',
        'user_agent',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
            'actor_role_level' => 'integer',
            'target_user_role_level' => 'integer',
        ];
    }

    /**
     * Actor user who performed the action.
     *
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    /**
     * Optional target user affected by the action.
     *
     * @return BelongsTo<User, $this>
     */
    public function targetUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }

    /**
     * Resolve UserRole enum for a User model.
     */
    public static function resolveUserRole(?User $user): ?UserRole
    {
        if (! $user) {
            return null;
        }

        if ($user->user_role instanceof UserRole) {
            return $user->user_role;
        }

        $normalized = UserRole::normalize((string) $user->user_role);

        return $normalized ? UserRole::tryFrom($normalized) : null;
    }

    /**
     * Determine whether this audit log entry is visible to the given viewer.
     */
    public function isVisibleTo(User $viewer): bool
    {
        $viewerRole = self::resolveUserRole($viewer);
        if (! $viewerRole || ! $viewerRole->canViewAuditLogs()) {
            return false;
        }

        $level = $viewerRole->hierarchyLevel();

        return (int) $this->actor_role_level < $level
            && ($this->target_user_role_level === null || (int) $this->target_user_role_level < $level);
    }

    /**
     * Scope audit logs strictly to records involving actors and target users below viewer's role level.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeVisibleTo(Builder $query, User $viewer): Builder
    {
        $viewerRole = self::resolveUserRole($viewer);
        if (! $viewerRole || ! $viewerRole->canViewAuditLogs()) {
            return $query->whereRaw('1 = 0');
        }

        $level = $viewerRole->hierarchyLevel();

        return $query->where('actor_role_level', '<', $level)
            ->where(function (Builder $q) use ($level) {
                $q->whereNull('target_user_role_level')
                    ->orWhere('target_user_role_level', '<', $level);
            });
    }
}

<?php

namespace App\Http\Resources;

use App\Enums\UserRole;
use App\Models\AppSetting;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $roleEnum = $this->user_role instanceof UserRole
            ? $this->user_role
            : ($this->user_role ? UserRole::tryFrom((string) $this->user_role) : null);

        $hasStudentProfile = $this->relationLoaded('studentProfile') && $this->studentProfile !== null;
        $isLocked = $this->relationLoaded('evaluation') && (bool) ($this->evaluation?->is_locked ?? false);
        $isBypass = (bool) ($this->studentProfile?->is_bypass ?? false);

        $hasProfile = false;
        if ($hasStudentProfile && (bool) $this->studentProfile->role_1_id) {
            if ($isBypass) {
                $hasProfile = true;
            } else {
                $isRole2Required = $request->attributes->get('_is_role_2_required');
                if ($isRole2Required === null) {
                    $isRole2Required = AppSetting::isRole2Required();
                    $request->attributes->set('_is_role_2_required', $isRole2Required);
                }
                $hasProfile = ! $isRole2Required || (bool) $this->studentProfile->role_2_id;
            }
        }

        return [
            'id' => $this->id,
            'name' => $this->name,
            'nip' => $this->nip,
            'email' => $this->email,
            'google_id_sub' => $this->google_id_sub,
            'user_role' => $roleEnum?->value ?? (string) $this->user_role,
            'role' => $roleEnum?->value ?? (string) $this->user_role,
            'role_label' => $roleEnum?->label(),
            'avatar_link' => $this->avatar_link,
            'status' => $this->status,
            'is_bypass' => $isBypass,
            'has_profile' => $hasProfile,
            'is_locked' => $isLocked,
            'student_profile' => new StudentProfileResource($this->whenLoaded('studentProfile')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}

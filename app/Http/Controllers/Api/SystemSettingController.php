<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppSetting;
use App\Services\AuditLogService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SystemSettingController extends Controller
{
    /**
     * Get system configuration parameters from app_settings.
     */
    public function index(Request $request): JsonResponse
    {
        $allSettings = AppSetting::all()->pluck('value', 'key')->toArray();

        $rawRole2 = $allSettings['is_role_2_required'] ?? $allSettings['is_role_2_mandatory'] ?? 'false';
        $isRole2Required = in_array(strtolower((string) $rawRole2), ['true', '1', 'wajib', 'yes'], true);

        return response()->json([
            'status' => 'success',
            'message' => 'Parameter konfigurasi sistem berhasil diambil.',
            'data' => [
                'is_role_2_required' => $isRole2Required,
                'is_role_2_required_label' => $isRole2Required ? 'wajib' : 'opsional',
                'registration_timeline' => $allSettings['registration_timeline'] ?? null,
                'team_release_date' => $allSettings['team_release_date'] ?? null,
                'registration_terms' => $allSettings['registration_terms'] ?? null,
                'registration_status' => $allSettings['registration_status'] ?? 'open',
                'academic_year' => $allSettings['academic_year'] ?? null,
                'all_settings' => $allSettings,
            ],
        ]);
    }

    /**
     * Update system configuration parameters (is_role_2_required toggle, timeline, terms).
     */
    public function update(Request $request): JsonResponse
    {
        $boolRole2Validator = function (string $attribute, mixed $value, \Closure $fail): void {
            if (is_bool($value)) {
                return;
            }
            $str = is_scalar($value) ? strtolower(trim((string) $value)) : '';
            if (! in_array($str, ['true', 'false', '1', '0', 'wajib', 'opsional', 'yes', 'no'], true)) {
                $fail('Nilai pengaturan Role 2 tidak valid.');
            }
        };

        $isoDateValidator = function (string $attribute, mixed $value, \Closure $fail): void {
            if ($value === null || $value === '') {
                return;
            }
            $str = trim((string) $value);
            $dt = \DateTime::createFromFormat('Y-m-d', $str);
            if (! $dt || $dt->format('Y-m-d') !== $str) {
                $fail('Format tanggal harus YYYY-MM-DD yang valid.');
            }
        };

        $request->validate([
            'is_role_2_required' => ['nullable', $boolRole2Validator],
            'is_role_2_mandatory' => ['nullable', $boolRole2Validator],
            'registration_timeline' => ['nullable', 'string', 'max:255'],
            'registration_terms' => ['nullable', 'string', 'max:255'],
            'registration_status' => ['nullable', 'string', 'in:open,closed'],
            'academic_year' => ['nullable', 'string', 'max:50'],
            'registration_start_date' => ['nullable', 'string', $isoDateValidator],
            'registration_end_date' => ['nullable', 'string', $isoDateValidator],
            'team_release_date_iso' => ['nullable', 'string', $isoDateValidator],
            'settings' => ['nullable', 'array'],
            'settings.registration_start_date' => ['nullable', 'string', $isoDateValidator],
            'settings.registration_end_date' => ['nullable', 'string', $isoDateValidator],
            'settings.team_release_date_iso' => ['nullable', 'string', $isoDateValidator],
        ]);

        if ($request->has('registration_timeline') && $request->input('registration_timeline') !== null) {
            if (trim((string) $request->input('registration_timeline')) === '') {
                return response()->json([
                    'status' => 'error',
                    'message' => 'Jadwal pendaftaran tidak boleh kosong.',
                    'errors' => ['registration_timeline' => ['Jadwal pendaftaran tidak boleh kosong.']],
                ], 422);
            }
        }

        $settingsPayload = $request->has('settings') && is_array($request->input('settings'))
            ? (array) $request->input('settings')
            : [];

        $regStart = $request->input('registration_start_date') ?? ($settingsPayload['registration_start_date'] ?? null);
        $regEnd = $request->input('registration_end_date') ?? ($settingsPayload['registration_end_date'] ?? null);
        $releaseIso = $request->input('team_release_date_iso') ?? ($settingsPayload['team_release_date_iso'] ?? null);

        if ($regStart && $regEnd && $regEnd < $regStart) {
            return response()->json([
                'status' => 'error',
                'message' => 'Rentang jadwal pendaftaran tidak valid: tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
                'errors' => [
                    'registration_end_date' => ['Rentang jadwal pendaftaran tidak valid: tanggal selesai tidak boleh lebih awal dari tanggal mulai.'],
                ],
            ], 422);
        }

        $effectiveRegStart = $regStart ?? $regEnd;
        if ($releaseIso && $effectiveRegStart && $releaseIso < $effectiveRegStart) {
            return response()->json([
                'status' => 'error',
                'message' => 'Tanggal rilis tim tidak boleh lebih awal dari jadwal pendaftaran.',
                'errors' => [
                    'team_release_date_iso' => ['Tanggal rilis tim tidak boleh lebih awal dari jadwal pendaftaran.'],
                ],
            ], 422);
        }

        $oldSettings = AppSetting::all()->pluck('value', 'key')->toArray();

        DB::transaction(function () use ($request, $settingsPayload) {
            // 1. Toggle is_role_2_required (wajib / opsional)
            if ($request->has('is_role_2_required') || $request->has('is_role_2_mandatory')) {
                $raw = $request->input('is_role_2_required') ?? $request->input('is_role_2_mandatory');
                $isRequired = is_bool($raw)
                    ? $raw
                    : in_array(strtolower(trim((string) $raw)), ['true', '1', 'wajib', 'yes'], true);

                $strValue = $isRequired ? 'true' : 'false';

                AppSetting::setValue('is_role_2_required', $strValue);
                AppSetting::setValue('is_role_2_mandatory', $strValue);
            }

            // 2. Timeline / jadwal pendaftaran
            if ($request->has('registration_timeline')) {
                AppSetting::setValue('registration_timeline', (string) $request->input('registration_timeline'));
            }

            // 3. Info syarat pendaftaran
            if ($request->has('registration_terms')) {
                AppSetting::setValue('registration_terms', (string) $request->input('registration_terms'));
            }

            // 4. Status pendaftaran & tahun akademik
            if ($request->has('registration_status')) {
                AppSetting::setValue('registration_status', (string) $request->input('registration_status'));
            }

            if ($request->has('academic_year')) {
                AppSetting::setValue('academic_year', (string) $request->input('academic_year'));
            }

            foreach (['registration_start_date', 'registration_end_date', 'team_release_date_iso'] as $dateKey) {
                if ($request->filled($dateKey)) {
                    AppSetting::setValue($dateKey, (string) $request->input($dateKey));
                }
            }

            // 5. Batch custom settings jika disediakan
            if (! empty($settingsPayload)) {
                foreach ($settingsPayload as $k => $v) {
                    AppSetting::setValue((string) $k, is_scalar($v) ? (string) $v : json_encode($v));
                }
            }
        });

        $newSettings = AppSetting::all()->pluck('value', 'key')->toArray();
        AuditLogService::record(
            $request,
            'setting.update',
            'setting',
            'Memperbarui parameter konfigurasi sistem.',
            [
                'target_type' => 'AppSetting',
                'old_values' => array_intersect_key($oldSettings, array_flip(['is_role_2_required', 'registration_timeline', 'team_release_date', 'academic_year', 'registration_terms'])),
                'new_values' => array_intersect_key($newSettings, array_flip(['is_role_2_required', 'registration_timeline', 'team_release_date', 'academic_year', 'registration_terms'])),
            ]
        );

        return $this->index($request);
    }
}

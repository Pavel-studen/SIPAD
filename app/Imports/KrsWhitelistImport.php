<?php

namespace App\Imports;

use App\Enums\UserRole;
use App\Models\Role;
use App\Models\StudentProfile;
use App\Models\StudentRoleEvaluation;
use App\Models\User;
use App\Rules\NimFormat;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Concerns\SkipsEmptyRows;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class KrsWhitelistImport implements SkipsEmptyRows, ToCollection, WithHeadingRow
{
    /**
     * @var list<User>
     */
    protected array $importedUsers = [];

    /**
     * @var list<array{row: int, error: string, data: array<string, mixed>}>
     */
    protected array $errors = [];

    public function __construct(protected ?int $actorId = null) {}

    /**
     * Process collection of rows.
     *
     * @param  Collection<int, Collection<string, mixed>>  $rows
     */
    public function collection(Collection $rows): void
    {
        $validRoleIds = Role::query()->pluck('id')->map(fn ($id): int => (int) $id)->all();
        $rowIndex = 1; // Row 1 is heading

        foreach ($rows as $row) {
            $rowIndex++;
            $data = $row->toArray();

            $rawEmail = $this->extractColumnValue($data, ['email', 'e_mail', 'mail', 'alamat_email', 'email_ugm', 'email_mahasiswa']);
            $email = $rawEmail !== null ? strtolower($rawEmail) : null;
            $nim = $this->extractColumnValue($data, ['nim', 'no_mhs', 'nomor_induk_mahasiswa', 'student_id', 'npm']);
            $name = $this->extractColumnValue($data, ['name', 'nama', 'nama_mahasiswa', 'nama_lengkap', 'fullname']);
            $rawUserRole = $this->extractColumnValue($data, ['user_role', 'role', 'peran', 'peran_akses', 'role_akses']);
            $rawFinalRoleId = $this->extractColumnValue($data, ['student_final_role_id', 'final_role_id', 'role_1_id', 'student_role_id', 'role_id']);

            // Fallback for unkeyed / position-based columns
            if ($email === null && isset($data[0]) && filter_var($data[0], FILTER_VALIDATE_EMAIL)) {
                $email = strtolower(trim((string) $data[0]));
                $nim = $this->normalizeOptionalValue($data[1] ?? null);
                $name = $this->normalizeOptionalValue($data[2] ?? null);
                $rawUserRole = $this->normalizeOptionalValue($data[3] ?? null);
                $rawFinalRoleId = $this->normalizeOptionalValue($data[4] ?? null);
            }

            if (! $email || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $this->errors[] = [
                    'row' => $rowIndex,
                    'error' => 'Format email tidak valid atau kolom email kosong.',
                    'data' => $data,
                ];

                continue;
            }

            if ($nim !== null && ! NimFormat::isValid($nim)) {
                $this->errors[] = [
                    'row' => $rowIndex,
                    'error' => "Format NIM '{$nim}' tidak valid. Format yang benar: 12/123456/SV/12345 (2 digit angka/6 digit angka/2 huruf/5 digit angka).",
                    'data' => $data,
                ];

                continue;
            }

            $userRole = UserRole::Student;
            if ($rawUserRole !== null) {
                $normalizedUserRole = UserRole::normalize($rawUserRole);
                if ($normalizedUserRole === null) {
                    $this->errors[] = [
                        'row' => $rowIndex,
                        'error' => "Peran pengguna (user_role) '{$rawUserRole}' tidak valid. Pilihan valid: student, lecturer, admin, assistant, practitioner.",
                        'data' => $data,
                    ];

                    continue;
                }

                $userRole = UserRole::from($normalizedUserRole);
            }

            $finalRoleId = null;
            if ($rawFinalRoleId !== null) {
                if (preg_match('/^[1-9]\d*$/', $rawFinalRoleId) !== 1) {
                    $this->errors[] = [
                        'row' => $rowIndex,
                        'error' => "Format student_final_role_id '{$rawFinalRoleId}' tidak valid. Harus berupa angka ID role yang valid.",
                        'data' => $data,
                    ];

                    continue;
                }

                $finalRoleId = (int) $rawFinalRoleId;
                if (! in_array($finalRoleId, $validRoleIds, true)) {
                    $this->errors[] = [
                        'row' => $rowIndex,
                        'error' => "Nilai student_final_role_id '{$finalRoleId}' tidak ditemukan pada tabel roles.",
                        'data' => $data,
                    ];

                    continue;
                }

                if ($userRole !== UserRole::Student) {
                    $this->errors[] = [
                        'row' => $rowIndex,
                        'error' => "Kolom student_final_role_id hanya dapat diisi untuk pengguna dengan peran 'student'.",
                        'data' => $data,
                    ];

                    continue;
                }
            }

            DB::transaction(function () use ($email, $name, $nim, $userRole, $finalRoleId) {
                $userAttributes = [
                    'user_role' => $userRole,
                    'status' => 'active',
                ];

                if ($name !== null) {
                    $userAttributes['name'] = $name;
                }

                $user = User::updateOrCreate(
                    ['email' => $email],
                    $userAttributes
                );

                if ($userRole === UserRole::Student) {
                    $profileAttributes = [
                        'is_bypass' => false,
                    ];

                    if ($nim !== null) {
                        $profileAttributes['nim'] = $nim;
                    }

                    if ($finalRoleId !== null) {
                        $profileAttributes['role_1_id'] = $finalRoleId;
                    }

                    StudentProfile::updateOrCreate(
                        ['user_id' => $user->id],
                        $profileAttributes
                    );

                    if ($finalRoleId !== null) {
                        $evaluationAttributes = [
                            'final_role_id' => $finalRoleId,
                        ];

                        if ($this->actorId !== null) {
                            $evaluationAttributes['updated_by'] = $this->actorId;
                        }

                        StudentRoleEvaluation::updateOrCreate(
                            ['user_id' => $user->id],
                            $evaluationAttributes
                        );
                    }
                }

                $this->importedUsers[] = $user;
            });
        }
    }

    /**
     * Normalize an optional cell value without treating '0' as empty.
     */
    protected function normalizeOptionalValue(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $trimmed = trim((string) $value);

        return $trimmed === '' ? null : $trimmed;
    }

    /**
     * Extract the first non-empty value matching the candidate header keys.
     *
     * @param  array<string|int, mixed>  $data
     * @param  list<string>  $keys
     */
    protected function extractColumnValue(array $data, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $data)) {
                $value = $this->normalizeOptionalValue($data[$key]);
                if ($value !== null) {
                    return $value;
                }
            }
        }

        return null;
    }

    /**
     * Get the count of successfully imported users.
     */
    public function getImportedCount(): int
    {
        return count($this->importedUsers);
    }

    /**
     * Get the imported User instances.
     *
     * @return list<User>
     */
    public function getImportedUsers(): array
    {
        return $this->importedUsers;
    }

    /**
     * Get errors encountered during import.
     *
     * @return list<array{row: int, error: string, data: array<string, mixed>}>
     */
    public function getErrors(): array
    {
        return $this->errors;
    }
}

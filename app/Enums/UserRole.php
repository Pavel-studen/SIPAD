<?php

namespace App\Enums;

enum UserRole: string
{
    case Student = 'student';
    case Lecturer = 'lecturer';
    case Admin = 'admin';
    case Assistant = 'assistant';
    case Practitioner = 'practitioner';

    /**
     * Normalize input role string (supports both Indonesian and English aliases).
     */
    public static function normalize(string $input): ?string
    {
        $normalized = strtolower(trim($input));

        return match ($normalized) {
            'student', 'mahasiswa' => self::Student->value,
            'lecturer', 'dosen', 'dosen_pengampu' => self::Lecturer->value,
            'admin', 'full_admin', 'master_admin', 'full admin' => self::Admin->value,
            'assistant', 'asisten', 'asprak', 'asisten_praktikum', 'asisten praktikum' => self::Assistant->value,
            'practitioner', 'praktisi', 'praktisi_industri', 'praktisi industri' => self::Practitioner->value,
            default => null,
        };
    }

    /**
     * Get human-readable Indonesian label.
     */
    public function label(): string
    {
        return match ($this) {
            self::Student => 'Mahasiswa',
            self::Lecturer => 'Dosen Pengampu',
            self::Admin => 'Admin (Full)',
            self::Assistant => 'Asisten Praktikum',
            self::Practitioner => 'Praktisi Industri',
        };
    }

    /**
     * Get role hierarchy level (higher value = higher authority).
     */
    public function hierarchyLevel(): int
    {
        return match ($this) {
            self::Admin => 4,
            self::Lecturer => 3,
            self::Practitioner => 2,
            self::Assistant => 1,
            self::Student => 0,
        };
    }

    /**
     * Whether actions performed by this role are recorded in staff audit logs.
     */
    public function isAuditableStaff(): bool
    {
        return in_array($this, [
            self::Admin,
            self::Lecturer,
            self::Practitioner,
            self::Assistant,
        ], true);
    }

    /**
     * Whether this role is allowed to access the audit log viewer.
     */
    public function canViewAuditLogs(): bool
    {
        return $this->hierarchyLevel() >= self::Lecturer->hierarchyLevel();
    }

    /**
     * Auditable staff roles strictly below the given viewer's hierarchy level.
     *
     * @return list<self>
     */
    public static function visibleAuditRolesFor(self $viewer): array
    {
        if (! $viewer->canViewAuditLogs()) {
            return [];
        }

        $viewerLevel = $viewer->hierarchyLevel();

        return array_values(array_filter(
            [self::Lecturer, self::Practitioner, self::Assistant],
            fn (self $role): bool => $role->hierarchyLevel() < $viewerLevel
        ));
    }
}

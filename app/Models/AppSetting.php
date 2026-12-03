<?php

namespace App\Models;

use Database\Factories\AppSettingFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AppSetting extends Model
{
    /** @use HasFactory<AppSettingFactory> */
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'key',
        'value',
    ];

    /**
     * Get a setting value by key.
     */
    public static function getValue(string $key, ?string $default = null): ?string
    {
        $setting = static::where('key', $key)->first();

        return $setting ? $setting->value : $default;
    }

    /**
     * Set a setting value by key.
     */
    public static function setValue(string $key, ?string $value): static
    {
        return static::updateOrCreate(
            ['key' => $key],
            ['value' => $value]
        );
    }

    /**
     * Determine whether selecting a second role is mandatory by system settings.
     */
    public static function isRole2Required(): bool
    {
        $settings = static::whereIn('key', ['is_role_2_required', 'is_role_2_mandatory'])
            ->pluck('value', 'key');

        $rawRole2 = $settings['is_role_2_required'] ?? $settings['is_role_2_mandatory'] ?? 'false';

        return in_array(strtolower((string) $rawRole2), ['true', '1', 'wajib', 'yes'], true);
    }
}

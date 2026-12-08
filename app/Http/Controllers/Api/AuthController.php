<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Socialite\Facades\Socialite;
use Throwable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function showLoginForm()
    {
        return view('auth.login');
    }
    /**
     * Get the Google OAuth redirect URL.
     */
    public function googleRedirect(Request $request): JsonResponse
    {
        $driver = Socialite::driver('google')->stateless();

        if ($request->filled('redirect_uri')) {
            $driver->redirectUrl((string) $request->input('redirect_uri'));
        }

        if ($request->input('platform') === 'mobile' || $request->boolean('mobile')) {
            $driver->with(['state' => 'sipad_mobile']);
        }

        $url = $driver->redirect()->getTargetUrl();

        return response()->json([
            'status' => 'success',
            'message' => 'URL redirect Google OAuth berhasil dibuat.',
            'url' => $url,
        ]);
    }

    /**
     * Handle the Google OAuth callback (via code or token).
     */
    public function googleCallback(Request $request)
    {
        $code = $request->input('code');
        $token = $request->input('token') ?? $request->input('access_token');

        if (! $code && ! $token) {
            return response()->json([
                'status' => 'error',
                'message' => 'Authorization code atau access token dari Google wajib disertakan.',
            ], 422);
        }

        try {
            $driver = Socialite::driver('google')->stateless();

            if ($request->filled('redirect_uri')) {
                $driver->redirectUrl((string) $request->input('redirect_uri'));
            }

            if ($token) {
                $googleUser = $driver->userFromToken((string) $token);
            } else {
                $googleUser = $driver->user();
            }
        } catch (Throwable $e) {
            return response()->json([
                'status' => 'error',
                'message' => 'Gagal memverifikasi akun Google: '.$e->getMessage(),
            ], 400);
        }

        // 1. Verifikasi status email dari Google OAuth
        $rawUser = method_exists($googleUser, 'getRaw') ? $googleUser->getRaw() : ($googleUser->user ?? []);
        $isVerified = filter_var($rawUser['email_verified'] ?? $rawUser['verified_email'] ?? false, FILTER_VALIDATE_BOOLEAN);

        if (! $isVerified) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak, email belum diverifikasi oleh Google.',
            ], 403);
        }

        // 2. Verifikasi domain mail.ugm.ac.id
       $email = strtolower(trim((string) $googleUser->getEmail()));

        $allowedDomains = [
            '@mail.ugm.ac.id',
            '@ugm.ac.id',
        ];

        $allowed = false;

        foreach ($allowedDomains as $domain) {
            if (str_ends_with($email, $domain)) {
                $allowed = true;
                break;
            }
        }

        if (! $allowed) {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak, hanya email dengan domain @mail.ugm.ac.id atau @ugm.ac.id yang diizinkan untuk login.',
            ], 403);
        }

        // 3. Verifikasi whitelist KRS (Tabel users dengan status = 'active')
        $user = User::where('email', $email)->first();

        if (! $user || $user->status !== 'active') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akses ditolak, email tidak terdaftar pada KRS aktif.',
            ], 403);
        }

        // 4. Update data Google pada user yang terdaftar
        $user->google_id_sub = (string) $googleUser->getId();
        $user->avatar_link = $googleUser->getAvatar();

        if (empty($user->name) && ! empty($googleUser->getName())) {
            $user->name = (string) $googleUser->getName();
        }

        if (! $user->email_verified_at) {
            $user->email_verified_at = now();
        }

        $user->save();

        // 5. Jika callback berasal dari web, arahkan kembali ke aplikasi Android.
        if ($request->routeIs('auth.google.callback.web')) {
            $exchangeCode = Str::random(64);

            Cache::put(
                'sso_exchange:'.hash('sha256', $exchangeCode),
                $user->id,
                now()->addMinutes(2)
            );

            return redirect()->away(
                'com.example.sipad://auth/callback?code='.urlencode($exchangeCode)
            );
        }

        // 6. Callback API tetap menghasilkan JSON dan token Sanctum.
        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => 'Autentikasi SSO UGM berhasil.',
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user->load(['studentProfile', 'evaluation'])),
        ]);
    }

    /**
     * Get the authenticated user profile.
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load(['studentProfile', 'evaluation']);

        return response()->json([
            'status' => 'success',
            'message' => 'Data profil pengguna yang sedang login berhasil diambil.',
            'data' => new UserResource($user),
        ]);
    }

    /**
     * Log out user by revoking current access token.
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'status' => 'success',
            'message' => 'Berhasil logout, token telah dihapus.',
        ]);
    }

    /**
     * Exchange temporary SSO code for Sanctum token.
     */
    public function exchangeCode(Request $request): JsonResponse
    {
        $request->validate([
            'code' => ['required', 'string'],
        ]);

        $code = $request->input('code');

        $cacheKey = 'sso_exchange:'.hash('sha256', $code);

        // Mengambil sekaligus menghapus kode agar hanya bisa digunakan sekali.
        $userId = Cache::pull($cacheKey);

        if (! $userId) {
            return response()->json([
                'status' => 'error',
                'message' => 'Kode autentikasi tidak valid atau sudah kedaluwarsa.',
            ], 401);
        }

        $user = User::find($userId);

        if (! $user || $user->status !== 'active') {
            return response()->json([
                'status' => 'error',
                'message' => 'Akun tidak ditemukan atau sudah tidak aktif.',
            ], 403);
        }

        $token = $user->createToken('android-auth-token')->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => 'Autentikasi SIPAD berhasil.',
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => new UserResource($user->load('studentProfile')),
        ]);
    }
}

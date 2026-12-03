@php
    $isGreen = request()->is('dosen*', 'lecturer*', 'master-admin*', 'praktisi*', 'practitioner*', 'asisten*', 'asprak*');
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <title>404 Not found! — SIPAD</title>

    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Montserrat:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400;1,500&display=swap" rel="stylesheet">

    @vite(['resources/css/app.css'])
</head>
<body class="bg-white text-[#181C1F] min-h-dvh flex flex-col antialiased selection:bg-[#C0DDF9] selection:text-[#045DDA]">
    <!-- Top Header matching Error Biru.png / Error Ijo.png -->
    <header id="sipad-404-header" class="{{ $isGreen ? 'bg-[#308242]' : 'bg-[#0773DF]' }} text-white h-[60px] sm:h-[68px] w-full shrink-0 shadow-xs transition-colors">
        <div class="max-w-[1280px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-3">
            <a
                href="/"
                class="inline-flex items-center py-1 hover:opacity-90 transition shrink-0"
                title="Kembali ke Beranda SIPAD"
            >
                <img src="/assets/logos/logo-white.svg" alt="SIPAD" class="h-[24px] sm:h-[28px] w-auto object-contain block" />
            </a>

            <div id="sipad-404-header-right" class="flex items-center gap-2.5 sm:gap-3.5">
                <a
                    href="/landing"
                    class="bg-white hover:bg-[#F0F7FF] text-[#486284] font-mono font-bold text-[12px] sm:text-[13px] px-5 sm:px-7 py-1.5 rounded-[5px] transition shadow-2xs"
                >
                    LOGIN
                </a>
            </div>
        </div>
    </header>

    <!-- Main 2-Column 404 Area matching Error Biru.png / Error Ijo.png -->
    <main class="flex-1 flex items-center justify-center px-6 sm:px-10 py-14">
        <div class="w-full max-w-[920px] grid grid-cols-1 md:grid-cols-2 items-center gap-10 md:gap-14">
            <div class="space-y-3 text-center md:text-left">
                <h1 class="text-[36px] sm:text-[48px] font-bold text-[#486284] tracking-tight leading-tight">
                    404 Not found!
                </h1>
                <p class="text-[15px] sm:text-[17px] text-[#7D92AE] font-normal">
                    Nothing but dead flowers here....
                </p>
                <div class="pt-4">
                    <a
                        id="sipad-404-back-link"
                        href="/"
                        class="inline-flex items-center gap-2 border {{ $isGreen ? 'border-[#8DD99D] hover:border-[#308242] hover:bg-[#EAF6EC] hover:text-[#308242]' : 'border-[#83B9EF] hover:border-[#0773DF] hover:bg-[#F0F7FF] hover:text-[#0773DF]' }} text-[#486284] text-[13px] font-semibold px-4 py-2 rounded-[6px] min-h-[40px] transition"
                    >
                        <span>&larr; Kembali ke Beranda</span>
                    </a>
                </div>
            </div>

            <div class="flex justify-center">
                <img
                    id="sipad-404-hero-logo"
                    src="{{ $isGreen ? '/assets/logos/logo-green.svg' : '/assets/logos/logo-blue.svg' }}"
                    alt="SIPAD"
                    class="w-full max-w-[260px] sm:max-w-[340px] h-auto object-contain block"
                />
            </div>
        </div>
    </main>

    <!-- Bottom Footer matching Error Biru.png / Error Ijo.png -->
    <footer class="py-5 px-4 text-center text-[13px] sm:text-[14px] font-medium text-[#486284] shrink-0">
        Made with <span class="text-red-500" aria-label="love">&#10084;&#65039;</span> by Tim PAD 5
    </footer>

    <script>
        (async function () {
            try {
                const token = window.localStorage.getItem('sipad_auth_token');
                if (!token) return;

                const res = await fetch('/api/v1/auth/me', {
                    headers: {
                        'Accept': 'application/json',
                        'Authorization': 'Bearer ' + token
                    }
                });
                if (!res.ok) return;

                const json = await res.json();
                const user = json && json.data ? json.data : null;
                if (!user) return;

                const userRole = String(user.user_role || user.role || 'student').toLowerCase();
                const useGreenTheme = ['admin', 'lecturer', 'practitioner', 'assistant'].includes(userRole);

                const headerEl = document.getElementById('sipad-404-header');
                const heroLogoEl = document.getElementById('sipad-404-hero-logo');
                const backLinkEl = document.getElementById('sipad-404-back-link');

                if (useGreenTheme) {
                    if (headerEl) {
                        headerEl.classList.remove('bg-[#0773DF]');
                        headerEl.classList.add('bg-[#308242]');
                    }
                    if (heroLogoEl) {
                        heroLogoEl.src = '/assets/logos/logo-green.svg';
                    }
                    if (backLinkEl) {
                        backLinkEl.className = 'inline-flex items-center gap-2 border border-[#8DD99D] hover:border-[#308242] hover:bg-[#EAF6EC] hover:text-[#308242] text-[#486284] text-[13px] font-semibold px-4 py-2 rounded-[6px] min-h-[40px] transition';
                    }
                }

                const container = document.getElementById('sipad-404-header-right');
                if (!container) return;

                const name = user.name || 'Pengguna';
                const role = user.role_label || 'Mahasiswa';
                const idCode = (user.student_profile && user.student_profile.nim) ? user.student_profile.nim : '';
                const tag = idCode ? role + ' - ' + idCode : role;

                const wrapper = document.createElement('a');
                wrapper.href = '/';
                wrapper.className = 'flex items-center gap-2.5 sm:gap-3.5 py-1.5 pl-2 pr-1 rounded-full hover:bg-white/10 transition min-h-[44px]';

                const labelDesktop = document.createElement('span');
                labelDesktop.className = 'hidden sm:inline font-mono text-[12px] md:text-[13px] font-medium text-white truncate max-w-[300px] md:max-w-[460px]';
                labelDesktop.textContent = name + ' (' + tag + ')';

                const labelMobile = document.createElement('span');
                labelMobile.className = 'sm:hidden font-mono text-[11.5px] font-medium text-white truncate max-w-[140px]';
                labelMobile.textContent = name;

                const avatarWrap = document.createElement('span');
                avatarWrap.className = 'w-[36px] h-[36px] sm:w-[40px] sm:h-[40px] rounded-full bg-white overflow-hidden shrink-0 border border-white/70 shadow-xs flex items-center justify-center';

                if (user.avatar_link) {
                    const img = document.createElement('img');
                    img.src = user.avatar_link;
                    img.alt = 'Foto profil';
                    img.className = 'w-full h-full object-cover';
                    avatarWrap.appendChild(img);
                } else {
                    const strokeHex = useGreenTheme ? '#308242' : '#0773DF';
                    avatarWrap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="' + strokeHex + '" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" class="w-5 h-5"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>';
                }

                const chevron = document.createElement('span');
                chevron.className = 'text-white/95';
                chevron.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" class="w-3.5 h-3.5"><path d="m6 9 6 6 6-6"/></svg>';

                wrapper.appendChild(labelDesktop);
                wrapper.appendChild(labelMobile);
                wrapper.appendChild(avatarWrap);
                wrapper.appendChild(chevron);

                container.replaceChildren(wrapper);
            } catch (e) {
                // Keep default LOGIN button on any error
            }
        })();
    </script>
</body>
</html>

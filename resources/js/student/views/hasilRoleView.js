import {
    flower5Petal,
    flower8Petal,
    flowerStar6Petal,
    roleIcon,
} from '../icons.js';
import {
    escapeHtml,
    normalizeRoleCode,
    roleCardCornerCode,
    roleModalSectionTitle,
} from '../utils.js';

function resolveRoleCardSvgPath(codeOrName) {
    const code = normalizeRoleCode(codeOrName);
    switch (code) {
        case 'PM':
            return '/assets/cards/role-pm.svg';
        case 'UIUX':
            return '/assets/cards/role-uiux.svg';
        case 'FE':
            return '/assets/cards/role-fe.svg';
        case 'BE':
            return '/assets/cards/role-be.svg';
        default:
            return '/assets/cards/card-default-unknown.svg';
    }
}

function renderMobileTeamDetailPage(state) {
    const team = state.myTeam?.data?.team;
    const members = Array.isArray(team?.members) ? team.members : [];
    const roleSections = [
        { code: 'UIUX', label: 'UI/UX' },
        { code: 'BE', label: 'Backend' },
        { code: 'FE', label: 'Frontend' },
        { code: 'PM', label: 'Project Manager' },
    ];
    const otherMembers = members.filter(
        (m) => !['UIUX', 'BE', 'FE', 'PM'].includes(normalizeRoleCode(m.final_role?.code || m.final_role?.name))
    );
    if (otherMembers.length > 0) {
        roleSections.push({ code: 'OTHER', label: roleModalSectionTitle('OTHER'), members: otherMembers });
    }

    const project = team?.project;
    const supervisor = team?.supervisor;

    return `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <div class="space-y-3">
                ${roleSections.map((sec) => {
                    const matched = sec.members || members.filter(
                        (m) => normalizeRoleCode(m.final_role?.code || m.final_role?.name) === sec.code
                    );
                    return `
                        <div class="space-y-1.5">
                            <p class="text-[14px] font-bold text-[#486284]">${escapeHtml(sec.label)}</p>
                            ${matched.length === 0 ? `
                                <div class="bg-[#EDF5FE] rounded-[12px] px-4 py-3 flex items-center gap-3.5 text-[#5F7693]">
                                    ${roleIcon(sec.code, 'w-7 h-7 text-[#0773DF]/50 shrink-0')}
                                    <div class="min-w-0">
                                        <p class="text-[13.5px] font-medium italic">Belum ada anggota</p>
                                        <p class="text-[12px]">NIM -</p>
                                    </div>
                                </div>
                            ` : matched.map((member) => {
                                const isSelf = Number(member.user_id) === Number(state.user?.id);
                                return `
                                    <div class="bg-[#EDF5FE] rounded-[12px] px-4 py-3 flex items-center gap-3.5">
                                        ${roleIcon(sec.code, 'w-7 h-7 text-[#0773DF] shrink-0')}
                                        <div class="min-w-0 flex-1">
                                            <p class="text-[14px] font-medium text-[#181C1F] truncate">
                                                ${escapeHtml(member.name || member.email || 'Mahasiswa')}${isSelf ? ' <span class="text-[11px] font-semibold text-[#0773DF]">(Kamu)</span>' : ''}
                                            </p>
                                            <p class="text-[12px] text-[#486284] tabular-nums truncate">
                                                NIM ${escapeHtml(member.nim || '-')}
                                            </p>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    `;
                }).join('')}
            </div>

            <hr class="border-t-2 border-[#0773DF] my-2" />

            <div class="space-y-2">
                <p class="text-[15px] font-bold text-[#486284]">Project</p>
                <div class="bg-[#EDF5FE] border border-[#0773DF]/55 rounded-[14px] p-4 space-y-3">
                    <h2 class="text-[16px] font-bold text-[#486284] leading-snug">
                        ${escapeHtml(project?.name || 'Proyek PAD Belum Ditentukan')}
                    </h2>

                    <div class="space-y-0.5">
                        <p class="text-[12px] text-[#5F7693]">Mitra</p>
                        <p class="text-[14.5px] font-bold text-[#486284]">
                            ${escapeHtml(project?.associate || 'Internal / Program Studi')}
                        </p>
                    </div>

                    <div class="space-y-0.5">
                        <p class="text-[12px] text-[#5F7693]">Project Owner</p>
                        <p class="text-[14px] font-bold text-[#486284] leading-snug">
                            ${escapeHtml(project?.owner_display_name || project?.owner?.name || '-')}
                        </p>
                    </div>

                    ${supervisor ? `
                        <div class="space-y-0.5 pt-1 border-t border-[#83B9EF]/40">
                            <p class="text-[12px] text-[#5F7693]">Asisten Praktikum</p>
                            <p class="text-[13.5px] font-semibold text-[#486284]">
                                ${escapeHtml(supervisor.name)}
                            </p>
                        </div>
                    ` : ''}
                </div>
            </div>

            <button
                type="button"
                data-action="close-mobile-team-detail"
                class="w-full min-h-[46px] bg-[#0773DF] active:bg-[#0558B0] text-white font-semibold text-[14.5px] rounded-[10px] shadow-xs transition cursor-pointer"
            >
                Selesai
            </button>
        </div>
    `;
}

export function renderHasilRoleView(state) {
    const { loading, loaded, error, data, roleCardFlipped, teamCardFlipped, mobileDetailOpen } = state.myTeam;

    if (loading && !loaded) {
        return `
            <div class="w-full max-w-[740px] mx-auto relative z-10 py-16 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C0DDF9] border-t-[#0773DF] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat hasil role dan tim PAD...</p>
            </div>
        `;
    }

    if (error && !loaded) {
        return `
            <div class="w-full max-w-[600px] mx-auto relative z-10 border border-[#83B9EF] bg-white p-6 text-center space-y-3">
                <p class="text-[14px] font-semibold text-[#486284]">${escapeHtml(error)}</p>
                <button type="button" data-action="retry-tab" class="bg-[#0773DF] hover:bg-[#0561BF] text-white text-[13px] font-semibold px-4 py-2 rounded-[5px] cursor-pointer">
                    Muat Ulang
                </button>
            </div>
        `;
    }

    const hasTeam = Boolean(data?.has_team);

    // Branch A: Belum punya Tim PAD
    if (!hasTeam) {
        return `
            <div class="w-full max-w-[760px] mx-auto relative z-10 flex flex-col items-center">
                <!-- Mobile Header -->
                <div class="sm:hidden text-center space-y-3 mb-6 px-2">
                    <div class="flex justify-center">${flower5Petal('w-12 h-12')}</div>
                    <h1 class="text-[24px] font-bold text-[#486284]">Sabar Yaa!</h1>
                    <p class="text-[14.5px] font-semibold text-[#486284] leading-snug max-w-[310px] mx-auto">
                        Maaf ya! Tapi <span class="text-[#0773DF]">Role</span> dan <span class="text-[#0773DF]">Tim PAD</span> kamu belum ada :(
                    </p>
                </div>

                <!-- Desktop Header -->
                <div class="hidden sm:block w-full max-w-[680px] border border-[#83B9EF] bg-white px-8 py-5 text-center mb-10">
                    <h1 class="text-[26px] font-bold text-[#486284] leading-snug">
                        Maaf ya! Tapi <span class="text-[#0773DF]">Role</span> dan <span class="text-[#0773DF]">Tim PAD</span> kamu belum ada :(
                    </h1>
                </div>

                <div class="grid grid-cols-2 gap-4 sm:gap-10 w-full max-w-[360px] sm:max-w-[490px] mx-auto">
                    ${[0, 1].map(() => `
                        <div class="aspect-[274/404] rounded-[12px] overflow-hidden shadow-[0_6px_18px_rgba(72,98,132,0.12)]">
                            <img src="/assets/cards/card-default-unknown.svg" alt="Kartu Role Belum Tersedia" class="w-full h-full object-contain block" />
                        </div>
                    `).join('')}
                </div>

                ${data?.final_role ? `
                    <p class="mt-6 text-center text-[12px] sm:text-[13px] text-[#5F7693] max-w-[460px]">
                        Profilmu sudah terekam. Pengumuman resmi Role &amp; Kelompok akan terbuka setelah proses pengelompokan tim dirilis oleh dosen.
                    </p>
                ` : ''}
            </div>
        `;
    }

    // Branch B: Sudah punya Role & Tim PAD
    const anyFlipped = roleCardFlipped || teamCardFlipped;
    const finalRole = data?.final_role;
    const team = data?.team;
    const roleCorner = roleCardCornerCode(finalRole?.code, finalRole?.name);
    const roleCardSvgPath = resolveRoleCardSvgPath(finalRole?.code || finalRole?.name);

    const desktopBannerHtml = anyFlipped
        ? `
            <h1 class="text-[25px] font-bold text-[#486284] leading-snug">
                Selamat! Semoga bisa berdinamika bersama!!<br />
                dengan <span class="text-[#0773DF]">Role</span> dan <span class="text-[#0773DF]">Tim PAD</span> kamu!
            </h1>
        `
        : `
            <h1 class="text-[25px] font-bold text-[#486284] leading-snug">
                Yay! <span class="text-[#0773DF]">Role</span> dan <span class="text-[#0773DF]">Tim PAD</span> kamu udah ada!!<br />
                bisa kamu langsung buka kartu nyaa
            </h1>
        `;

    const cardsGridHtml = `
        <div class="grid grid-cols-2 gap-4 sm:gap-10 w-full max-w-[360px] sm:max-w-[490px] mx-auto">
            <!-- Left Card: Role Card -->
            <button
                type="button"
                data-action="click-role-card"
                aria-label="${roleCardFlipped ? 'Lihat detail Role kamu' : 'Buka kartu Role kamu'}"
                class="block card-perspective w-full text-left cursor-pointer group focus:outline-none"
            >
                <div class="card-inner ${roleCardFlipped ? 'is-flipped' : ''}">
                    <!-- Face Down (Official SVG) -->
                    <div class="card-face card-face-back bg-[#FAFDFF] shadow-[0_6px_20px_rgba(7,115,223,0.14)] group-hover:-translate-y-1 transition-transform overflow-hidden">
                        <img src="/assets/cards/card-closed-back.svg" alt="Kartu Role Tertutup" class="w-full h-full object-contain block" />
                    </div>

                    <!-- Face Up (Official Role Card SVG) -->
                    <div class="card-face card-face-front bg-[#FAFDFF] shadow-[0_6px_20px_rgba(72,98,132,0.14)] overflow-hidden">
                        <img src="${roleCardSvgPath}" alt="Kartu Role ${escapeHtml(roleCorner)}" class="w-full h-full object-contain block" />
                    </div>
                </div>
            </button>

            <!-- Right Card: Team Card -->
            <button
                type="button"
                data-action="click-team-card"
                aria-label="${teamCardFlipped ? 'Lihat detail Kelompok' : 'Buka kartu Kelompok kamu'}"
                class="block card-perspective w-full text-left cursor-pointer group focus:outline-none"
            >
                <div class="card-inner ${teamCardFlipped ? 'is-flipped' : ''}">
                    <!-- Face Down (Official SVG) -->
                    <div class="card-face card-face-back bg-[#FAFDFF] shadow-[0_6px_20px_rgba(7,115,223,0.14)] group-hover:-translate-y-1 transition-transform overflow-hidden">
                        <img src="/assets/cards/card-closed-back.svg" alt="Kartu Kelompok Tertutup" class="w-full h-full object-contain block" />
                    </div>

                    <!-- Face Up (Kelompok) -->
                    <div class="card-face card-face-front border border-[#1A1A1A] bg-[#FAFDFF] shadow-[0_6px_20px_rgba(72,98,132,0.14)] card-beaded-frame overflow-hidden">
                        <div class="relative w-full h-full p-4 sm:p-6 flex flex-col justify-between">
                            <div class="pl-1 pt-1">
                                ${flower8Petal('w-6 h-6 sm:w-8 sm:h-8')}
                            </div>

                            <div class="mx-auto w-[84%] border border-[#83B9EF] bg-white py-2.5 px-2 text-center shadow-2xs group-hover:border-[#0773DF] transition rounded-[4px]">
                                <div class="text-[14px] sm:text-[18px] font-bold text-[#0773DF] leading-tight">
                                    Kelompok
                                </div>
                                <div class="text-[16px] sm:text-[21px] font-bold text-[#0773DF] leading-tight mt-0.5">
                                    ${escapeHtml(team?.id ?? '-')}
                                </div>
                            </div>

                            <div class="self-end pr-1 pb-1">
                                ${flowerStar6Petal('w-6 h-6 sm:w-8 sm:h-8')}
                            </div>
                        </div>
                    </div>
                </div>
            </button>
        </div>
    `;

    const desktopView = `
        <div class="hidden sm:flex w-full max-w-[760px] mx-auto relative z-10 flex-col items-center">
            <div class="w-full max-w-[680px] border border-[#83B9EF] bg-white px-8 py-5 text-center mb-10">
                ${desktopBannerHtml}
            </div>

            ${cardsGridHtml}

            <div class="mt-5 flex flex-wrap items-center justify-center gap-3 text-[12px] text-[#5F7693]">
                <span>${anyFlipped ? 'Ketuk kartu lagi untuk membuka pop-up detail.' : 'Ketuk kedua kartu untuk melihat Role &amp; Tim PAD kamu.'}</span>
                ${anyFlipped ? `
                    <button
                        type="button"
                        data-action="reset-card-flips"
                        class="text-[#0773DF] hover:underline font-medium cursor-pointer"
                    >
                        Tutup Kartu
                    </button>
                ` : ''}
            </div>
        </div>
    `;

    const mobileView = mobileDetailOpen
        ? renderMobileTeamDetailPage(state)
        : `
            <div class="sm:hidden w-full max-w-[440px] mx-auto relative z-10 flex flex-col items-center text-center space-y-5 pb-4">
                <div class="space-y-2.5 pt-1">
                    <div class="flex justify-center">${flower5Petal('w-12 h-12')}</div>
                    <h1 class="text-[26px] font-bold text-[#486284] leading-tight">Selamat!</h1>
                    <p class="text-[14px] font-semibold text-[#486284] leading-snug max-w-[300px] mx-auto">
                        ${anyFlipped
                            ? 'Semoga bisa berdinamika bersama dengan <span class="text-[#0773DF]">Role</span> dan <span class="text-[#0773DF]">Tim PAD</span> kamu!'
                            : 'Yay! <span class="text-[#0773DF]">Role</span> dan <span class="text-[#0773DF]">Tim PAD</span> kamu udah ada! bisa kamu langsung buka kartu nyaa'
                        }
                    </p>
                </div>

                ${cardsGridHtml}

                <p class="text-[13px] font-medium text-[#5F7693]">
                    Semoga role kamu sesuai ya!
                </p>

                <button
                    type="button"
                    data-action="open-team-detail-direct"
                    class="w-full min-h-[46px] bg-[#0773DF] active:bg-[#0558B0] text-white font-semibold text-[14.5px] rounded-[10px] shadow-xs transition cursor-pointer"
                >
                    Detail Kelompok ${escapeHtml(team?.id ?? '')}
                </button>

                ${anyFlipped ? `
                    <button
                        type="button"
                        data-action="reset-card-flips"
                        class="text-[12.5px] font-semibold text-[#0773DF] cursor-pointer"
                    >
                        Tutup Kartu
                    </button>
                ` : ''}
            </div>
        `;

    return `${desktopView}${mobileView}`;
}

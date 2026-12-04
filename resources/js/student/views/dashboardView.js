import { flower8Petal, roleIcon } from '../icons.js';
import { escapeHtml, normalizeRoleCode, roleDisplayTag, roleTableLabel } from '../utils.js';

function renderDashboardSummaryCards(state, data, hasTeam) {
    const profilingConfig = state.profiling?.config || {};
    const profilingForm = state.profiling?.form || {};
    const isProfilingDone = Boolean(profilingForm.role_1_id || data?.final_role);
    const isLocked = Boolean(profilingConfig.is_locked);
    const profilingStatusLabel = isProfilingDone
        ? (isLocked ? 'Sudah Diisi (Terkunci)' : 'Sudah Diisi')
        : 'Belum Diisi';

    const finalRoleLabel = data?.final_role
        ? roleDisplayTag(data.final_role.code, data.final_role.name)
        : 'Belum Tersedia';

    const team = data?.team || null;
    const teamLabel = hasTeam ? `Kelompok ${escapeHtml(team?.id ?? '-')}` : 'Belum Terbentuk';
    const project = team?.project || null;

    return `
        <div class="w-full max-w-[580px] grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
            <div class="border border-[#83B9EF] bg-white rounded-[6px] px-3.5 py-2.5">
                <p class="text-[11px] font-semibold text-[#5F7693]">Status Profiling</p>
                <p class="text-[13px] font-bold ${isProfilingDone ? 'text-[#308242]' : 'text-amber-600'} mt-0.5">
                    ${escapeHtml(profilingStatusLabel)}
                </p>
            </div>
            <div class="border border-[#83B9EF] bg-white rounded-[6px] px-3.5 py-2.5">
                <p class="text-[11px] font-semibold text-[#5F7693]">Final Role</p>
                <p class="text-[13px] font-bold text-[#0773DF] mt-0.5 truncate">
                    ${escapeHtml(finalRoleLabel)}
                </p>
            </div>
            <div class="border border-[#83B9EF] bg-white rounded-[6px] px-3.5 py-2.5">
                <p class="text-[11px] font-semibold text-[#5F7693]">Kelompok PAD</p>
                <p class="text-[13px] font-bold text-[#486284] mt-0.5 truncate">
                    ${teamLabel}
                </p>
            </div>
        </div>
        ${hasTeam ? `
            <div class="w-full max-w-[580px] border border-[#83B9EF] bg-[#F4F9FF] rounded-[6px] px-4 py-3 mb-5 flex flex-wrap items-center justify-between gap-3">
                <div class="min-w-0 space-y-0.5">
                    <p class="text-[11px] font-semibold text-[#5F7693]">Informasi Proyek</p>
                    <p class="text-[13px] font-bold text-[#181C1F] truncate">
                        ${escapeHtml(project?.name || 'Proyek PAD Belum Ditentukan')}
                    </p>
                    ${project ? `
                        <p class="text-[11.5px] text-[#486284] truncate">
                            PO: ${escapeHtml(project.owner_display_name || project.owner?.name || '-')} • Mitra: ${escapeHtml(project.associate || 'Internal / Program Studi')}
                        </p>
                    ` : ''}
                </div>
                <button
                    type="button"
                    data-action="open-team-detail-direct"
                    class="px-3 py-1.5 rounded-[5px] bg-[#0773DF] hover:bg-[#0561BF] text-white text-[12px] font-semibold cursor-pointer shrink-0"
                >
                    Detail Kelompok
                </button>
            </div>
        ` : ''}
    `;
}

export function renderDashboardView(state) {
    const { loading, loaded, error, data } = state.myTeam;

    if (loading && !loaded) {
        return `
            <div class="w-full max-w-[660px] mx-auto relative z-10 py-16 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C0DDF9] border-t-[#0773DF] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat dashboard mahasiswa...</p>
            </div>
        `;
    }

    if (error && !loaded) {
        return `
            <div class="w-full max-w-[580px] mx-auto relative z-10 border border-[#83B9EF] bg-white p-6 text-center space-y-3">
                <p class="text-[14px] font-semibold text-[#486284]">${escapeHtml(error)}</p>
                <button type="button" data-action="retry-tab" class="bg-[#0773DF] hover:bg-[#0561BF] text-white text-[13px] font-semibold px-4 py-2 rounded-[5px] cursor-pointer">
                    Muat Ulang
                </button>
            </div>
        `;
    }

    const hasTeam = Boolean(data?.has_team);
    const members = Array.isArray(data?.team?.members) ? data.team.members : [];
    const studentName = state.user?.name || 'Mahasiswa';
    const teamId = data?.team?.id;
    const profilingForm = state.profiling?.form || {};
    const isProfilingDone = Boolean(profilingForm.role_1_id || data?.final_role);
    const isLocked = Boolean(state.profiling?.config?.is_locked);
    const profilingStatusLabel = isProfilingDone
        ? (isLocked ? 'Sudah Diisi (Terkunci)' : 'Sudah Diisi')
        : 'Belum Diisi';
    const finalRoleLabel = data?.final_role
        ? roleDisplayTag(data.final_role.code, data.final_role.name)
        : 'Belum Tersedia';
    const project = data?.team?.project || null;

    // Mobile role cards matching UI_MOBILE/UI_MAHASISWA/Dashboard Mahasiswa.png
    const mobileRoleSections = [
        { code: 'UIUX', label: 'UI/UX' },
        { code: 'BE', label: 'Backend' },
        { code: 'FE', label: 'Frontend' },
        { code: 'PM', label: 'Project Manager' },
    ];

    const mobileView = `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <!-- Greeting Header + Blue Flower -->
            <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 space-y-1">
                    <h1 class="text-[23px] font-bold text-[#486284] leading-tight break-words">
                        Hai! ${escapeHtml(studentName)},
                    </h1>
                    <p class="text-[14px] font-medium text-[#5F7693]">Hari ini mau ngapain?</p>
                </div>
                <div class="shrink-0 pt-0.5">
                    ${flower8Petal('w-12 h-12')}
                </div>
            </div>

            <!-- Team Banner Card -->
            <div class="bg-[#EBF3FE] rounded-[14px] px-5 py-5 text-center space-y-1.5">
                <h2 class="text-[20px] font-bold text-[#0773DF] leading-tight">
                    ${hasTeam ? `Kelompok ${escapeHtml(teamId)}` : 'Belum Ada Kelompok'}
                </h2>
                <p class="text-[13.5px] font-medium text-[#486284] leading-snug">
                    ${hasTeam
                        ? 'Selamat! Teman Kelompok PAD kamu udah ada nih!'
                        : 'Tim PAD kamu belum ada nih, Tunggu ya! :)'
                    }
                </p>
            </div>

            <!-- Mobile Profiling & Project Summary -->
            <div class="grid grid-cols-2 gap-2.5">
                <div class="border border-[#83B9EF] bg-white rounded-[10px] p-3">
                    <p class="text-[11px] font-medium text-[#5F7693]">Status Profiling</p>
                    <p class="text-[13px] font-bold ${isProfilingDone ? 'text-[#308242]' : 'text-amber-600'} mt-0.5">
                        ${escapeHtml(profilingStatusLabel)}
                    </p>
                </div>
                <div class="border border-[#83B9EF] bg-white rounded-[10px] p-3">
                    <p class="text-[11px] font-medium text-[#5F7693]">Final Role</p>
                    <p class="text-[13px] font-bold text-[#0773DF] mt-0.5 truncate">
                        ${escapeHtml(finalRoleLabel)}
                    </p>
                </div>
            </div>
            ${hasTeam && project ? `
                <div class="border border-[#83B9EF] bg-[#F4F9FF] rounded-[10px] p-3.5 space-y-1">
                    <p class="text-[11px] font-semibold text-[#5F7693]">Informasi Proyek</p>
                    <p class="text-[13.5px] font-bold text-[#181C1F]">${escapeHtml(project.name || '-')}</p>
                    <p class="text-[12px] text-[#486284]">PO: ${escapeHtml(project.owner_display_name || project.owner?.name || '-')}</p>
                    <p class="text-[12px] text-[#486284]">Mitra: ${escapeHtml(project.associate || 'Internal / Program Studi')}</p>
                </div>
            ` : ''}

            <!-- Role Member Cards -->
            <div class="space-y-3">
                ${mobileRoleSections.map((sec) => {
                    const matched = hasTeam
                        ? members.filter((m) => normalizeRoleCode(m.final_role?.code || m.final_role?.name) === sec.code)
                        : [];
                    return `
                        <div class="space-y-1.5">
                            <p class="text-[14.5px] font-bold text-[#486284]">${escapeHtml(sec.label)}</p>
                            ${matched.length === 0 ? `
                                <div class="bg-[#EDF5FE] rounded-[12px] px-4 py-3 flex items-center gap-3.5 text-[#5F7693]">
                                    ${roleIcon(sec.code, 'w-7 h-7 text-[#0773DF]/60 shrink-0')}
                                    <div class="min-w-0">
                                        <p class="text-[14px] font-medium text-[#486284]">-</p>
                                        <p class="text-[12px] text-[#5F7693]">NIM -</p>
                                    </div>
                                </div>
                            ` : matched.map((member) => {
                                const isSelf = Number(member.user_id) === Number(state.user?.id);
                                return `
                                    <div class="bg-[#EDF5FE] rounded-[12px] px-4 py-3 flex items-center gap-3.5">
                                        ${roleIcon(sec.code, 'w-7 h-7 text-[#0773DF] shrink-0')}
                                        <div class="min-w-0 flex-1">
                                            <p class="text-[14px] font-medium text-[#181C1F] truncate">
                                                ${escapeHtml(member.name || member.email || '-')}${isSelf ? ' <span class="text-[11px] font-semibold text-[#0773DF]">(Kamu)</span>' : ''}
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

            <!-- Mobile Primary CTA Buttons -->
            <div class="space-y-2.5 pt-2">
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="pilih-peran"
                    class="w-full min-h-[46px] bg-[#0773DF] active:bg-[#0558B0] text-white font-semibold text-[14.5px] rounded-[10px] shadow-xs transition cursor-pointer"
                >
                    Pilih Peran
                </button>
                ${hasTeam ? `
                    <button
                        type="button"
                        data-action="open-team-detail-direct"
                        class="w-full min-h-[42px] border border-[#0773DF] bg-white active:bg-[#EDF5FE] text-[#0773DF] font-semibold text-[13.5px] rounded-[10px] transition cursor-pointer"
                    >
                        Detail Kelompok ${escapeHtml(teamId)}
                    </button>
                ` : ''}
            </div>
        </div>
    `;

    // Branch B Desktop: Belum punya Tim PAD
    if (!hasTeam) {
        const desktopEmpty = `
            <div class="hidden sm:flex w-full max-w-[660px] mx-auto relative z-10 flex-col items-center">
                <div class="w-full max-w-[560px] border border-[#83B9EF] bg-white px-6 py-3 text-center mb-5">
                    <h1 class="text-[28px] font-bold text-[#486284] leading-tight">
                        Hai! Hari ini mau lakuin apa?
                    </h1>
                </div>

                ${renderDashboardSummaryCards(state, data, false)}

                <div class="w-full max-w-[560px] shadow-2xs">
                    <div class="border border-[#83B9EF] border-b-0 bg-white py-3 px-4 text-center">
                        <h2 class="text-[15px] font-bold text-[#486284]">
                            Tim PAD kamu belum ada nih, Tunggu ya! :)
                        </h2>
                    </div>

                    <div class="border border-[#83B9EF]/60 overflow-hidden">
                        <div class="bg-[#C0DDF9] grid grid-cols-3 px-5 py-2.5 text-[13px] font-bold text-[#181C1F] text-center">
                            <span>NIM</span>
                            <span>Nama</span>
                            <span>Role</span>
                        </div>

                        ${[0, 1, 2, 3].map((idx) => `
                            <div class="${idx % 2 === 0 ? 'bg-[#A2CEF9]' : 'bg-[#C0DDF9]'} grid grid-cols-3 px-5 py-3 items-center text-[13px] text-[#486284] text-center">
                                <span>-</span>
                                <span class="inline-flex items-center justify-center gap-2.5">
                                    <span class="w-8 h-8 rounded-full bg-[#BDBDBD] inline-block shrink-0"></span>
                                    <span>-</span>
                                </span>
                                <span>-</span>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        return `${desktopEmpty}${mobileView}`;
    }

    // Branch A Desktop: Sudah punya Tim PAD
    const desktopPopulated = `
        <div class="hidden sm:flex w-full max-w-[680px] mx-auto relative z-10 flex-col items-center">
            <div class="w-full max-w-[660px] border border-[#83B9EF] bg-white px-6 py-3 text-center mb-5">
                <h1 class="text-[26px] font-bold text-[#486284] leading-tight">
                    Hai! ${escapeHtml(studentName)}, Hari ini mau ngapain?
                </h1>
            </div>

            ${renderDashboardSummaryCards(state, data, true)}

            <div class="w-full max-w-[580px] shadow-2xs">
                <div class="border border-[#83B9EF] border-b-0 bg-white py-3 px-4 text-center">
                    <h2 class="text-[15px] font-bold text-[#486284]">
                        Selamat! Teman Kelompok PAD kamu udah ada nih!
                    </h2>
                </div>

                <div class="border border-[#83B9EF]/60 max-h-[295px] overflow-y-auto sipad-scroll bg-[#C0DDF9]">
                    <div class="bg-[#C0DDF9] sticky top-0 z-10 grid grid-cols-[145px_1fr_130px] px-5 py-2.5 text-[13px] font-bold text-[#181C1F] items-center border-b border-[#83B9EF]/40">
                        <span class="text-center">NIM</span>
                        <span class="pl-8">Nama</span>
                        <span>Role</span>
                    </div>

                    ${members.length === 0 ? `
                        <div class="bg-[#A2CEF9] px-4 py-6 text-center text-[13px] text-[#486284]">
                            Belum ada anggota tercatat pada tim ini.
                        </div>
                    ` : members.map((member, idx) => {
                        const avatarUrl = member.avatar_link;
                        const roleText = roleTableLabel(member.final_role?.code, member.final_role?.name);
                        const isSelf = Number(member.user_id) === Number(state.user?.id);
                        return `
                            <div class="${idx % 2 === 0 ? 'bg-[#A2CEF9]' : 'bg-[#C0DDF9]'} grid grid-cols-[145px_1fr_130px] px-5 py-3 items-center gap-2 text-[13px] text-[#181C1F]">
                                <span class="font-mono text-[12px] break-all text-center">${escapeHtml(member.nim || '-')}</span>
                                <span class="flex items-center gap-2.5 min-w-0">
                                    <span class="w-8 h-8 rounded-full bg-[#E1E1E1] shrink-0 overflow-hidden flex items-center justify-center">
                                        ${avatarUrl
                                            ? `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(member.name || 'Avatar')}" class="w-full h-full object-cover" />`
                                            : ''
                                        }
                                    </span>
                                    <span class="truncate font-medium">
                                        ${escapeHtml(member.name || member.email || '-')}${isSelf ? ' <span class="text-[10px] font-semibold text-[#045DDA]">(Kamu)</span>' : ''}
                                    </span>
                                </span>
                                <span class="font-medium leading-snug">${escapeHtml(roleText)}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;

    return `${desktopPopulated}${mobileView}`;
}

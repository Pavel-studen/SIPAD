import {
    flower5Petal,
    flower6Petal,
    flower8Petal,
    flowerStar6Petal,
    uiIcons,
} from '../icons.js';
import { escapeHtml, roleDisplayTag } from '../utils.js';

export function isGreenPortalTab(activeTab = '') {
    return (
        activeTab === 'master-admin' ||
        activeTab.startsWith('dosen-') ||
        activeTab.startsWith('practitioner-') ||
        activeTab.startsWith('asprak-')
    );
}

function getHeaderIdentity(state) {
    const user = state.user;
    if (!user) return { name: 'Pengguna', label: 'Akun', mobileSub: 'Akun' };

    const name = user.name || 'Nama Pengguna';
    const userRole = String(user.user_role || user.role || 'student').toLowerCase();

    if (userRole === 'admin') {
        return { name, label: 'MasterAdmin', mobileSub: 'Master Admin' };
    }
    if (userRole === 'lecturer') {
        return { name, label: 'Dosen', mobileSub: 'Dosen' };
    }
    if (userRole === 'practitioner') {
        return { name, label: 'Praktisi', mobileSub: 'Praktisi' };
    }
    if (userRole === 'assistant') {
        const lbl = user.role_label || 'Asisten Praktikum';
        return { name, label: lbl, mobileSub: lbl };
    }

    const profile = user.student_profile;
    const nim = state.profiling.form.nim || profile?.nim || '';
    const myTeamRole = state.myTeam?.data?.final_role;
    const role1Id = state.profiling.form.role_1_id || profile?.role_1_id;
    const matchedRole = state.profiling.roles.find((r) => Number(r.id) === Number(role1Id));
    const roleTag = myTeamRole
        ? roleDisplayTag(myTeamRole.code, myTeamRole.name)
        : matchedRole
            ? roleDisplayTag(matchedRole.code, matchedRole.name)
            : user.role_label || 'Mahasiswa';

    return {
        name,
        label: nim ? `${roleTag} - ${nim}` : roleTag,
        mobileSub: roleTag,
    };
}

function resolveGreenMobileBackTitle(state) {
    const tab = state.activeTab;

    if (tab === 'master-admin') {
        if (state.masterAdmin.mobileSubpage === 'add') return 'Tambah Admin';
        if (state.masterAdmin.mobileSubpage === 'revoke') return 'Cabut Hak Akses';
        return null;
    }

    if (tab === 'dosen-control') {
        if (state.dosen.mobileSubpage === 'preview') return 'Pratinjau Peran';
        if (state.dosen.mobileSubpage === 'calendar') {
            const hasVal = Boolean(state.dosen.calendarModal?.initialHadValue);
            return hasVal ? 'Ubah Jadwal' : 'Tambah Jadwal';
        }
        if (state.dosen.mobileSubpage === 'confirm-autogroup') return 'Konfirmasi Pengacakan';
        return null;
    }

    if (tab === 'dosen-students') {
        if (state.dosen.selectedStudentId) {
            return state.dosen.overrideEnabled ? 'Manual Override' : 'Detail Mahasiswa';
        }
        return 'Daftar Mahasiswa';
    }

    if (tab === 'dosen-user') return 'Stakeholder';
    if (tab === 'dosen-bypass') {
        if (state.dosen.mobileSubpage === 'confirm-bypass') return 'Kunci Tim Khusus';
        if (state.dosen.mobileSubpage === 'confirm-delete-team') return 'Hapus Tim Khusus';
        return 'Tim Khusus';
    }
    if (tab === 'dosen-complaints') return 'List Aduan';
    if (tab === 'dosen-complaint-detail') return 'Detail Pengaduan';
    if (tab === 'dosen-result') {
        if (state.dosen.mobileSubpage === 'assign-asprak') return 'Assign Asprak – Kelompok';
        if (state.dosen.mobileSubpage === 'project-edit') return 'Input Detail Proyek';
        if (state.dosen.selectedTeamId) return `Detail Kelompok ${state.dosen.selectedTeamId}`;
        return 'Hasil Pengacakan';
    }

    if (tab === 'practitioner-students') {
        if (state.practitioner.selectedUserId) {
            return state.practitioner.overrideEnabled ? 'Manual Override' : 'Detail Mahasiswa';
        }
        return null;
    }
    if (tab === 'practitioner-complaints') return 'List Aduan';
    if (tab === 'practitioner-complaint-detail') return 'Detail Pengaduan';
    if (tab === 'practitioner-project') {
        if (state.practitioner.teamSubpage === 'project-edit') return 'Input Detail Proyek';
        if (state.practitioner.selectedTeamId) return `Detail Kelompok ${state.practitioner.selectedTeamId}`;
        return 'Hasil Pengacakan';
    }

    if (tab === 'asprak-dashboard') {
        if (state.asprak.mobileSubpage === 'team-detail' && state.asprak.selectedTeamId) {
            return `Detail Kelompok ${state.asprak.selectedTeamId}`;
        }
        return null;
    }
    if (tab === 'asprak-complaint') return 'Detail Pengaduan';
    if (tab === 'asprak-project') {
        if (state.asprak.mobileSubpage === 'project-edit') return 'Input Detail Proyek';
        if (state.asprak.selectedTeamId) return `Detail Kelompok ${state.asprak.selectedTeamId}`;
        return 'Hasil Pengacakan';
    }

    return null;
}

function resolveStudentMobileBackTitle(state) {
    const tab = state.activeTab;
    if (tab === 'pilih-peran') {
        return state.profiling.step === 'skillset' ? 'Skillset Form' : 'Profil & Pilih Peran';
    }
    if (tab === 'hasil-role') {
        if (state.myTeam.mobileDetailOpen) {
            return `Detail Kelompok ${state.myTeam.data?.team?.id ?? ''}`;
        }
        return 'Hasil Role & Tim';
    }
    if (tab === 'pengaduan') {
        return 'Pengaduan Tim';
    }
    return null;
}

export function renderHeader(state) {
    const isLocal = Boolean(window.__SIPAD_CONFIG__?.isLocal);
    const { name, label, mobileSub } = getHeaderIdentity(state);
    const userRole = String(state.user?.user_role || state.user?.role || 'student').toLowerCase();
    const isGreen = isGreenPortalTab(state.activeTab);
    const isAssistant = userRole === 'assistant';
    const avatarUrl = state.profiling.avatarPreview || state.user?.avatar_link;

    const accent = isGreen ? '#308242' : '#0773DF';
    const borderColor = isGreen ? 'border-[#8DD99D]' : 'border-[#83B9EF]';
    const rowBorder = isGreen ? 'border-[#8DD99D]/70' : 'border-[#83B9EF]/70';
    const hoverBg = isGreen ? 'hover:bg-[#EBF7EE]' : 'hover:bg-[#F0F7FF]';
    const mobileHeaderBg = isGreen ? 'bg-[#F0FAF2]' : 'bg-[#F4F8FD]';

    const avatarHtml = avatarUrl
        ? `<img src="${escapeHtml(avatarUrl)}" alt="Foto profil" class="w-full h-full object-cover" />`
        : `<div class="w-full h-full flex items-center justify-center bg-white">${uiIcons.userOutline(`w-5 h-5 ${isGreen ? 'text-[#308242]' : 'text-[#0773DF]'}`)}</div>`;

    let roleMenuRows = '';
    if (userRole === 'admin') {
        roleMenuRows = `
            <button type="button" data-action="nav-tab" data-tab="master-admin" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.userPlus(`w-4 h-4 ${isGreen ? 'text-[#308242]' : 'text-[#0773DF]'}`)}
                <span>Master Admin</span>
            </button>
            <button type="button" data-action="nav-tab" data-tab="dosen-control" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.projectTree(`w-4 h-4 ${isGreen ? 'text-[#308242]' : 'text-[#0773DF]'}`)}
                <span>Panel Dosen</span>
            </button>
            <button type="button" data-action="nav-tab" data-tab="practitioner-students" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.fileText(`w-4 h-4 ${isGreen ? 'text-[#308242]' : 'text-[#0773DF]'}`)}
                <span>Panel Praktisi</span>
            </button>
        `;
    } else if (userRole === 'lecturer') {
        roleMenuRows = `
            <button type="button" data-action="nav-tab" data-tab="dosen-control" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.projectTree('w-4 h-4 text-[#308242]')}
                <span>Monitoring Dosen</span>
            </button>
            <button type="button" data-action="nav-tab" data-tab="dosen-students" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                <span>Detail Mahasiswa</span>
            </button>
        `;
    } else if (userRole === 'practitioner') {
        roleMenuRows = `
            <button type="button" data-action="nav-tab" data-tab="practitioner-students" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.userOutline('w-4 h-4 text-[#308242]')}
                <span>Rincian Mahasiswa</span>
            </button>
            <button type="button" data-action="nav-tab" data-tab="practitioner-complaints" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                <span>Pengaduan</span>
            </button>
            <button type="button" data-action="nav-tab" data-tab="practitioner-project" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.docEdit('w-4 h-4 text-[#308242]')}
                <span>Input Proyek</span>
            </button>
        `;
    } else if (isAssistant) {
        roleMenuRows = `
            <button type="button" data-action="nav-tab" data-tab="asprak-dashboard" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.userOutline('w-4 h-4 text-[#308242]')}
                <span>Daftar Tim</span>
            </button>
            <button type="button" data-action="asprak-go-project" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.docEdit('w-4 h-4 text-[#308242]')}
                <span>Input Proyek</span>
            </button>
        `;
    } else {
        roleMenuRows = `
            <button type="button" data-action="nav-tab" data-tab="dashboard" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.projectTree('w-4 h-4 text-[#0773DF]')}
                <span>Dashboard</span>
            </button>
            <button type="button" data-action="go-profile" class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition border-b ${rowBorder} min-h-[42px] cursor-pointer">
                ${uiIcons.userOutline('w-4 h-4 text-[#0773DF]')}
                <span>Profile</span>
            </button>
        `;
    }

    const dropdownHtml = state.profileDropdownOpen
        ? `
        <div
            data-dropdown-panel="profile"
            class="absolute right-4 sm:right-8 top-[calc(100%+6px)] z-40 w-[238px] bg-white border ${borderColor} rounded-[6px] shadow-[0_8px_22px_rgba(15,23,42,0.14)] overflow-hidden animate-modal-in"
        >
            <div class="sm:hidden px-3.5 py-2.5 ${mobileHeaderBg} border-b ${rowBorder}">
                <p class="font-semibold text-[12px] text-[#486284] truncate">${escapeHtml(name)}</p>
                <p class="text-[11px] font-medium text-[#5F7693] truncate">${escapeHtml(mobileSub)}</p>
            </div>
            ${roleMenuRows}
            <button
                type="button"
                data-action="logout"
                class="w-full px-3.5 py-2.5 flex items-center justify-between text-[13px] font-medium text-[#486284] ${hoverBg} transition min-h-[42px] cursor-pointer"
            >
                ${uiIcons.logoutOutline(`w-4 h-4 ${isGreen ? 'text-[#308242]' : 'text-[#0773DF]'}`)}
                <span>Log Out</span>
            </button>
            ${isLocal ? `
                <button
                    type="button"
                    data-action="open-dev-switcher"
                    class="w-full px-3.5 py-2.5 flex items-center justify-between text-[12px] font-semibold ${isGreen ? 'text-[#308242] bg-[#F0FAF2] hover:bg-[#E0F3E5]' : 'text-[#0773DF] bg-[#F5FAFF] hover:bg-[#E7F3FF]'} transition border-t ${rowBorder} min-h-[42px] cursor-pointer"
                >
                    ${uiIcons.swapUsers(`w-4 h-4 ${isGreen ? 'text-[#308242]' : 'text-[#0773DF]'}`)}
                    <span>Ganti Akun Demo</span>
                </button>
            ` : ''}
        </div>
        `
        : '';

    const mobileBackTitle = isGreen
        ? resolveGreenMobileBackTitle(state)
        : resolveStudentMobileBackTitle(state);

    const mobileBrandSub = isGreen ? mobileSub : 'Sistem Informasi PAD';

    const leftSlotHtml = mobileBackTitle
        ? `
            <button
                type="button"
                data-action="mobile-back"
                class="sm:hidden inline-flex items-center gap-2 py-1.5 pr-2 text-white hover:opacity-90 transition cursor-pointer min-w-0"
            >
                ${uiIcons.chevronLeft('w-4 h-4 text-white shrink-0')}
                <span class="font-sans font-medium text-[15px] leading-tight truncate">${escapeHtml(mobileBackTitle)}</span>
            </button>
            <button
                type="button"
                data-action="nav-home"
                class="hidden sm:inline-flex items-center py-1 hover:opacity-90 transition cursor-pointer shrink-0"
                title="Dashboard SIPAD"
            >
                <img src="/assets/logos/logo-white.svg" alt="SIPAD" class="h-[26px] md:h-[29px] w-auto object-contain block" />
            </button>
        `
        : `
            <button
                type="button"
                data-action="nav-home"
                class="sm:hidden flex flex-col items-start text-left leading-tight py-1 cursor-pointer shrink-0"
                title="Dashboard SIPAD"
            >
                <img src="/assets/logos/logo-white.svg" alt="SIPAD" class="h-[20px] w-auto object-contain block" />
                <span class="font-normal text-[10.5px] text-white/90 mt-0.5">${escapeHtml(mobileBrandSub)}</span>
            </button>
            <button
                type="button"
                data-action="nav-home"
                class="hidden sm:inline-flex items-center py-1 hover:opacity-90 transition cursor-pointer shrink-0"
                title="Dashboard SIPAD"
            >
                <img src="/assets/logos/logo-white.svg" alt="SIPAD" class="h-[26px] md:h-[29px] w-auto object-contain block" />
            </button>
        `;

    return `
        <header class="${isGreen ? 'bg-[#308242]' : 'bg-[#0773DF]'} text-white h-[60px] sm:h-[64px] w-full shrink-0 sticky top-0 z-30 shadow-xs">
            <div class="max-w-[1360px] mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-3">
                ${leftSlotHtml}

                <div class="relative flex items-center shrink-0">
                    <button
                        type="button"
                        data-action="toggle-profile-menu"
                        aria-expanded="${state.profileDropdownOpen ? 'true' : 'false'}"
                        aria-label="Menu Akun"
                        class="flex items-center gap-2 sm:gap-3 py-1 pl-2 pr-1 rounded-full hover:bg-white/10 transition min-h-[42px] cursor-pointer"
                    >
                        <span class="hidden sm:inline ${isGreen ? 'font-sans' : 'font-mono'} text-[12.5px] md:text-[13.5px] font-medium text-white truncate max-w-[320px] md:max-w-[520px]">
                            ${escapeHtml(name)} <span class="font-semibold">(${escapeHtml(label)})</span>
                        </span>
                        ${!isGreen ? `
                            <span class="sm:hidden font-mono text-[11.5px] font-medium text-white truncate max-w-[135px]">
                                ${escapeHtml(name)}
                            </span>
                        ` : ''}
                        <span class="w-[32px] h-[32px] sm:w-[36px] sm:h-[36px] rounded-full bg-white overflow-hidden shrink-0 border border-white/70 shadow-xs ${isGreen ? 'sm:inline-flex hidden' : 'inline-flex'}">
                            ${avatarHtml}
                        </span>
                        ${isGreen ? `
                            <span class="sm:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/15 border border-white/40 text-white">
                                ${uiIcons.chevronDown('w-3.5 h-3.5')}
                            </span>
                        ` : ''}
                        <span class="hidden sm:inline text-white/95 transition-transform duration-150 ${state.profileDropdownOpen ? 'rotate-180' : ''}">
                            ${uiIcons.chevronDown('w-3.5 h-3.5')}
                        </span>
                    </button>
                </div>
            </div>
            ${dropdownHtml}
        </header>
    `;
}

export function renderGreenSideGrids() {
    return `
        <div class="hidden md:block pointer-events-none select-none z-0 fixed left-0 top-[64px] bottom-0 w-[160px] lg:w-[220px] xl:w-[260px] overflow-hidden opacity-90">
            <img src="/assets/line-background.svg" alt="" class="w-full h-full object-cover object-left" />
        </div>
        <div class="hidden md:block pointer-events-none select-none z-0 fixed right-0 top-[64px] bottom-0 w-[160px] lg:w-[220px] xl:w-[260px] overflow-hidden opacity-90">
            <img src="/assets/line-background.svg" alt="" class="w-full h-full object-cover object-left -scale-x-100" />
        </div>
    `;
}

export function renderDecorativeFlowers() {
    return `
        <!-- Desktop & Tablet flanking blue flowers (positioned cleanly outside center cards) -->
        <div class="hidden sm:flex flex-col justify-between py-6 pointer-events-none select-none z-0 absolute left-2 md:left-3 lg:left-5 xl:left-14 top-8 bottom-8">
            <div class="ml-2 xl:ml-5">${flower8Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90')}</div>
            <div>${flower6Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90')}</div>
            <div class="ml-3 xl:ml-6">${flower5Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90')}</div>
        </div>
        <div class="hidden sm:flex flex-col justify-between items-end py-6 pointer-events-none select-none z-0 absolute right-2 md:right-3 lg:right-5 xl:right-14 top-8 bottom-8">
            <div class="mr-2 xl:mr-5">${flower5Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90')}</div>
            <div>${flowerStar6Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90')}</div>
            <div class="mr-3 xl:mr-6">${flower8Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90')}</div>
        </div>

        <!-- Mobile subtle corner floral accents -->
        <div class="sm:hidden pointer-events-none select-none z-0 absolute top-2 left-2 opacity-40">
            ${flower8Petal('w-10 h-10')}
        </div>
        <div class="sm:hidden pointer-events-none select-none z-0 absolute top-2 right-2 opacity-40">
            ${flower5Petal('w-10 h-10')}
        </div>
        <div class="sm:hidden pointer-events-none select-none z-0 absolute bottom-20 left-2 opacity-35">
            ${flower5Petal('w-9 h-9')}
        </div>
        <div class="sm:hidden pointer-events-none select-none z-0 absolute bottom-20 right-2 opacity-35">
            ${flowerStar6Petal('w-9 h-9')}
        </div>
    `;
}

export function renderGreenDecorativeFlowers() {
    return `
        <!-- Desktop & Tablet flanking green flowers for Asisten Praktikum -->
        <div class="hidden sm:flex flex-col justify-between py-6 pointer-events-none select-none z-0 absolute left-2 md:left-3 lg:left-5 xl:left-14 top-8 bottom-8">
            <div class="ml-2 xl:ml-5">${flower8Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90', 'green')}</div>
            <div>${flower6Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90', 'green')}</div>
            <div class="ml-3 xl:ml-6">${flower5Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90', 'green')}</div>
        </div>
        <div class="hidden sm:flex flex-col justify-between items-end py-6 pointer-events-none select-none z-0 absolute right-2 md:right-3 lg:right-5 xl:right-14 top-8 bottom-8">
            <div class="mr-2 xl:mr-5">${flower5Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90', 'green')}</div>
            <div>${flowerStar6Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90', 'green')}</div>
            <div class="mr-3 xl:mr-6">${flower8Petal('w-12 h-12 md:w-14 md:h-14 lg:w-[68px] lg:h-[68px] xl:w-[84px] xl:h-[84px] opacity-90', 'green')}</div>
        </div>
    `;
}

export function renderBottomNav(activeTab, user = null) {
    const userRole = String(user?.user_role || user?.role || 'student').toLowerCase();

    if (activeTab === 'master-admin') {
        return '';
    }

    if (activeTab.startsWith('asprak-') || userRole === 'assistant') {
        return renderAsprakBottomNav(activeTab);
    }

    if (activeTab.startsWith('dosen-')) {
        const dosenItems = [
            { id: 'dosen-control', label: 'Kontrol', alsoMatches: ['dosen-students'] },
            { id: 'dosen-user', label: 'User' },
            { id: 'dosen-bypass', label: 'Bypass' },
            { id: 'dosen-complaints', label: 'Pengaduan', matchPrefix: 'dosen-complaint' },
            { id: 'dosen-result', label: 'Result' },
        ];
        return renderDosenBottomNav(dosenItems, activeTab);
    }

    if (activeTab.startsWith('practitioner-')) {
        const practItems = [
            { id: 'practitioner-students', label: 'Rincian Mahasiswa' },
            { id: 'practitioner-complaints', label: 'Pengaduan', matchPrefix: 'practitioner-complaint' },
            { id: 'practitioner-project', label: 'Input Proyek' },
        ];
        return renderPractitionerBottomNav(practItems, activeTab);
    }

    if (userRole !== 'student') {
        return '';
    }

    const items = [
        { id: 'pilih-peran', label: 'Pilih Peran' },
        { id: 'hasil-role', label: 'Hasil Role' },
        { id: 'pengaduan', label: 'Pengaduan' },
    ];

    const desktopButtons = items
        .map((item) => {
            const isActive = activeTab === item.id;
            const classes = isActive
                ? 'bg-[#0558B0] ring-2 ring-[#83B9EF] ring-offset-2 shadow-sm'
                : 'bg-[#0773DF] hover:bg-[#0561BF]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="w-[150px] md:w-[170px] h-[38px] rounded-[6px] font-mono font-bold text-[13px] text-white transition cursor-pointer flex items-center justify-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    const mobileButtons = items
        .map((item) => {
            const isActive = activeTab === item.id;
            const classes = isActive
                ? 'bg-[#E8F1FD] text-[#0773DF] font-semibold'
                : 'bg-transparent text-[#486284] font-medium hover:bg-[#F3F8FE]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="min-h-[42px] rounded-[8px] font-sans text-[12px] transition cursor-pointer flex items-center justify-center px-1.5 text-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    return `
        <!-- Desktop Bottom Navigation -->
        <nav aria-label="Navigasi Portal Mahasiswa" class="hidden sm:flex items-center justify-center gap-6 md:gap-10 lg:gap-14 pt-6 pb-8 px-4 relative z-20">
            ${desktopButtons}
        </nav>

        <!-- Mobile Ergonomic Fixed Bottom Dock matching UI_MOBILE/UI_MAHASISWA -->
        <nav aria-label="Navigasi Mobile" class="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#D8E8FC] px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(7,115,223,0.06)]">
            <div class="grid grid-cols-3 gap-2 max-w-md mx-auto">
                ${mobileButtons}
            </div>
        </nav>
    `;
}

function isNavMatch(item, activeTab) {
    if (activeTab === item.id) return true;
    if (item.matchPrefix && activeTab.startsWith(item.matchPrefix)) return true;
    if (Array.isArray(item.alsoMatches) && item.alsoMatches.includes(activeTab)) return true;
    return false;
}

function renderDosenBottomNav(items, activeTab) {
    const desktopButtons = items
        .map((item) => {
            const isActive = isNavMatch(item, activeTab);
            const classes = isActive
                ? 'bg-white text-[#308242] border-[1.5px] border-[#308242] shadow-xs'
                : 'bg-[#308242] hover:bg-[#256834] text-white border-[1.5px] border-[#308242]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="min-w-[125px] md:min-w-[140px] px-4 h-[38px] rounded-[6px] font-sans font-semibold text-[13px] transition cursor-pointer flex items-center justify-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    const mobilePills = items
        .map((item) => {
            const isActive = isNavMatch(item, activeTab);
            const classes = isActive
                ? 'bg-[#308242] text-white'
                : 'bg-[#EAF6EC] text-[#486284] active:bg-[#D5EEDC]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="shrink-0 min-w-[78px] h-[36px] px-3.5 rounded-[8px] font-sans font-semibold text-[12px] transition cursor-pointer flex items-center justify-center whitespace-nowrap ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    return `
        <nav aria-label="Navigasi Dosen Pengampu" class="hidden sm:flex items-center justify-center flex-wrap gap-4 md:gap-7 lg:gap-9 pt-5 pb-7 px-4 relative z-20">
            ${desktopButtons}
        </nav>

        <nav aria-label="Navigasi Dosen Pengampu Mobile" class="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#72C384] px-3 pt-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(48,130,66,0.08)]">
            <div class="flex items-center gap-2 max-w-md mx-auto">
                <button
                    type="button"
                    data-action="dosen-nav-scroll"
                    data-dir="-1"
                    aria-label="Geser menu ke kiri"
                    class="w-[36px] h-[36px] shrink-0 rounded-[8px] border border-[#308242] bg-white text-[#1E293B] flex items-center justify-center cursor-pointer active:bg-[#EAF6EC]"
                >
                    ${uiIcons.chevronLeft('w-4 h-4')}
                </button>
                <div id="dosen-mobile-nav-strip" class="flex-1 flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth">
                    ${mobilePills}
                </div>
                <button
                    type="button"
                    data-action="dosen-nav-scroll"
                    data-dir="1"
                    aria-label="Geser menu ke kanan"
                    class="w-[36px] h-[36px] shrink-0 rounded-[8px] border border-[#308242] bg-white text-[#1E293B] flex items-center justify-center cursor-pointer active:bg-[#EAF6EC]"
                >
                    ${uiIcons.chevronRight('w-4 h-4')}
                </button>
            </div>
            <p class="text-center text-[10.5px] font-medium text-[#5F7693] mt-1">Geser menu</p>
        </nav>
    `;
}

function renderPractitionerBottomNav(items, activeTab) {
    const desktopButtons = items
        .map((item) => {
            const isActive = isNavMatch(item, activeTab);
            const classes = isActive
                ? 'bg-white text-[#308242] border-[1.5px] border-[#308242] shadow-xs'
                : 'bg-[#308242] hover:bg-[#256834] text-white border-[1.5px] border-[#308242]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="min-w-[145px] md:min-w-[165px] px-5 h-[38px] rounded-[6px] font-sans font-semibold text-[13px] transition cursor-pointer flex items-center justify-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    const mobileButtons = items
        .map((item) => {
            const isActive = isNavMatch(item, activeTab);
            const classes = isActive
                ? 'bg-[#EAF6EC] text-[#308242] font-semibold'
                : 'bg-transparent text-[#486284] font-medium hover:bg-[#F3FBF5]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="min-h-[40px] rounded-[8px] font-sans text-[11.5px] leading-tight transition cursor-pointer flex items-center justify-center px-1.5 text-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    return `
        <nav aria-label="Navigasi Praktisi & Evaluator" class="hidden sm:flex items-center justify-center flex-wrap gap-5 md:gap-9 lg:gap-12 pt-5 pb-7 px-4 relative z-20">
            ${desktopButtons}
        </nav>

        <nav aria-label="Navigasi Praktisi Mobile" class="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#72C384] px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(48,130,66,0.08)]">
            <div class="grid grid-cols-3 gap-1.5 max-w-md mx-auto">
                ${mobileButtons}
            </div>
        </nav>
    `;
}

function renderAsprakBottomNav(activeTab) {
    const items = [
        { id: 'asprak-dashboard', label: 'Tim Bimbingan', alsoMatches: ['asprak-complaint'] },
        { id: 'asprak-project', label: 'Input Proyek' },
    ];

    const desktopButtons = items
        .map((item) => {
            const isActive = isNavMatch(item, activeTab);
            const classes = isActive
                ? 'bg-white text-[#308242] border-[1.5px] border-[#308242] shadow-xs'
                : 'bg-[#308242] hover:bg-[#256834] text-white border-[1.5px] border-[#308242]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="min-w-[160px] md:min-w-[180px] px-5 h-[38px] rounded-[6px] font-sans font-semibold text-[13px] transition cursor-pointer flex items-center justify-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    const mobileButtons = items
        .map((item) => {
            const isActive = isNavMatch(item, activeTab);
            const classes = isActive
                ? 'bg-[#EAF6EC] text-[#308242] font-semibold'
                : 'bg-transparent text-[#486284] font-medium hover:bg-[#F3FBF5]';
            return `
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${item.id}"
                    aria-current="${isActive ? 'page' : 'false'}"
                    class="min-h-[42px] rounded-[8px] font-sans text-[12.5px] transition cursor-pointer flex items-center justify-center px-2 text-center ${classes}"
                >
                    ${escapeHtml(item.label)}
                </button>
            `;
        })
        .join('');

    return `
        <nav aria-label="Navigasi Asisten Praktikum" class="hidden sm:flex items-center justify-center gap-8 md:gap-12 pt-5 pb-7 px-4 relative z-20">
            ${desktopButtons}
        </nav>

        <nav aria-label="Navigasi Asisten Praktikum Mobile" class="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#72C384] px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-4px_14px_rgba(48,130,66,0.08)]">
            <div class="grid grid-cols-2 gap-2 max-w-md mx-auto">
                ${mobileButtons}
            </div>
        </nav>
    `;
}

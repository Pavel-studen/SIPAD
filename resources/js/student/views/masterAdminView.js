import { uiIcons } from '../icons.js';
import { escapeHtml } from '../utils.js';

function renderIdentityPill(user) {
    const name = user?.name || 'AdminPAD123';
    return `
        <div class="sm:hidden bg-[#EAF6EC] rounded-[8px] px-3.5 py-2.5 text-[13px] font-medium text-[#486284]">
            ${escapeHtml(name)} (MasterAdmin)
        </div>
    `;
}

function renderMobileAddSubpage(state) {
    const m = state.masterAdmin;
    return `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10">
            ${renderIdentityPill(state.user)}

            <h1 class="text-[22px] font-bold text-[#486284] tracking-tight pt-1">
                Input Data
            </h1>

            <div class="space-y-3.5">
                <div class="space-y-1.5">
                    <label for="madmin-mobile-name" class="block text-[13px] font-semibold text-[#486284]">
                        Nama Dosen
                    </label>
                    <div class="relative">
                        <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                            ${uiIcons.userEdit('w-4 h-4 text-[#308242]')}
                        </span>
                        <input
                            id="madmin-mobile-name"
                            type="text"
                            data-input="madmin-name"
                            value="${escapeHtml(m.form.name || '')}"
                            placeholder="Nama Dosen"
                            class="w-full min-h-[46px] pl-10 pr-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#486284] placeholder:text-[#7C93AE] focus:outline-none focus:ring-2 focus:ring-[#8DD99D]"
                        />
                    </div>
                </div>

                <div class="space-y-1.5">
                    <label for="madmin-mobile-email" class="block text-[13px] font-semibold text-[#486284]">
                        Email Dosen
                    </label>
                    <div class="relative">
                        <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                            ${uiIcons.envelope('w-4 h-4 text-[#308242]')}
                        </span>
                        <input
                            id="madmin-mobile-email"
                            type="email"
                            data-input="madmin-email"
                            value="${escapeHtml(m.form.email || '')}"
                            placeholder="Email Dosen"
                            class="w-full min-h-[46px] pl-10 pr-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#486284] placeholder:text-[#7C93AE] focus:outline-none focus:ring-2 focus:ring-[#8DD99D]"
                        />
                    </div>
                </div>

                <div class="space-y-1.5">
                    <label for="madmin-mobile-nip" class="block text-[13px] font-semibold text-[#486284]">
                        NIP Dosen
                    </label>
                    <div class="relative">
                        <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                            ${uiIcons.hashtag('w-4 h-4 text-[#308242]')}
                        </span>
                        <input
                            id="madmin-mobile-nip"
                            type="text"
                            data-input="madmin-nip"
                            value="${escapeHtml(m.form.nip || '')}"
                            placeholder="NIP Dosen"
                            class="w-full min-h-[46px] pl-10 pr-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#486284] placeholder:text-[#7C93AE] focus:outline-none focus:ring-2 focus:ring-[#8DD99D]"
                        />
                    </div>
                </div>

                <div class="pt-2">
                    <button
                        type="button"
                        data-action="madmin-submit-add"
                        ${m.submitting ? 'disabled' : ''}
                        class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer disabled:opacity-60"
                    >
                        ${uiIcons.check('w-4 h-4 text-white')}
                        <span>${m.submitting ? 'Menyimpan...' : 'Terima'}</span>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderMobileRevokeSubpage(state) {
    const m = state.masterAdmin;
    const target = m.revokeTarget;
    if (!target) return '';

    const busy = Boolean(m.deletingId);
    return `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10">
            ${renderIdentityPill(state.user)}

            <div class="bg-white border border-[#8DD99D] rounded-[12px] p-5 space-y-4 shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
                <div class="space-y-1.5">
                    <h1 class="text-[22px] font-bold text-[#486284] leading-snug">
                        Cabut Hak Akses?
                    </h1>
                    <p class="text-[13.5px] text-[#5F7693] leading-relaxed">
                        Apakah anda yakin untuk menghilangkan hak akses admin?
                    </p>
                </div>

                <div class="bg-[#EAF6EC] rounded-[8px] p-3.5 space-y-1">
                    <p class="text-[14px] font-bold text-[#181C1F] leading-snug">
                        ${escapeHtml(target.name || '-')}
                    </p>
                    <p class="text-[12.5px] font-medium text-[#486284] tabular-nums">
                        NIP ${escapeHtml(target.nip || '-')}
                    </p>
                </div>

                <div class="space-y-2.5 pt-1">
                    <button
                        type="button"
                        data-action="madmin-mobile-cancel-subpage"
                        class="w-full min-h-[44px] bg-white border border-[#308242] text-[#308242] font-semibold text-[14px] rounded-[8px] transition cursor-pointer"
                    >
                        Tidak
                    </button>
                    <button
                        type="button"
                        data-action="madmin-confirm-delete"
                        data-user-id="${target.id}"
                        ${busy ? 'disabled' : ''}
                        class="w-full min-h-[44px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] transition cursor-pointer disabled:opacity-60"
                    >
                        ${busy ? 'Memproses...' : 'Iya'}
                    </button>
                </div>
            </div>
        </div>
    `;
}

export function renderMasterAdminView(state) {
    const madmin = state.masterAdmin;
    const rows = Array.isArray(madmin.lecturers) ? madmin.lecturers : [];
    const currentUserId = Number(state.user?.id || 0);

    if (madmin.loading && !madmin.loaded) {
        return `
            <div class="w-full max-w-[780px] mx-auto py-14 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat Daftar Dosen Admin...</p>
            </div>
        `;
    }

    if (madmin.mobileSubpage === 'add') {
        return `${renderMobileAddSubpage(state)}<div class="hidden sm:block">${renderDesktopMasterAdmin(state, rows, currentUserId)}</div>`;
    }
    if (madmin.mobileSubpage === 'revoke' && madmin.revokeTarget) {
        return `${renderMobileRevokeSubpage(state)}<div class="hidden sm:block">${renderDesktopMasterAdmin(state, rows, currentUserId)}</div>`;
    }

    const mobileCards = rows.length > 0
        ? rows.map((u) => {
            const isSelf = Number(u.id) === currentUserId;
            const nipText = u.nip || '-';
            const nameText = u.name || u.email || 'Dosen Pengampu';
            return `
                <div class="bg-white border border-[#B7E1C1] rounded-[10px] p-4 space-y-3 shadow-[0_2px_8px_rgba(48,130,66,0.04)]">
                    <div class="space-y-1">
                        <p class="text-[14px] font-bold text-[#181C1F] leading-snug break-words">${escapeHtml(nameText)}</p>
                        <p class="text-[12.5px] font-medium text-[#5F7693] tabular-nums">NIP ${escapeHtml(nipText)}</p>
                    </div>
                    ${isSelf
                        ? `<div class="w-full min-h-[40px] rounded-[8px] bg-[#F3FBF5] border border-[#C5E9CD] text-[12px] font-semibold text-[#5F7693] flex items-center justify-center">Akun Anda (Aktif)</div>`
                        : `
                            <button
                                type="button"
                                data-action="madmin-confirm-revoke"
                                data-user-id="${u.id}"
                                data-user-name="${escapeHtml(nameText)}"
                                data-user-nip="${escapeHtml(nipText)}"
                                class="w-full min-h-[42px] rounded-[8px] bg-white active:bg-[#EAF6EC] border border-[#308242] text-[#308242] font-semibold text-[13.5px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
                            >
                                ${uiIcons.trash('w-4 h-4 text-[#308242]')}
                                <span>Cabut Hak Akses</span>
                            </button>
                        `
                    }
                </div>
            `;
        }).join('')
        : `
            <div class="bg-[#C5E9CD]/75 border border-[#8DD99D] rounded-[10px] p-4 space-y-3">
                <div class="space-y-1 text-[#181C1F] font-semibold text-[13px]">
                    <p>-</p>
                    <p>-</p>
                </div>
                <button
                    type="button"
                    disabled
                    class="w-full min-h-[42px] rounded-[8px] bg-white border border-[#308242] text-[#308242] font-semibold text-[13.5px] inline-flex items-center justify-center gap-2 opacity-80"
                >
                    ${uiIcons.trash('w-4 h-4 text-[#308242]')}
                    <span>Cabut Hak Akses</span>
                </button>
            </div>
        `;

    return `
        <div class="hidden sm:block">
            ${renderDesktopMasterAdmin(state, rows, currentUserId)}
        </div>

        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">
                Selamat Datang
            </h1>

            ${renderIdentityPill(state.user)}

            ${madmin.error ? `
                <div class="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3.5 py-2.5 text-[12.5px] flex items-center justify-between gap-2">
                    <span>${escapeHtml(madmin.error)}</span>
                    <button type="button" data-action="retry-tab" class="font-semibold underline cursor-pointer shrink-0">Coba Lagi</button>
                </div>
            ` : ''}

            <h2 class="text-[17px] font-bold text-[#486284] pt-1">
                Daftar Dosen Admin
            </h2>

            <div class="space-y-3">
                ${mobileCards}
            </div>

            <div class="grid grid-cols-1 gap-2.5">
                <button
                    type="button"
                    data-action="madmin-open-add"
                    class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] inline-flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
                >
                    ${uiIcons.userPlus('w-4 h-4 text-white')}
                    <span>Tambah Admin</span>
                </button>
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="dosen-audit-logs"
                    class="w-full min-h-[44px] bg-white active:bg-[#EAF6EC] border border-[#308242] text-[#308242] font-semibold text-[13.5px] rounded-[8px] inline-flex items-center justify-center gap-2 transition cursor-pointer"
                >
                    ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                    <span>Audit Log</span>
                </button>
            </div>
        </div>
    `;
}

function renderDesktopMasterAdmin(state, rows, currentUserId) {
    const madmin = state.masterAdmin;

    const tableRows = rows.length > 0
        ? rows.map((u, idx) => {
            const isSelf = Number(u.id) === currentUserId;
            const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#EFF9F1]';
            const nipText = u.nip || '-';
            const nameText = u.name || u.email || 'Dosen Pengampu';
            const roleTag = u.user_role === 'admin'
                ? '<span class="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-[3px] bg-[#E6F5EA] text-[#308242]">Master Admin</span>'
                : '';

            return `
                <tr class="${rowBg} border-b border-[#D7EFE0] last:border-b-0 hover:bg-[#E2F5E6]/75 transition">
                    <td class="py-3 px-5 text-[13px] font-medium text-[#30373E] tabular-nums whitespace-nowrap">
                        ${escapeHtml(nipText)}
                    </td>
                    <td class="py-3 px-5 text-[13px] font-medium text-[#181C1F] text-center">
                        <div class="inline-flex flex-wrap items-center justify-center gap-1">
                            <span>${escapeHtml(nameText)}</span>
                            ${roleTag}
                        </div>
                    </td>
                    <td class="py-2.5 px-5 text-center w-[96px]">
                        ${isSelf
                            ? `<span class="text-[11px] font-semibold text-[#94A3B8]">Anda</span>`
                            : `
                                <button
                                    type="button"
                                    data-action="madmin-confirm-revoke"
                                    data-user-id="${u.id}"
                                    data-user-name="${escapeHtml(nameText)}"
                                    data-user-nip="${escapeHtml(nipText)}"
                                    title="Cabut Hak Akses"
                                    aria-label="Cabut Hak Akses ${escapeHtml(nameText)}"
                                    class="inline-flex items-center justify-center w-9 h-9 rounded-[5px] bg-[#E8F6EC] hover:bg-[#C5E9CD] border border-[#8DD99D] text-[#308242] transition cursor-pointer"
                                >
                                    ${uiIcons.trash('w-4 h-4 text-[#308242]')}
                                </button>
                            `
                        }
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr class="bg-white">
                <td class="py-4 px-5 text-[13px] text-[#64748B]">-</td>
                <td class="py-4 px-5 text-[13px] text-[#64748B] text-center">Belum ada data Dosen Pengampu terdaftar.</td>
                <td class="py-4 px-5 text-center text-[13px] text-[#64748B]">-</td>
            </tr>
        `;

    return `
        <div class="w-full max-w-[780px] mx-auto space-y-5 relative z-10">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[28px] font-semibold text-[#486284] tracking-tight">
                    Selamat Datang
                </h1>
            </div>

            ${madmin.error ? `
                <div class="bg-red-50 border border-red-200 text-red-700 rounded-[4px] px-4 py-3 text-[13px] flex items-center justify-between gap-3">
                    <span>${escapeHtml(madmin.error)}</span>
                    <button type="button" data-action="retry-tab" class="font-semibold underline cursor-pointer shrink-0">Coba Lagi</button>
                </div>
            ` : ''}

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-5 sm:p-6 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-4">
                <div class="text-center relative">
                    <h2 class="text-[16px] font-semibold text-[#486284]">
                        Daftar Dosen Admin
                    </h2>
                    <span class="absolute right-0 top-1/2 -translate-y-1/2 text-[12px] font-semibold text-[#308242]">
                        Total: ${rows.length} Dosen
                    </span>
                </div>

                <div class="border border-[#8DD99D] rounded-[4px] overflow-hidden">
                    <div class="max-h-[340px] overflow-y-auto sipad-scroll-green">
                        <table class="w-full text-left border-collapse">
                            <thead class="sticky top-0 z-10 bg-[#AEE2BA] text-[#143D20] text-[12.5px] font-bold">
                                <tr>
                                    <th class="py-2.5 px-5 w-[190px]">NIP</th>
                                    <th class="py-2.5 px-5 text-center">Nama</th>
                                    <th class="py-2.5 px-5 text-center w-[96px]">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${tableRows}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="flex flex-wrap items-center justify-start gap-3">
                <button
                    type="button"
                    data-action="madmin-open-add"
                    class="inline-flex items-center justify-center gap-2 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] px-5 min-h-[42px] rounded-[5px] shadow-xs transition cursor-pointer"
                >
                    ${uiIcons.userPlus('w-4 h-4 text-white')}
                    <span>Tambah Admin</span>
                </button>
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="dosen-audit-logs"
                    class="inline-flex items-center justify-center gap-2 bg-white hover:bg-[#EAF6EC] border-[1.5px] border-[#308242] text-[#308242] font-semibold text-[13.5px] px-5 min-h-[42px] rounded-[5px] transition cursor-pointer"
                >
                    ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                    <span>Audit Log</span>
                </button>
            </div>
        </div>
    `;
}

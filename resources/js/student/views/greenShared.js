import { flower8Petal, roleIcon, uiIcons } from '../icons.js';
import {
    escapeHtml,
    formatDateIndo,
    normalizeRoleCode,
    parseComplaintText,
    roleCompactCode,
    roleFullTitle,
} from '../utils.js';

function shortRoleName(roleObj) {
    if (!roleObj) return '-';
    const code = normalizeRoleCode(roleObj.code || roleObj.name);
    if (code === 'UIUX') return 'UI/UX Designer';
    if (code === 'FE') return 'Frontend Dev';
    if (code === 'BE') return 'Backend Dev';
    if (code === 'PM') return 'Project Manager';
    return roleFullTitle(roleObj.code, roleObj.name);
}

function resolveEvaluationStatus(row) {
    const isLocked = Boolean(row?.is_locked);
    const isOverridden = Boolean(row?.is_overridden);
    const isVerified = Boolean(row?.is_verified || isLocked);

    if (isOverridden) {
        return { key: 'overriden', label: 'Overriden', isLocked };
    }
    if (isVerified) {
        return { key: 'verified', label: 'Verified', isLocked };
    }
    return { key: 'pending', label: 'Pending', isLocked };
}

function renderPaginationControls(currentPage, lastPage, actionName) {
    const pages = [];
    for (let i = 1; i <= lastPage; i++) {
        if (lastPage <= 5 || i === 1 || i === lastPage || Math.abs(i - currentPage) <= 1) {
            pages.push(i);
        }
    }

    const buttons = pages.map((pg) => `
        <button
            type="button"
            data-action="${actionName}"
            data-page="${pg}"
            class="min-w-[30px] sm:min-w-[28px] h-[34px] sm:h-[28px] px-2 rounded-[6px] sm:rounded-[4px] text-[12px] font-bold flex items-center justify-center transition cursor-pointer ${pg === currentPage ? 'bg-[#308242] text-white' : 'border border-[#B7E1C1] bg-white text-[#486284] hover:border-[#308242]'}"
        >
            ${pg}
        </button>
    `).join('');

    return `
        <div class="flex items-center gap-1.5">
            <button
                type="button"
                data-action="${actionName}"
                data-page="${Math.max(1, currentPage - 1)}"
                ${currentPage <= 1 ? 'disabled' : ''}
                class="w-[34px] sm:w-[28px] h-[34px] sm:h-[28px] rounded-[6px] sm:rounded-[4px] border border-[#B7E1C1] bg-white text-[#486284] flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
                ${uiIcons.chevronLeft('w-3.5 h-3.5')}
            </button>
            ${buttons}
            <button
                type="button"
                data-action="${actionName}"
                data-page="${Math.min(lastPage, currentPage + 1)}"
                ${currentPage >= lastPage ? 'disabled' : ''}
                class="w-[34px] sm:w-[28px] h-[34px] sm:h-[28px] rounded-[6px] sm:rounded-[4px] border border-[#B7E1C1] bg-white text-[#486284] flex items-center justify-center cursor-pointer disabled:opacity-40"
            >
                ${uiIcons.chevronRight('w-3.5 h-3.5')}
            </button>
        </div>
    `;
}

function renderOverrideDropdown(scope, slot, selectedRoleId, roles, openSlot) {
    const isOpen = openSlot === slot;
    const selectedRole = roles.find((r) => Number(r.id) === Number(selectedRoleId));
    const displayLabel = selectedRole
        ? roleCompactCode(selectedRole.code, selectedRole.name)
        : (slot === 1 ? 'Pilih Role Baru' : 'Role 2 (Opsional)');

    const menuItems = roles.map((r) => {
        const isCurrent = Number(r.id) === Number(selectedRoleId);
        const codeLabel = roleCompactCode(r.code, r.name);
        return `
            <button
                type="button"
                data-action="${scope}-pick-override-role"
                data-slot="${slot}"
                data-role-id="${r.id}"
                class="w-full px-3 py-2 flex items-center gap-2 text-left text-[12.5px] font-medium transition border-b border-[#B7E1C1]/70 last:border-b-0 cursor-pointer ${isCurrent ? 'bg-[#E6F5EA] text-[#14532D] font-bold' : 'bg-white text-[#1E293B] hover:bg-[#F3FBF5]'}"
            >
                ${roleIcon(r.code, 'w-4 h-4 text-[#308242] shrink-0')}
                <span>${escapeHtml(codeLabel)}</span>
            </button>
        `;
    }).join('');

    return `
        <div class="relative flex-1 min-w-[92px]">
            <button
                type="button"
                data-action="${scope}-toggle-role-dropdown"
                data-slot="${slot}"
                class="w-full min-h-[38px] px-3 bg-white border border-[#72C384] rounded-[6px] sm:rounded-[4px] flex items-center justify-between gap-1.5 text-[12.5px] font-semibold text-[#308242] hover:bg-[#F3FBF5] transition cursor-pointer"
            >
                <span class="truncate">${escapeHtml(displayLabel)}</span>
                ${uiIcons.chevronDown('w-3.5 h-3.5 text-[#308242] shrink-0')}
            </button>
            ${isOpen ? `
                <div data-dropdown-panel="${scope}-role" class="mt-1.5 border border-[#72C384] rounded-[6px] sm:rounded-[4px] overflow-hidden bg-white shadow-sm">
                    ${menuItems}
                </div>
            ` : ''}
        </div>
    `;
}

function renderDetailPanelBody({
    scope,
    detail,
    detailLoading,
    roles,
    overrideEnabled,
    overrideRole1Id,
    overrideRole2Id,
    openRoleDropdown,
    noteDraft,
    saving,
    mobileFullPage = false,
}) {
    if (detailLoading) {
        return `
            <div class="py-16 flex flex-col items-center justify-center gap-3">
                <div class="w-8 h-8 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[12.5px] text-[#486284]">Memuat detail skillset mahasiswa...</p>
            </div>
        `;
    }

    if (!detail) {
        return '<p class="text-[13px] text-[#64748B] py-6 text-center">Pilih mahasiswa untuk melihat rincian.</p>';
    }

    const student = detail.student || {};
    const evalData = detail.evaluation || {};
    const hasEvaluation = evalData.recommended_score !== null && evalData.recommended_score !== undefined
        || evalData.score_role_1 !== null && evalData.score_role_1 !== undefined;
    const score = hasEvaluation ? Math.round(Number(evalData.recommended_score ?? evalData.score_role_1 ?? 0)) : null;
    const role1 = evalData.final_role || student.role_1;
    const role2 = student.role_2;
    const isLocked = Boolean(evalData.is_locked);
    const isOverridden = Boolean(evalData.is_overridden);
    const skillsByRole = Array.isArray(detail.skills_by_role) ? detail.skills_by_role : [];

    const checkedRoleGroups = skillsByRole
        .map((group) => {
            const checkedSkills = (group.skills || []).filter((sk) => sk.is_checked);
            if (checkedSkills.length === 0) return '';
            const badges = checkedSkills.map((sk) => `
                <span class="inline-flex items-center gap-1.5 bg-[#F3F8F5] border border-[#D4E7D9] text-[#1E293B] text-[11.5px] font-medium px-2.5 py-1 rounded-[4px]">
                    <span class="text-[#308242] font-bold">✓</span>
                    <span>${escapeHtml(sk.name)}</span>
                </span>
            `).join('');
            return `
                <div class="${mobileFullPage ? 'bg-[#EAF6EC] rounded-[8px] p-3 space-y-2' : 'space-y-1.5'}">
                    <p class="text-[11.5px] font-semibold text-[#486284]">${escapeHtml(group.role_name)}:</p>
                    <div class="${mobileFullPage ? 'space-y-1.5 flex flex-col' : 'flex flex-wrap gap-1.5'}">${badges}</div>
                </div>
            `;
        })
        .filter(Boolean)
        .join('');

    const portfolioItems = [];
    if (student.portfolio_link) {
        portfolioItems.push({ label: student.portfolio_link, url: student.portfolio_link });
    }

    const portfolioHtml = portfolioItems.length > 0
        ? portfolioItems.map((pf) => `
            <a
                href="${escapeHtml(pf.url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="w-full border border-[#B7E1C1] hover:border-[#308242] bg-white hover:bg-[#F3FBF5] rounded-[6px] sm:rounded-[4px] px-3 py-2.5 sm:py-2 flex items-center justify-between gap-2 text-[12.5px] sm:text-[12px] font-medium text-[#486284] transition"
            >
                <span class="inline-flex items-center gap-2 min-w-0">
                    ${uiIcons.linkChain('w-3.5 h-3.5 text-[#308242] shrink-0')}
                    <span class="truncate">${escapeHtml(pf.label)}</span>
                </span>
                ${uiIcons.externalLink('w-3.5 h-3.5 text-[#5F7693] shrink-0')}
            </a>
        `).join('')
        : '<p class="text-[12px] text-[#94A3B8] italic">Mahasiswa belum melampirkan tautan portofolio.</p>';

    const rolesList = Array.isArray(roles) && roles.length > 0
        ? roles
        : skillsByRole.map((g) => ({ id: g.role_id, code: g.role_code, name: g.role_name }));

    return `
        <div class="space-y-4">
            ${!mobileFullPage ? `
                <div class="flex items-center justify-between gap-2">
                    <h3 class="text-[15px] font-bold text-[#1E293B]">Detail Mahasiswa</h3>
                    <button
                        type="button"
                        data-action="${scope}-close-detail"
                        aria-label="Tutup Detail Mahasiswa"
                        class="w-8 h-8 rounded-full hover:bg-[#F1F5F9] text-[#64748B] flex items-center justify-center cursor-pointer"
                    >
                        ${uiIcons.closeX('w-4 h-4')}
                    </button>
                </div>
            ` : `
                <h1 class="text-[22px] font-bold text-[#486284] tracking-tight">Detail Mahasiswa</h1>
            `}

            <div class="bg-[#EAF6EC] sm:bg-[#F4F7FA] rounded-[8px] sm:rounded-[5px] px-3.5 py-3 flex ${mobileFullPage ? 'flex-col items-start gap-1' : 'items-center justify-between gap-2'}">
                <div class="min-w-0">
                    <p class="font-bold text-[14px] sm:text-[13.5px] text-[#181C1F] truncate">${escapeHtml(student.name || student.email || '-')}</p>
                    <p class="text-[11.5px] text-[#5F7693] tabular-nums truncate">NIM ${escapeHtml(student.nim || '-')}</p>
                </div>
                <span class="text-[11.5px] font-semibold text-[#308242] sm:text-[#5F7693] shrink-0">
                    ${escapeHtml(student.team_label || 'Belum Tim')}
                </span>
            </div>

            <div class="space-y-2">
                <p class="text-[11px] font-bold uppercase tracking-wider text-[#486284]">ROLE & SKOR</p>
                ${!hasEvaluation ? `
                    <div class="border border-amber-200 bg-amber-50 text-amber-800 rounded-[6px] px-3 py-2 text-[12px] font-medium">
                        Data profiling mahasiswa belum lengkap atau belum tersedia untuk perhitungan rekomendasi.
                    </div>
                ` : ''}
                ${mobileFullPage ? `
                    <div class="border border-[#B7E1C1] rounded-[8px] p-3.5 space-y-3 bg-white">
                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <p class="text-[10.5px] text-[#5F7693]">Role Utama</p>
                                <p class="text-[13px] font-bold text-[#181C1F] mt-0.5">${role1 ? escapeHtml(shortRoleName(role1)) : '-'}</p>
                            </div>
                            <div>
                                <p class="text-[10.5px] text-[#5F7693]">Role Sekunder</p>
                                <p class="text-[13px] font-bold text-[#181C1F] mt-0.5">${role2 ? escapeHtml(shortRoleName(role2)) : '-'}</p>
                            </div>
                        </div>
                        <div class="bg-[#308242] text-white rounded-[6px] py-2.5 text-center">
                            ${score !== null ? `<span class="text-[20px] font-bold tabular-nums">${score}</span><span class="text-[13px] opacity-90">/100</span>` : '<span class="text-[13px] font-semibold">Belum Tersedia</span>'}
                        </div>
                    </div>
                ` : `
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5">
                            ${role1 ? `<span class="bg-[#C5E9CD] text-[#14532D] font-semibold text-[11.5px] px-2.5 py-1 rounded-[4px]">${escapeHtml(roleFullTitle(role1.code, role1.name))}</span>` : '<span class="text-[12px] text-[#94A3B8]">Belum Tersedia</span>'}
                            ${role2 ? `<span class="bg-[#D9F1DF] text-[#166534] font-medium text-[11.5px] px-2.5 py-1 rounded-[4px]">${escapeHtml(roleFullTitle(role2.code, role2.name))}</span>` : ''}
                        </div>
                        <div class="bg-[#308242] text-white rounded-[6px] px-3 py-2 text-center shrink-0 tabular-nums">
                            ${score !== null ? `<span class="text-[17px] font-bold leading-none">${score}</span><span class="text-[11px] opacity-85">/100</span>` : '<span class="text-[11px] font-semibold">-</span>'}
                        </div>
                    </div>
                `}
                ${isOverridden ? `
                    <div class="flex items-center justify-between gap-2 text-[11px] bg-amber-50 border border-amber-200 text-amber-800 rounded-[4px] px-2.5 py-1.5">
                        <span class="font-semibold">[ Diubah oleh Dosen ]</span>
                        ${!isLocked ? `<button type="button" data-action="${scope}-reset-role" class="font-bold underline cursor-pointer shrink-0">Reset</button>` : ''}
                    </div>
                ` : ''}
                ${hasEvaluation && evalData.score_role_1 !== null && evalData.score_role_1 !== undefined ? `
                    <div class="flex flex-wrap items-center gap-3 text-[11px] text-[#5F7693] bg-[#F8FCFA] border border-[#E2F3E7] rounded-[4px] px-2.5 py-1.5 tabular-nums">
                        <span>Skor Role 1: <strong class="text-[#1E293B]">${Number(evalData.score_role_1).toFixed(1)}</strong></span>
                        ${evalData.score_role_2 !== null && evalData.score_role_2 !== undefined ? `<span>Skor Role 2: <strong class="text-[#1E293B]">${Number(evalData.score_role_2).toFixed(1)}</strong></span>` : ''}
                    </div>
                ` : ''}
            </div>

            <div class="space-y-2.5">
                <div class="flex ${mobileFullPage ? 'flex-col items-stretch gap-2.5' : 'items-center justify-between gap-2'}">
                    ${!mobileFullPage ? '<p class="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">CHECKLIST SKILLSET</p>' : ''}
                    <label class="inline-flex items-center gap-2.5 border border-[#8DD99D] sm:border-[#308242] ${mobileFullPage ? 'bg-[#F0FAF2] px-3.5 py-2.5 rounded-[8px]' : 'rounded-[4px] px-2.5 py-1'} text-[12px] font-semibold text-[#1E293B] ${isLocked ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:bg-[#F3FBF5]'}">
                        <input
                            type="checkbox"
                            data-action="${scope}-toggle-override"
                            ${overrideEnabled ? 'checked' : ''}
                            ${isLocked ? 'disabled' : ''}
                            class="accent-[#308242] w-4 h-4 sm:w-3.5 sm:h-3.5"
                        />
                        <span>Manual Override</span>
                    </label>
                </div>

                ${isLocked ? `
                    <p class="text-[11px] text-[#308242] bg-[#F0FAF2] border border-[#B7E1C1] rounded-[4px] px-2.5 py-1.5 inline-flex items-center gap-1.5 w-full">
                        ${uiIcons.lockClosed('w-3.5 h-3.5 shrink-0')}
                        <span>Status mahasiswa ini sudah terkunci (${isOverridden ? 'Overriden' : 'Verified'}). Manual override dikunci oleh Dosen.</span>
                    </p>
                ` : ''}

                ${overrideEnabled && !isLocked ? `
                    <div class="${mobileFullPage ? 'space-y-2.5' : 'flex items-start gap-2.5 pt-0.5'}">
                        ${renderOverrideDropdown(scope, 1, overrideRole1Id, rolesList, openRoleDropdown)}
                        ${renderOverrideDropdown(scope, 2, overrideRole2Id, rolesList, openRoleDropdown)}
                    </div>
                ` : ''}

                ${mobileFullPage ? '<p class="text-[11px] font-bold uppercase tracking-wider text-[#486284] pt-1">CHECKLIST SKILLSET</p>' : ''}

                <div class="space-y-2.5 pt-0.5">
                    ${checkedRoleGroups || '<p class="text-[12px] text-[#94A3B8] italic">Belum ada skillset yang dicentang mahasiswa.</p>'}
                </div>
            </div>

            <div class="space-y-2">
                <p class="text-[11px] font-bold uppercase tracking-wider text-[#486284]">PORTOFOLIO & BUKTI</p>
                <div class="space-y-1.5">
                    ${portfolioHtml}
                </div>
            </div>

            <div class="space-y-1.5">
                <label for="${scope}-note-input" class="block text-[11px] font-bold uppercase tracking-wider text-[#486284]">
                    CATATAN EVALUASI
                </label>
                <textarea
                    id="${scope}-note-input"
                    rows="2"
                    data-input="${scope}-note"
                    placeholder="Tambahkan catatan rekomendasi / hasil tinjauan portofolio..."
                    class="w-full px-3 py-2 text-[16px] sm:text-[12.5px] border border-[#B7E1C1] focus:border-[#308242] rounded-[6px] sm:rounded-[4px] text-[#1E293B] focus:outline-none resize-none"
                >${escapeHtml(noteDraft || '')}</textarea>
                <button
                    type="button"
                    data-action="${scope}-save-note"
                    ${saving ? 'disabled' : ''}
                    class="w-full min-h-[36px] border border-[#308242] bg-[#EAF6EC] hover:bg-[#D5EEDC] text-[#308242] font-semibold text-[12px] rounded-[6px] sm:rounded-[4px] transition cursor-pointer disabled:opacity-60"
                >
                    Simpan Catatan Evaluasi
                </button>
            </div>

            <button
                type="button"
                data-action="${scope}-save-detail"
                ${saving ? 'disabled' : ''}
                class="w-full min-h-[44px] sm:min-h-[42px] bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] sm:text-[13px] rounded-[8px] sm:rounded-[4px] shadow-xs transition cursor-pointer disabled:opacity-60"
            >
                ${saving ? 'Menyimpan...' : (overrideEnabled && !isLocked ? 'Simpan Override & Verifikasi' : 'Verifikasi Profil')}
            </button>
        </div>
    `;
}

export function renderGreenStudentDirectory({
    scope, // 'practitioner' | 'dosen'
    pageTitle,
    identityText = '',
    loading,
    loaded,
    error,
    students,
    meta,
    search,
    roles,
    selectedUserId,
    detailLoading,
    detail,
    overrideEnabled,
    overrideRole1Id,
    overrideRole2Id,
    openRoleDropdown,
    noteDraft,
    saving,
    backAction = null,
    backLabel = 'Kembali ke Monitoring',
}) {
    if (loading && !loaded) {
        return `
            <div class="w-full max-w-[820px] mx-auto py-14 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat Daftar Mahasiswa & Skillset...</p>
            </div>
        `;
    }

    const rows = Array.isArray(students) ? students : [];
    const total = Number(meta?.total ?? rows.length);
    const perPage = Number(meta?.per_page ?? 6);
    const currentPage = Number(meta?.current_page ?? 1);
    const lastPage = Math.max(1, Number(meta?.last_page ?? 1));
    const fromNum = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const toNum = total === 0 ? 0 : Math.min(total, fromNum + rows.length - 1);
    const hasDetail = Boolean(selectedUserId);

    const desktopRows = rows.length > 0
        ? rows.map((row) => {
            const isSelected = Number(selectedUserId) === Number(row.user_id);
            const hasRowEval = (row.recommended_score !== null && row.recommended_score !== undefined)
                || (row.score_role_1 !== null && row.score_role_1 !== undefined);
            const scoreDisplay = hasRowEval
                ? `<span class="font-bold text-[#308242]">${Math.round(Number(row.recommended_score ?? row.score_role_1 ?? 0))}</span><span class="text-[#64748B]">/100</span>`
                : '<span class="text-[#94A3B8] italic">-</span>';
            const role1Label = row.final_role ? shortRoleName(row.final_role) : (row.role_1 ? shortRoleName(row.role_1) : '-');
            const role2Label = row.role_2 ? shortRoleName(row.role_2) : '-';
            const evalStatus = resolveEvaluationStatus(row);
            const lockIconHtml = evalStatus.isLocked
                ? `<span title="Terkunci">${uiIcons.lockClosed('w-3.5 h-3.5 shrink-0')}</span>`
                : '';
            const statusToneClass = evalStatus.key === 'verified'
                ? 'text-[#308242]'
                : (evalStatus.key === 'overriden' ? 'text-amber-600' : 'text-[#DC2626]');
            const statusHtml = `<span class="inline-flex items-center gap-1 ${statusToneClass} font-semibold text-[11.5px] whitespace-nowrap"><span>${evalStatus.label}</span>${lockIconHtml}</span>`;

            return `
                <tr class="${isSelected ? 'bg-[#EBF7EE]' : 'bg-white hover:bg-[#F7FCF8]'} border-b border-[#E5F2E9] last:border-b-0 transition">
                    <td class="py-2.5 px-2.5 text-[11.5px] text-[#334155] tabular-nums whitespace-nowrap">${escapeHtml(row.nim || '-')}</td>
                    <td class="py-2.5 px-2.5 text-[12px] font-semibold text-[#1E293B]">${escapeHtml(row.name || row.email || '-')}</td>
                    <td class="py-2.5 px-2 text-[11.5px] text-[#475569]">${escapeHtml(role1Label)}</td>
                    <td class="py-2.5 px-2 text-[11.5px] text-[#475569]">${escapeHtml(role2Label)}</td>
                    <td class="py-2.5 px-2 text-[11.5px] tabular-nums whitespace-nowrap">${scoreDisplay}</td>
                    <td class="py-2.5 px-2">${statusHtml}</td>
                    <td class="py-2 px-2.5 whitespace-nowrap">
                        <button
                            type="button"
                            data-action="${scope}-open-detail"
                            data-user-id="${row.user_id}"
                            class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-[#308242] bg-white hover:bg-[#EAF7ED] text-[#1E293B] text-[11.5px] font-medium transition cursor-pointer"
                        >
                            ${uiIcons.fileText('w-3.5 h-3.5 text-[#308242]')}
                            <span>Detail</span>
                        </button>
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr>
                <td colspan="7" class="py-10 px-4 text-center text-[13px] text-[#64748B]">
                    Tidak ada mahasiswa yang cocok dengan pencarian Anda.
                </td>
            </tr>
        `;

    const mobileCards = rows.length > 0
        ? rows.map((row) => {
            const hasRowEval = (row.recommended_score !== null && row.recommended_score !== undefined)
                || (row.score_role_1 !== null && row.score_role_1 !== undefined);
            const score = hasRowEval ? Math.round(Number(row.recommended_score ?? row.score_role_1 ?? 0)) : null;
            const role1Label = row.final_role ? shortRoleName(row.final_role) : (row.role_1 ? shortRoleName(row.role_1) : '-');
            const role2Label = row.role_2 ? shortRoleName(row.role_2) : '-';
            const evalStatus = resolveEvaluationStatus(row);
            const lockIconHtml = evalStatus.isLocked
                ? `<span title="Terkunci">${uiIcons.lockClosed('w-3 h-3 shrink-0')}</span>`
                : '';
            const badgeToneClass = evalStatus.key === 'verified'
                ? 'bg-[#308242] text-white'
                : (evalStatus.key === 'overriden'
                    ? 'bg-amber-50 border border-amber-300 text-amber-800'
                    : 'bg-white border border-[#DC2626] text-[#DC2626]');
            const badgeHtml = `<span class="inline-flex items-center gap-1 ${badgeToneClass} text-[11px] font-semibold px-2.5 py-1 rounded-[6px] shrink-0"><span>${evalStatus.label}</span>${lockIconHtml}</span>`;

            return `
                <div class="border border-[#B7E1C1] bg-white rounded-[10px] p-4 space-y-3 shadow-[0_2px_8px_rgba(48,130,66,0.04)]">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <p class="font-bold text-[14px] text-[#181C1F] leading-snug">${escapeHtml(row.name || row.email || '-')}</p>
                            <p class="text-[12px] text-[#5F7693] tabular-nums mt-0.5">NIM ${escapeHtml(row.nim || '-')}</p>
                        </div>
                        ${badgeHtml}
                    </div>
                    <div class="bg-[#EAF6EC] rounded-[8px] px-3 py-2.5 grid grid-cols-2 gap-3">
                        <div class="min-w-0">
                            <p class="text-[10.5px] text-[#5F7693]">Role Utama</p>
                            <p class="text-[12.5px] font-bold text-[#181C1F] truncate mt-0.5">${escapeHtml(role1Label)}</p>
                        </div>
                        <div class="min-w-0">
                            <p class="text-[10.5px] text-[#5F7693]">Role Sekunder</p>
                            <p class="text-[12.5px] font-bold text-[#181C1F] truncate mt-0.5">${escapeHtml(role2Label)}</p>
                        </div>
                    </div>
                    <div class="flex items-center justify-between gap-3 pt-0.5">
                        <div>
                            <p class="text-[10.5px] text-[#5F7693]">Score</p>
                            <p class="text-[17px] font-bold text-[#308242] tabular-nums leading-tight">${score !== null ? `${score}<span class="text-[13px]">/100</span>` : '<span class="text-[14px] text-[#94A3B8]">-</span>'}</p>
                        </div>
                        <button
                            type="button"
                            data-action="${scope}-open-detail"
                            data-user-id="${row.user_id}"
                            class="min-w-[130px] min-h-[40px] px-4 rounded-[8px] border border-[#308242] bg-white active:bg-[#EAF6EC] text-[#181C1F] text-[13px] font-semibold cursor-pointer"
                        >
                            Detail
                        </button>
                    </div>
                </div>
            `;
        }).join('')
        : '<p class="text-[13px] text-center text-[#64748B] py-6">Tidak ada data mahasiswa.</p>';

    const containerMax = hasDetail ? 'max-w-[1220px]' : 'max-w-[820px]';

    const titleBoxHtml = `
        <div class="${hasDetail && scope === 'dosen' ? 'w-full max-w-[760px] mx-auto ' : ''}bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)] relative">
            ${backAction ? `
                <button
                    type="button"
                    data-action="${backAction}"
                    class="absolute left-4 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#308242] hover:underline cursor-pointer"
                >
                    ${uiIcons.arrowLeft('w-3.5 h-3.5')}
                    <span class="hidden md:inline">${escapeHtml(backLabel)}</span>
                </button>
            ` : ''}
            <h1 class="text-[28px] font-semibold text-[#486284] tracking-tight">
                ${escapeHtml(pageTitle)}
            </h1>
        </div>
    `;

    const errorBoxHtml = error ? `
        <div class="bg-red-50 border border-red-200 text-red-700 rounded-[4px] px-4 py-3 text-[13px] flex items-center justify-between gap-2">
            <span>${escapeHtml(error)}</span>
            <button type="button" data-action="retry-tab" class="font-semibold underline cursor-pointer">Coba Lagi</button>
        </div>
    ` : '';

    const tableCardHtml = `
        <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-4 sm:p-5 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="text-[16px] font-semibold text-[#181C1F]">Daftar Mahasiswa & Skillset</h2>
                <span class="text-[12px] font-semibold text-[#308242]">Total: ${total} Mahasiswa</span>
            </div>

            <div class="flex items-center gap-2.5">
                <div class="relative flex-1">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                        ${uiIcons.search('w-4 h-4 text-[#64748B]')}
                    </span>
                    <input
                        type="search"
                        data-input="${scope}-search"
                        value="${escapeHtml(search || '')}"
                        placeholder="Cari NIM / Nama..."
                        class="w-full min-h-[38px] pl-9 pr-3 border border-[#8DD99D] focus:border-[#308242] rounded-[4px] text-[13px] text-[#1E293B] focus:outline-none"
                    />
                </div>
                <button
                    type="button"
                    data-action="${scope}-export"
                    class="min-h-[38px] px-3.5 inline-flex items-center justify-center gap-2 border border-[#308242] bg-white hover:bg-[#F1FAF3] text-[#1E293B] text-[12.5px] font-semibold rounded-[4px] transition cursor-pointer shrink-0"
                >
                    ${uiIcons.downloadTray('w-4 h-4 text-[#308242]')}
                    <span>Export Data</span>
                </button>
            </div>

            <div class="border border-[#B7E1C1] rounded-[4px] overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead class="bg-[#AEE2BA] text-[#143D20] text-[11.5px] font-bold">
                        <tr>
                            <th class="py-2.5 px-2.5">NIM</th>
                            <th class="py-2.5 px-2.5">Nama Mahasiswa</th>
                            <th class="py-2.5 px-2">Role Utama</th>
                            <th class="py-2.5 px-2">Role Sekunder</th>
                            <th class="py-2.5 px-2">Score</th>
                            <th class="py-2.5 px-2">Status</th>
                            <th class="py-2.5 px-2.5">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${desktopRows}
                    </tbody>
                </table>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
                <span>Showing ${fromNum}-${toNum} of ${total}</span>
                ${renderPaginationControls(currentPage, lastPage, `${scope}-page`)}
            </div>
        </div>
    `;

    const detailAsideHtml = hasDetail ? `
        <aside class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-4 sm:p-5 shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
            ${renderDetailPanelBody({
                scope,
                detail,
                detailLoading,
                roles,
                overrideEnabled,
                overrideRole1Id,
                overrideRole2Id,
                openRoleDropdown,
                noteDraft,
                saving,
                mobileFullPage: false,
            })}
        </aside>
    ` : '';

    const splitGridClasses = 'grid-cols-1 md:grid-cols-[1fr_310px] lg:grid-cols-[1fr_340px] xl:grid-cols-[1fr_360px] gap-5 items-start';

    const desktopView = hasDetail && scope === 'dosen'
        ? `
            <div class="hidden sm:block w-full ${containerMax} mx-auto relative z-10 space-y-5">
                ${titleBoxHtml}
                ${errorBoxHtml}
                <div class="grid ${splitGridClasses}">
                    <div class="min-w-0">
                        ${tableCardHtml}
                    </div>
                    ${detailAsideHtml}
                </div>
            </div>
        `
        : `
            <div class="hidden ${hasDetail ? `sm:grid ${splitGridClasses}` : 'sm:block space-y-5'} w-full ${containerMax} mx-auto relative z-10">
                <div class="space-y-5 min-w-0">
                    ${titleBoxHtml}
                    ${errorBoxHtml}
                    ${tableCardHtml}
                </div>
                ${detailAsideHtml}
            </div>
        `;

    const mobileView = hasDetail
        ? `
            <div class="sm:hidden w-full max-w-[440px] mx-auto relative z-10 pb-6">
                ${renderDetailPanelBody({
                    scope,
                    detail,
                    detailLoading,
                    roles,
                    overrideEnabled,
                    overrideRole1Id,
                    overrideRole2Id,
                    openRoleDropdown,
                    noteDraft,
                    saving,
                    mobileFullPage: true,
                })}
            </div>
        `
        : `
            <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
                <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">
                    ${escapeHtml(pageTitle === 'Detail Mahasiswa' ? 'Daftar Mahasiswa' : pageTitle)}
                </h1>

                ${identityText ? `
                    <div class="bg-[#EAF6EC] rounded-[8px] px-3.5 py-2.5 text-[12.5px] font-medium text-[#486284]">
                        ${escapeHtml(identityText)}
                    </div>
                ` : ''}

                <div class="space-y-0.5">
                    <h2 class="text-[16px] font-bold text-[#486284]">Daftar Mahasiswa & Skillset</h2>
                    <p class="text-[12px] text-[#5F7693]">Total: ${total} Mahasiswa</p>
                </div>

                ${error ? `
                    <div class="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3.5 py-2.5 text-[12.5px] flex items-center justify-between gap-2">
                        <span>${escapeHtml(error)}</span>
                        <button type="button" data-action="retry-tab" class="font-semibold underline cursor-pointer shrink-0">Coba Lagi</button>
                    </div>
                ` : ''}

                <div class="space-y-2.5">
                    <div class="relative">
                        <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                            ${uiIcons.search('w-4 h-4 text-[#486284]')}
                        </span>
                        <input
                            type="search"
                            data-input="${scope}-search"
                            value="${escapeHtml(search || '')}"
                            placeholder="Cari NIM / Nama..."
                            class="w-full min-h-[44px] pl-10 pr-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#1E293B] placeholder:text-[#7C93AE] focus:outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        data-action="${scope}-export"
                        class="w-full min-h-[44px] inline-flex items-center justify-center gap-2 border border-[#308242] bg-white active:bg-[#EAF6EC] text-[#308242] text-[13.5px] font-semibold rounded-[8px] transition cursor-pointer"
                    >
                        ${uiIcons.downloadTray('w-4 h-4 text-[#308242]')}
                        <span>Export Data</span>
                    </button>
                </div>

                <div class="space-y-3">
                    ${mobileCards}
                </div>

                <div class="space-y-2 pt-1">
                    <p class="text-[12px] text-[#5F7693]">Showing ${fromNum}-${toNum} of ${total}</p>
                    <div class="flex justify-center">
                        ${renderPaginationControls(currentPage, lastPage, `${scope}-page`)}
                    </div>
                </div>
            </div>
        `;

    return `${desktopView}${mobileView}`;
}

export function renderGreenComplaintsList(complaints = [], loading = false, detailAction = 'staff-open-complaint') {
    if (loading) {
        return `
            <div class="w-full max-w-[780px] mx-auto py-14 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat Daftar Pengaduan...</p>
            </div>
        `;
    }

    const desktopRows = complaints.length > 0
        ? complaints.map((item, idx) => {
            const { reason } = parseComplaintText(item.description);
            const nim = item.reported?.nim || item.reporter?.nim || '-';
            const reportedName = item.reported?.name || item.reported?.email || 'Mahasiswa';
            const statusDot = item.is_reviewed
                ? '<span class="inline-block ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-[3px] bg-[#E6F5EA] text-[#308242]">Ditinjau</span>'
                : '<span class="inline-block ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-[3px] bg-amber-50 text-amber-700 border border-amber-200">Baru</span>';

            return `
                <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FCFA]'} border-b border-[#E2F3E7] last:border-b-0 hover:bg-[#EEF9F1] transition">
                    <td class="py-3 px-4 text-[12px] text-[#334155] tabular-nums whitespace-nowrap">${escapeHtml(nim)}</td>
                    <td class="py-3 px-4 text-[13px] font-medium text-[#1E293B]">
                        <div class="flex flex-wrap items-center">
                            <span>${escapeHtml(reportedName)}</span>
                            ${statusDot}
                        </div>
                    </td>
                    <td class="py-3 px-4 text-[12.5px] text-[#475569] text-center max-w-[230px]">
                        <span class="line-clamp-2">${escapeHtml(reason)}</span>
                    </td>
                    <td class="py-2.5 px-4 text-center w-[90px]">
                        <button
                            type="button"
                            data-action="${detailAction}"
                            data-complaint-id="${item.id}"
                            title="Lihat Detail Pengaduan"
                            class="inline-flex items-center justify-center w-9 h-9 rounded-[4px] border border-[#308242] bg-white hover:bg-[#EAF7ED] text-[#308242] transition cursor-pointer"
                        >
                            ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                        </button>
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr class="bg-white">
                <td colspan="4" class="py-8 px-4 text-center text-[13px] text-[#64748B]">
                    Belum terdapat pengaduan yang dapat diakses.
                </td>
            </tr>
        `;

    const mobileCards = complaints.length > 0
        ? complaints.map((item) => {
            const { reason } = parseComplaintText(item.description);
            const nim = item.reported?.nim || item.reporter?.nim || '-';
            const reportedName = item.reported?.name || item.reported?.email || 'Mahasiswa';
            return `
                <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-4 space-y-3">
                    <div class="space-y-1">
                        <div class="flex items-center justify-between gap-2">
                            <p class="font-bold text-[14.5px] text-[#181C1F]">${escapeHtml(reportedName)}</p>
                            <span class="text-[10.5px] font-semibold px-2 py-0.5 rounded-[4px] ${item.is_reviewed ? 'bg-[#308242] text-white' : 'bg-white border border-amber-300 text-amber-700'}">
                                ${item.is_reviewed ? 'Ditinjau' : 'Baru'}
                            </span>
                        </div>
                        <p class="text-[12px] text-[#5F7693] tabular-nums">NIM ${escapeHtml(nim)}</p>
                    </div>
                    <div class="space-y-0.5">
                        <p class="text-[11px] font-medium text-[#5F7693]">Alasan</p>
                        <p class="text-[13.5px] font-medium text-[#181C1F]">${escapeHtml(reason)}</p>
                    </div>
                    <button
                        type="button"
                        data-action="${detailAction}"
                        data-complaint-id="${item.id}"
                        class="w-full min-h-[42px] bg-white active:bg-[#D5EEDC] border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                        ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                        <span>Detail Pengaduan</span>
                    </button>
                </div>
            `;
        }).join('')
        : `
            <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-5 text-center text-[13px] text-[#486284]">
                Belum terdapat pengaduan yang dapat diakses.
            </div>
        `;

    return `
        <div class="hidden sm:block w-full max-w-[780px] mx-auto space-y-5 relative z-10">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[28px] font-semibold text-[#486284] tracking-tight">
                    List Aduan
                </h1>
            </div>

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] overflow-hidden shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
                <div class="py-3 px-5 border-b border-[#8DD99D] text-center">
                    <h2 class="text-[15.5px] font-semibold text-[#486284]">Daftar Mahasiswa</h2>
                </div>

                <div class="overflow-x-auto max-h-[380px] overflow-y-auto sipad-scroll-green">
                    <table class="w-full text-left border-collapse">
                        <thead class="sticky top-0 z-10 bg-[#AEE2BA] text-[#143D20] text-[12px] font-bold">
                            <tr>
                                <th class="py-2.5 px-4">NIM</th>
                                <th class="py-2.5 px-4">Nama Mahasiswa</th>
                                <th class="py-2.5 px-4 text-center">Alasan</th>
                                <th class="py-2.5 px-4 text-center w-[90px]">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${desktopRows}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">List Aduan</h1>
            ${complaints.length > 0 ? '<h2 class="text-[16px] font-bold text-[#486284]">Daftar Mahasiswa</h2>' : ''}
            <div class="space-y-3">
                ${mobileCards}
            </div>
        </div>
    `;
}

export function renderGreenComplaintDetail(complaint, loading = false, opts = {}) {
    const backAction = opts.backAction || 'staff-back-complaints';
    const reviewAction = opts.reviewAction || 'staff-review-complaint';
    const reviewingId = opts.reviewingId || null;

    if (loading) {
        return `
            <div class="w-full max-w-[660px] mx-auto py-14 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat Detail Pengaduan...</p>
            </div>
        `;
    }

    if (!complaint) {
        return `
            <div class="w-full max-w-[660px] mx-auto bg-white border-[1.5px] border-[#308242] rounded-[4px] p-6 text-center space-y-4">
                <p class="text-[14px] text-[#486284]">Data tiket pengaduan tidak ditemukan.</p>
                <button type="button" data-action="${backAction}" class="inline-flex items-center gap-2 bg-[#308242] text-white font-semibold text-[13px] px-4 min-h-[42px] rounded-[4px] cursor-pointer">
                    ${uiIcons.arrowLeft('w-4 h-4')}
                    <span>Kembali</span>
                </button>
            </div>
        `;
    }

    const { reason, details } = parseComplaintText(complaint.description);
    const reportedName = complaint.reported?.name || complaint.reported?.email || 'Mahasiswa Terlapor';
    const reportedNim = complaint.reported?.nim || '-';
    const reporterName = complaint.reporter?.name || complaint.reporter?.email || 'Pelapor';
    const evidenceName = complaint.evidence_file_path
        ? String(complaint.evidence_file_path).split('/').pop()
        : 'bukti_pengaduan.pdf';
    const isReviewed = Boolean(complaint.is_reviewed);
    const isReviewing = Number(reviewingId) === Number(complaint.id);

    const desktopView = `
        <div class="hidden sm:block w-full max-w-[660px] mx-auto space-y-5 relative z-10">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[28px] font-semibold text-[#486284] tracking-tight">
                    Detail Pengaduan
                </h1>
            </div>

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-5 sm:p-6 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-3.5">
                <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[4px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px] font-medium text-[#1E293B]">
                    <div class="flex items-center gap-2.5 min-w-0">
                        ${uiIcons.userPlus('w-4 h-4 text-[#14532D] shrink-0')}
                        <span class="truncate">${escapeHtml(reportedName)}</span>
                    </div>
                    <span class="text-[11px] font-semibold text-[#14532D]/85 shrink-0">
                        Kelompok ${escapeHtml(String(complaint.team_id || '-'))}
                    </span>
                </div>

                <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[4px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-[13px] tabular-nums text-[#1E293B]">
                    <div class="flex items-center gap-2.5 min-w-0">
                        ${uiIcons.idCard('w-4 h-4 text-[#14532D] shrink-0')}
                        <span class="truncate">${escapeHtml(reportedNim)}</span>
                    </div>
                    <span class="text-[11px] font-sans text-[#14532D]/85 truncate">Pelapor: ${escapeHtml(reporterName)}</span>
                </div>

                <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[4px] px-3.5 py-2.5 flex items-center gap-2.5 text-[13px] text-[#1E293B]">
                    ${uiIcons.clipboardQuestion('w-4 h-4 text-[#14532D] shrink-0')}
                    <span>${escapeHtml(reason)}</span>
                </div>

                <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[4px] px-3.5 py-2 flex flex-wrap items-center gap-2.5">
                    ${uiIcons.fileDoc('w-4 h-4 text-[#14532D] shrink-0')}
                    ${complaint.evidence_exists === false ? `
                        <span class="text-[12px] font-medium text-rose-700">Berkas bukti pendukung tidak tersedia.</span>
                    ` : `
                        <button
                            type="button"
                            data-action="staff-download-evidence"
                            data-complaint-id="${complaint.id}"
                            data-filename="${escapeHtml(evidenceName)}"
                            class="inline-flex items-center gap-1.5 bg-white hover:bg-[#F3FBF5] border border-[#8DD99D] rounded-full px-3 py-1 text-[12px] font-medium text-[#1E293B] shadow-2xs transition cursor-pointer max-w-full"
                        >
                            ${uiIcons.downloadTray('w-3.5 h-3.5 text-[#308242] shrink-0')}
                            <span class="truncate max-w-[240px]">${escapeHtml(evidenceName)}</span>
                        </button>
                    `}
                </div>

                <div class="border border-[#72C384] rounded-[4px] overflow-hidden">
                    <div class="bg-[#C5E9CD] border-b border-[#72C384] px-3.5 py-2 flex items-center gap-2 text-[13px] font-semibold text-[#1E293B]">
                        ${uiIcons.pencil('w-3.5 h-3.5 text-[#14532D]')}
                        <span>Deskripsi lanjut</span>
                    </div>
                    <div class="bg-white p-3.5 min-h-[115px] text-[13px] text-[#486284] leading-relaxed whitespace-pre-line">
                        ${escapeHtml(details)}
                    </div>
                </div>

                <div class="pt-2 flex items-center justify-between gap-2.5">
                    <div>
                        ${isReviewed
                            ? `<span class="inline-flex items-center gap-1.5 bg-[#E6F5EA] border border-[#8DD99D] text-[#308242] text-[12px] font-semibold px-3 py-1.5 rounded-[4px]">
                                ${uiIcons.check('w-3.5 h-3.5')}
                                <span>Sudah Ditinjau${complaint.reviewed_at ? ` • ${escapeHtml(formatDateIndo(complaint.reviewed_at))}` : ''}</span>
                               </span>`
                            : `<button
                                type="button"
                                data-action="${reviewAction}"
                                data-complaint-id="${complaint.id}"
                                ${isReviewing ? 'disabled' : ''}
                                class="inline-flex items-center justify-center gap-1.5 bg-white hover:bg-[#EAF7ED] border-[1.5px] border-[#308242] text-[#308242] font-semibold text-[12.5px] px-4 min-h-[40px] rounded-[4px] transition cursor-pointer disabled:opacity-60"
                               >
                                ${uiIcons.check('w-3.5 h-3.5')}
                                <span>${isReviewing ? 'Menyimpan...' : 'Tandai Sudah Ditinjau'}</span>
                               </button>`
                        }
                    </div>

                    <button
                        type="button"
                        data-action="${backAction}"
                        class="inline-flex items-center justify-center gap-1.5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] px-4 min-h-[40px] rounded-[4px] shadow-xs transition cursor-pointer"
                    >
                        ${uiIcons.arrowLeft('w-3.5 h-3.5')}
                        <span>Kembali</span>
                    </button>
                </div>
            </div>
        </div>
    `;

    const mobileView = `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">Detail Pengaduan</h1>

            <div class="space-y-1.5">
                <p class="text-[12.5px] font-semibold text-[#486284]">Nama Anggota</p>
                <div class="bg-white border border-[#308242] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284]">
                    ${escapeHtml(reportedName)}
                </div>
            </div>

            <div class="space-y-1.5">
                <p class="text-[12.5px] font-semibold text-[#486284]">NIM Anggota</p>
                <div class="bg-white border border-[#308242] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284] tabular-nums">
                    ${escapeHtml(reportedNim)}
                </div>
            </div>

            <div class="space-y-1.5">
                <p class="text-[12.5px] font-semibold text-[#486284]">Alasan pengaduan</p>
                <div class="bg-white border border-[#308242] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284]">
                    ${escapeHtml(reason)}
                </div>
            </div>

            <div class="space-y-2">
                <p class="text-[12.5px] font-semibold text-[#486284]">File Bukti</p>
                ${complaint.evidence_exists === false ? `
                    <div class="bg-rose-50 border border-rose-200 rounded-[8px] px-3.5 py-3 text-[12.5px] font-medium text-rose-700">
                        Berkas bukti pendukung tidak tersedia.
                    </div>
                ` : `
                    <button
                        type="button"
                        data-action="staff-download-evidence"
                        data-complaint-id="${complaint.id}"
                        data-filename="${escapeHtml(evidenceName)}"
                        class="w-full bg-[#BFE6C8] active:bg-[#AEDBB8] rounded-[8px] px-3.5 py-3 flex items-center justify-between gap-2 text-[13px] font-medium text-[#486284] cursor-pointer"
                    >
                        <span class="inline-flex items-center gap-2.5 min-w-0">
                            ${uiIcons.fileDoc('w-4 h-4 text-[#308242] shrink-0')}
                            <span class="truncate">${escapeHtml(evidenceName)}</span>
                        </span>
                        ${uiIcons.downloadTray('w-4 h-4 text-[#308242] shrink-0')}
                    </button>
                `}
            </div>

            <div class="space-y-1.5">
                <p class="text-[12.5px] font-semibold text-[#486284]">Deskripsi lanjut</p>
                <div class="bg-white border border-[#308242] rounded-[8px] p-3.5 min-h-[120px] text-[13.5px] text-[#486284] leading-relaxed whitespace-pre-line">
                    ${escapeHtml(details)}
                </div>
            </div>

            <div class="space-y-2.5 pt-1">
                ${isReviewed
                    ? `<div class="w-full min-h-[40px] bg-[#E6F5EA] border border-[#8DD99D] text-[#308242] text-[12.5px] font-semibold rounded-[8px] inline-flex items-center justify-center gap-1.5 px-3">
                        ${uiIcons.check('w-4 h-4')}
                        <span>Sudah Ditinjau${complaint.reviewed_at ? ` • ${escapeHtml(formatDateIndo(complaint.reviewed_at))}` : ''}</span>
                       </div>`
                    : `<button
                        type="button"
                        data-action="${reviewAction}"
                        data-complaint-id="${complaint.id}"
                        ${isReviewing ? 'disabled' : ''}
                        class="w-full min-h-[44px] bg-white active:bg-[#EAF7ED] border border-[#308242] text-[#308242] font-semibold text-[13.5px] rounded-[8px] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                       >
                        ${uiIcons.check('w-4 h-4')}
                        <span>${isReviewing ? 'Menyimpan...' : 'Tandai Sudah Ditinjau'}</span>
                       </button>`
                }

                <button
                    type="button"
                    data-action="${backAction}"
                    class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] shadow-xs cursor-pointer"
                >
                    Kembali
                </button>
            </div>
        </div>
    `;

    return `${desktopView}${mobileView}`;
}

export function renderTeamRoleMemberGroups(team, { canManageMembers = false, compact = false } = {}) {
    const members = Array.isArray(team?.members) ? team.members : [];
    const roleSections = [
        { code: 'PM', label: 'Project Manager' },
        { code: 'UIUX', label: 'UI/UX' },
        { code: 'FE', label: 'Front End' },
        { code: 'BE', label: 'Back End' },
    ];

    const otherMembers = members.filter(
        (m) => !['PM', 'UIUX', 'FE', 'BE'].includes(normalizeRoleCode(m.role?.code || m.role?.name))
    );
    if (otherMembers.length > 0) {
        roleSections.push({ code: 'OTHER', label: 'Belum Ada Role' });
    }

    return roleSections.map((sec) => {
        const matched = sec.code === 'OTHER'
            ? otherMembers
            : members.filter((m) => normalizeRoleCode(m.role?.code || m.role?.name) === sec.code);

        return `
            <div class="space-y-1">
                <p class="text-[12px] font-bold text-[#486284]">${escapeHtml(sec.label)}</p>
                ${matched.length === 0 ? `
                    <div class="bg-[#F3FBF5] border border-[#B7E1C1] rounded-[6px] sm:rounded-[4px] px-3 ${compact ? 'py-2' : 'py-2'} flex items-center gap-2 text-[12px] italic text-[#5F7693]">
                        ${roleIcon(sec.code, 'w-4 h-4 text-[#72C384] shrink-0')}
                        <span>Belum ada anggota</span>
                    </div>
                ` : matched.map((member) => `
                    <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[6px] sm:rounded-[4px] px-3 py-2 flex items-center justify-between gap-2 text-[12.5px] font-medium text-[#181C1F]">
                        <span class="flex items-center gap-2 min-w-0">
                            ${roleIcon(sec.code, 'w-4 h-4 text-[#308242] shrink-0')}
                            <span class="truncate">${escapeHtml(member.name || member.email || 'Mahasiswa')}</span>
                            ${member.nim ? `<span class="text-[11px] text-[#14532D]/80 tabular-nums shrink-0">(${escapeHtml(member.nim)})</span>` : ''}
                        </span>
                        ${canManageMembers ? `
                            <button
                                type="button"
                                data-action="team-remove-member"
                                data-team-id="${team.id}"
                                data-user-id="${member.user_id}"
                                data-member-name="${escapeHtml(member.name || member.email || 'Mahasiswa')}"
                                title="Keluarkan dari Tim"
                                class="px-2 py-0.5 rounded-[4px] bg-white hover:bg-rose-50 border border-rose-300 text-rose-700 text-[11px] font-semibold cursor-pointer shrink-0 transition"
                            >
                                Hapus
                            </button>
                        ` : ''}
                    </div>
                `).join('')}
            </div>
        `;
    }).join('');
}

export function renderTeamAddMemberPanel(team, teamManage = {}, roles = []) {
    const members = Array.isArray(team?.members) ? team.members : [];
    if (members.length >= 5) {
        return `
            <div class="bg-[#EAF6EC] border border-[#8DD99D] rounded-[6px] px-3 py-2 text-[12px] font-medium text-[#14532D]">
                Tim sudah mencapai batas maksimal 5 anggota.
            </div>
        `;
    }

    const available = Array.isArray(teamManage?.availableStudents) ? teamManage.availableStudents : [];
    const loadingAvailable = Boolean(teamManage?.loadingAvailable);
    const busy = Boolean(teamManage?.busy);
    const hasPm = members.some((m) => normalizeRoleCode(m.role?.code || m.role?.name) === 'PM');
    const isFifthSlot = members.length === 4;
    const blockPmRole = isFifthSlot || (team?.team_type === 'internal' && hasPm);

    const studentOptions = available.length > 0
        ? available.map((s) => {
            const label = s.display_label || `${s.name || s.email} - ${s.nim || '-'} (${s.role_1_code || '-'}/${s.role_2_code || '-'})`;
            return `<option value="${s.user_id}" ${Number(teamManage?.selectedStudentId) === Number(s.user_id) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        }).join('')
        : '<option value="">Tidak ada mahasiswa yang belum punya tim</option>';

    const roleList = Array.isArray(roles) ? roles : [];
    const roleOptions = roleList.map((r) => {
        const code = String(r.code || '').toUpperCase();
        const disabled = blockPmRole && code === 'PM';
        return `
            <option value="${r.id}" ${Number(teamManage?.selectedRoleId) === Number(r.id) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>
                ${escapeHtml(r.name)} (${escapeHtml(code)})${disabled ? ' — tidak tersedia' : ''}
            </option>
        `;
    }).join('');

    return `
        <div class="border border-[#72C384] bg-[#F8FCFA] rounded-[6px] p-3 space-y-2">
            <div class="flex items-center justify-between gap-2">
                <p class="text-[12px] font-bold text-[#308242]">Tambah Anggota (${members.length}/5)</p>
                ${loadingAvailable ? '<span class="text-[11px] text-[#5F7693]">Memuat daftar...</span>' : ''}
            </div>

            ${isFifthSlot ? `
                <p class="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-[4px] px-2.5 py-1.5">
                    Warning: Anggota ke-5 tidak boleh menjadi PM kedua.
                </p>
            ` : ''}

            <select
                data-action="team-pick-available-student"
                class="w-full min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[12.5px] text-[#1E293B]"
            >
                <option value="">-- Pilih Mahasiswa --</option>
                ${studentOptions}
            </select>

            <div class="flex flex-col sm:flex-row gap-2">
                <select
                    data-action="team-pick-member-role"
                    class="flex-1 min-w-0 truncate min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[12.5px] text-[#1E293B]"
                >
                    <option value="">${isFifthSlot ? '-- Pilih Role Anggota ke-5 (Selain PM) --' : 'Role (Otomatis/Profile)'}</option>
                    ${roleOptions}
                </select>
                <button
                    type="button"
                    data-action="team-add-member"
                    data-team-id="${team.id}"
                    ${!teamManage?.selectedStudentId || busy ? 'disabled' : ''}
                    class="min-h-[38px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12px] rounded-[4px] cursor-pointer disabled:opacity-55 shrink-0"
                >
                    ${busy ? 'Menambahkan...' : '+ Tambah Anggota'}
                </button>
            </div>
        </div>
    `;
}

export function renderGreenTeamResults({
    scope, // 'dosen' | 'practitioner' | 'asprak'
    canAssignAsprak = false,
    canCreateCustomTeam = false,
    canManageMembers = false,
    teamManage = {},
    roles = [],
    loading = false,
    loaded = false,
    teams = [],
    teamPage = 1,
    selectedTeamId = null,
    mobileSubpage = null, // null | 'detail' | 'project-edit' | 'assign-asprak'
    projectForm = {},
    projectSubmitting = false,
    complaints = [],
    assistants = [],
    assignModal = {},
}) {
    if (loading && !loaded) {
        return `
            <div class="w-full max-w-[820px] mx-auto py-14 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat Hasil Pengacakan Tim PAD...</p>
            </div>
        `;
    }

    const allTeams = Array.isArray(teams) ? teams : [];
    const perPage = 12;
    const total = allTeams.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const currentPage = Math.min(Math.max(1, Number(teamPage || 1)), lastPage);
    const startIdx = (currentPage - 1) * perPage;
    const pageRows = allTeams.slice(startIdx, startIdx + perPage);
    const fromNum = total === 0 ? 0 : startIdx + 1;
    const toNum = total === 0 ? 0 : Math.min(total, startIdx + pageRows.length);

    const desktopRows = pageRows.length > 0
        ? pageRows.map((t, idx) => {
            const asprakName = t.supervisor?.name || t.supervisor?.email || '-';
            const projectName = t.project?.project_name || t.name || '-';
            const poName = t.project?.owner_display_name || t.project?.owner?.name || '-';
            const memberCount = Number(t.members_count ?? t.members?.length ?? 0);
            const customBadge = t.is_custom
                ? '<span class="ml-1.5 inline-block text-[10px] font-semibold bg-[#E6F5EA] text-[#308242] border border-[#8DD99D] px-1.5 py-0.5 rounded">Custom</span>'
                : '';
            const incompleteBadge = t.team_type === 'internal' && t.is_complete === false
                ? '<span class="ml-1.5 inline-block text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-300 px-1.5 py-0.5 rounded">Komposisi Belum Lengkap</span>'
                : '';
            return `
                <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FCFA]'} border-b border-[#E2F3E7] last:border-b-0 hover:bg-[#EEF9F1] transition">
                    <td class="py-2.5 px-3 text-[12px] font-medium text-[#334155] tabular-nums whitespace-nowrap">
                        Kelompok ${t.id}
                        <span class="ml-1 text-[10.5px] text-[#5F7693]">(${memberCount} Mhs)</span>
                        ${customBadge}${incompleteBadge}
                    </td>
                    <td class="py-2.5 px-3 text-[12px] text-[#334155]">${escapeHtml(asprakName)}</td>
                    <td class="py-2.5 px-3 text-[12px] text-[#1E293B] font-medium">${escapeHtml(projectName)}</td>
                    <td class="py-2.5 px-3 text-[12px] text-[#475569]">${escapeHtml(poName)}</td>
                    <td class="py-2 px-3 text-center whitespace-nowrap">
                        <button
                            type="button"
                            data-action="${scope}-open-team-detail"
                            data-team-id="${t.id}"
                            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] border border-[#308242] bg-white hover:bg-[#EAF7ED] text-[#1E293B] text-[11.5px] font-semibold transition cursor-pointer"
                        >
                            ${uiIcons.fileText('w-3.5 h-3.5 text-[#308242]')}
                            <span>Detail</span>
                        </button>
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr class="bg-white">
                <td colspan="5" class="py-8 px-3 text-center text-[13px] text-[#64748B]">
                    Belum ada hasil pengacakan kelompok yang tersedia.
                </td>
            </tr>
        `;

    const desktopView = `
        <div class="hidden sm:block w-full max-w-[820px] mx-auto space-y-5 relative z-10">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[28px] font-semibold text-[#486284] tracking-tight">
                    Hasil Pengacakan
                </h1>
            </div>

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-4 sm:p-5 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 class="text-[16px] font-bold text-[#181C1F]">Tim PAD</h2>
                        <p class="text-[11.5px] text-[#5F7693] mt-0.5">Total : ${total} Kelompok</p>
                    </div>
                    ${canCreateCustomTeam ? `
                        <button
                            type="button"
                            data-action="team-open-create-custom"
                            data-scope="${scope}"
                            class="min-h-[36px] px-3.5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12px] rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer transition"
                        >
                            ${uiIcons.userPlus('w-3.5 h-3.5 text-white')}
                            <span>+ Buat Tim Custom</span>
                        </button>
                    ` : ''}
                </div>

                <div class="border border-[#B7E1C1] rounded-[4px] overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-[#AEE2BA] text-[#143D20] text-[11.5px] font-bold">
                            <tr>
                                <th class="py-2.5 px-3">Kelompok</th>
                                <th class="py-2.5 px-3">Asisten Praktikum</th>
                                <th class="py-2.5 px-3">Project</th>
                                <th class="py-2.5 px-3">Project Owner</th>
                                <th class="py-2.5 px-3 text-center w-[95px]">Detail</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${desktopRows}
                        </tbody>
                    </table>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
                    <span>Showing ${fromNum}-${toNum} of ${total}</span>
                    ${renderPaginationControls(currentPage, lastPage, `${scope}-team-page`)}
                </div>
            </div>
        </div>
    `;

    const selectedTeam = selectedTeamId
        ? allTeams.find((t) => Number(t.id) === Number(selectedTeamId))
        : null;

    let mobileView = '';

    if (mobileSubpage === 'project-edit' && selectedTeam) {
        mobileView = `
            <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
                <div>
                    <div class="flex items-start justify-between gap-2">
                        <h1 class="text-[22px] font-bold text-[#486284] tracking-tight">INPUT DETAIL PROYEK</h1>
                        ${flower8Petal('w-10 h-10 shrink-0', 'green')}
                    </div>
                    <p class="text-[12.5px] text-[#5F7693] mt-1 leading-relaxed">
                        *Silakan ketik manual detail proyek yang dibawa oleh Mitra / Project Owner untuk kelas PAD.
                    </p>
                </div>

                <div class="space-y-1.5">
                    <label for="${scope}-mob-project-name" class="block text-[13px] font-semibold text-[#486284]">1. Nama Proyek</label>
                    <input
                        id="${scope}-mob-project-name"
                        type="text"
                        data-input="${scope}-project-name"
                        value="${escapeHtml(projectForm.project_name || '')}"
                        placeholder="Type nama proyek (misal: E-Commerce Smart Village)"
                        class="w-full min-h-[46px] px-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#181C1F] placeholder:text-[#7C93AE] focus:outline-none"
                    />
                </div>

                <div class="space-y-1.5">
                    <label for="${scope}-mob-project-owner" class="block text-[13px] font-semibold text-[#486284]">2. Project Owner (PO)</label>
                    <input
                        id="${scope}-mob-project-owner"
                        type="text"
                        data-input="${scope}-project-owner"
                        value="${escapeHtml(projectForm.project_owner_name || '')}"
                        placeholder="Type nama PO (misal: Ir. Hendra S.T., M.Eng.)"
                        class="w-full min-h-[46px] px-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#181C1F] placeholder:text-[#7C93AE] focus:outline-none"
                    />
                </div>

                <div class="space-y-1.5">
                    <label for="${scope}-mob-project-associate" class="block text-[13px] font-semibold text-[#486284]">3. Nama Mitra Proyek</label>
                    <input
                        id="${scope}-mob-project-associate"
                        type="text"
                        data-input="${scope}-project-associate"
                        value="${escapeHtml(projectForm.project_associate || '')}"
                        placeholder="Type nama mitra/perusahaan (misal: PT. Digital Solusindo)"
                        class="w-full min-h-[46px] px-3.5 bg-white border border-[#308242] rounded-[8px] text-[16px] text-[#181C1F] placeholder:text-[#7C93AE] focus:outline-none"
                    />
                </div>

                <button
                    type="button"
                    data-action="${scope}-save-project"
                    ${projectSubmitting ? 'disabled' : ''}
                    class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                    ${projectSubmitting ? 'Menyimpan...' : 'Simpan Detail Proyek'}
                </button>
            </div>
        `;
    } else if (canAssignAsprak && mobileSubpage === 'assign-asprak' && selectedTeam) {
        const previewTeam = allTeams.find((t) => Number(t.id) === Number(assignModal.teamId || selectedTeam.id)) || selectedTeam;
        const previewMembers = Array.isArray(previewTeam.members) ? previewTeam.members : [];
        const roleOrder = ['PM', 'UIUX', 'FE', 'BE'];
        const assistantOptions = assistants.length > 0
            ? assistants.map((a) => `
                <option value="${a.id}" ${Number(assignModal.assistantId) === Number(a.id) ? 'selected' : ''}>
                    ${escapeHtml(a.name || a.email)}
                </option>
            `).join('')
            : '<option value="">Belum ada Asisten Praktikum</option>';
        const teamOptions = allTeams.map((t) => `
            <option value="${t.id}" ${Number(previewTeam.id) === Number(t.id) ? 'selected' : ''}>
                Kelompok ${t.id}
            </option>
        `).join('');

        mobileView = `
            <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
                <div class="space-y-1">
                    <h1 class="text-[22px] font-bold text-[#486284] tracking-tight">Assign Asprak – Kelompok</h1>
                    <p class="text-[13px] text-[#5F7693]">Pilih asisten praktikum dan kelompok yang akan didampingi.</p>
                </div>

                <div class="space-y-1.5">
                    <label for="mob-assign-asprak" class="block text-[13px] font-semibold text-[#486284]">Asisten Praktikum</label>
                    <select
                        id="mob-assign-asprak"
                        data-action="dosen-assign-pick-assistant"
                        class="w-full min-h-[46px] px-3.5 bg-white border border-[#308242] rounded-[8px] text-[15px] text-[#486284]"
                    >
                        ${assistantOptions}
                    </select>
                </div>

                <div class="space-y-1.5">
                    <label for="mob-assign-team" class="block text-[13px] font-semibold text-[#486284]">Nama kelompok</label>
                    <select
                        id="mob-assign-team"
                        data-action="dosen-assign-pick-team"
                        class="w-full min-h-[46px] px-3.5 bg-white border border-[#308242] rounded-[8px] text-[15px] text-[#486284]"
                    >
                        ${teamOptions}
                    </select>
                </div>

                <div class="bg-[#EAF6EC] rounded-[10px] p-4 space-y-3">
                    <h2 class="text-[17px] font-bold text-[#486284]">Detail Kelompok ${previewTeam.id}</h2>
                    <div class="space-y-2">
                        ${roleOrder.map((code) => {
                            const matched = previewMembers.filter((mb) => normalizeRoleCode(mb.role?.code || mb.role?.name) === code);
                            if (matched.length === 0) {
                                return `
                                    <div class="flex items-center gap-2.5 text-[13.5px] text-[#486284]">
                                        ${roleIcon(code, 'w-4 h-4 text-[#308242] shrink-0')}
                                        <span class="truncate">-</span>
                                    </div>
                                `;
                            }
                            return matched.map((m) => `
                                <div class="flex items-center gap-2.5 text-[13.5px] text-[#486284]">
                                    ${roleIcon(code, 'w-4 h-4 text-[#308242] shrink-0')}
                                    <span class="truncate">${escapeHtml(m?.name || m?.email || '-')}</span>
                                </div>
                            `).join('');
                        }).join('')}
                    </div>
                    <div class="pt-1 space-y-1">
                        <p class="text-[11.5px] text-[#5F7693]">Nama Project</p>
                        <p class="text-[15px] font-bold text-[#486284]">${escapeHtml(previewTeam.project?.project_name || 'Belum diisi')}</p>
                        ${previewTeam.project?.project_description ? `<p class="text-[12.5px] text-[#5F7693]">${escapeHtml(previewTeam.project.project_description)}</p>` : ''}
                    </div>
                </div>

                <button
                    type="button"
                    data-action="dosen-assign-save"
                    ${!assignModal.assistantId || assignModal.saving ? 'disabled' : ''}
                    class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] shadow-xs cursor-pointer disabled:opacity-55"
                >
                    ${assignModal.saving ? 'Menyimpan...' : 'Terima'}
                </button>
            </div>
        `;
    } else if (selectedTeam) {
        const members = Array.isArray(selectedTeam.members) ? selectedTeam.members : [];
        const roleSections = [
            { code: 'PM', label: 'Project Manager' },
            { code: 'UIUX', label: 'UI/UX' },
            { code: 'FE', label: 'Front End' },
            { code: 'BE', label: 'Back End' },
        ];
        const teamComplaints = (complaints || []).filter((c) => Number(c.team_id) === Number(selectedTeam.id));
        const openComplaintAction = scope === 'dosen'
            ? 'dosen-open-complaint'
            : scope === 'asprak'
                ? 'asprak-open-complaint'
                : 'practitioner-open-complaint';

        mobileView = `
            <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
                <h1 class="text-[20px] font-bold text-[#486284]">Informasi proyek</h1>

                <div class="space-y-3">
                    <div class="space-y-1">
                        <p class="text-[12.5px] font-semibold text-[#486284]">Nama Project</p>
                        <div class="bg-white border border-[#308242] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284]">
                            ${escapeHtml(selectedTeam.project?.project_name || '-')}
                        </div>
                    </div>
                    <div class="space-y-1">
                        <p class="text-[12.5px] font-semibold text-[#486284]">Project Owner</p>
                        <div class="bg-white border border-[#308242] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284]">
                            ${escapeHtml(selectedTeam.project?.owner_display_name || selectedTeam.project?.owner?.name || '-')}
                        </div>
                    </div>
                    <div class="space-y-1">
                        <p class="text-[12.5px] font-semibold text-[#486284]">Mitra Project</p>
                        <div class="bg-white border border-[#308242] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284]">
                            ${escapeHtml(selectedTeam.project?.project_associate || '-')}
                        </div>
                    </div>
                    <button
                        type="button"
                        data-action="${scope}-open-project-edit"
                        data-team-id="${selectedTeam.id}"
                        class="w-full min-h-[42px] bg-white active:bg-[#EAF6EC] border border-[#308242] text-[#308242] font-semibold text-[13.5px] rounded-[8px] cursor-pointer"
                    >
                        Edit
                    </button>
                </div>

                <h2 class="text-[20px] font-bold text-[#486284] pt-1">Anggota kelompok (${members.length}/5)</h2>
                <div class="space-y-2.5">
                    ${renderTeamRoleMemberGroups(selectedTeam, { canManageMembers, compact: true })}
                    ${canManageMembers ? renderTeamAddMemberPanel(selectedTeam, teamManage, roles) : ''}
                </div>

                <h2 class="text-[20px] font-bold text-[#486284] pt-1">Asisten Praktikum</h2>
                <div class="space-y-2">
                    <div class="bg-[#BFE6C8] rounded-[8px] px-3.5 py-3 text-[13.5px] font-medium text-[#486284]">
                        ${escapeHtml(selectedTeam.supervisor?.name || selectedTeam.supervisor?.email || '-')}
                    </div>
                    ${canAssignAsprak ? `
                        <button
                            type="button"
                            data-action="dosen-open-assign-from-team"
                            data-team-id="${selectedTeam.id}"
                            class="w-full min-h-[42px] bg-white active:bg-[#EAF6EC] border border-[#308242] text-[#308242] font-semibold text-[13.5px] rounded-[8px] cursor-pointer"
                        >
                            Edit Asisten Praktikum
                        </button>
                    ` : ''}
                </div>

                <h2 class="text-[20px] font-bold text-[#486284] pt-1">Pengaduan</h2>
                <div class="space-y-2.5">
                    ${teamComplaints.length > 0 ? teamComplaints.map((c) => {
                        const parsed = parseComplaintText(c.description);
                        const repRole = members.find((m) => Number(m.user_id) === Number(c.reported?.id))?.role?.code || 'MHS';
                        return `
                            <div class="bg-[#BFE6C8] rounded-[10px] p-4 space-y-2.5">
                                <p class="text-[12.5px] font-bold text-[#486284]">
                                    ${escapeHtml(repRole)} - ${escapeHtml(c.reported?.name || '-')} (${escapeHtml(c.reported?.nim || '-')})
                                </p>
                                <p class="text-[12.5px] text-[#486284] leading-relaxed line-clamp-3">
                                    ${escapeHtml(parsed.details)}
                                </p>
                                <p class="text-[12.5px] font-bold text-[#486284]">${escapeHtml(parsed.reason)}</p>
                                <button
                                    type="button"
                                    data-action="${openComplaintAction}"
                                    data-complaint-id="${c.id}"
                                    class="w-full min-h-[40px] bg-white active:bg-[#EAF6EC] border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] cursor-pointer"
                                >
                                    Detail Pengaduan
                                </button>
                            </div>
                        `;
                    }).join('') : `
                        <div class="bg-[#BFE6C8] rounded-[8px] px-3.5 py-3 text-[13.5px] text-[#486284]">-</div>
                    `}
                </div>

                <button
                    type="button"
                    data-action="${canManageMembers ? 'team-detail-done' : `${scope}-close-team-detail`}"
                    ${canManageMembers ? `data-team-id="${selectedTeam.id}" data-scope="${scope}"` : ''}
                    ${canManageMembers && teamManage?.busy ? 'disabled' : ''}
                    class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14px] rounded-[8px] shadow-xs cursor-pointer disabled:opacity-60"
                >
                    ${canManageMembers && teamManage?.busy ? 'Menyimpan...' : 'Selesai'}
                </button>
            </div>
        `;
    } else {
        const mobileTeamCards = pageRows.length > 0
            ? pageRows.map((t) => {
                const asprakName = t.supervisor?.name || t.supervisor?.email || '-';
                const projectName = t.project?.project_name || t.name || '-';
                const poName = t.project?.owner_display_name || t.project?.owner?.name || '-';
                const memberCount = Number(t.members_count ?? t.members?.length ?? 0);
                return `
                    <div class="bg-[#CBEAD2] rounded-[10px] p-4 space-y-2.5">
                        <div class="flex items-center justify-between gap-2">
                            <p class="text-[13px] font-bold text-[#308242]">Kelompok ${t.id} (${memberCount} Mhs)</p>
                            ${t.is_custom ? '<span class="text-[10.5px] font-bold bg-white text-[#308242] px-2 py-0.5 rounded">Custom</span>' : ''}
                        </div>
                        <p class="text-[15.5px] font-bold text-[#486284] leading-snug">${escapeHtml(projectName)}</p>
                        <div class="space-y-1 text-[12px]">
                            <div>
                                <p class="text-[#5F7693]">Asisten Praktikum</p>
                                <p class="font-medium text-[#486284]">${escapeHtml(asprakName)}</p>
                            </div>
                            <div>
                                <p class="text-[#5F7693]">Project Owner</p>
                                <p class="font-medium text-[#486284]">${escapeHtml(poName)}</p>
                            </div>
                        </div>
                        <button
                            type="button"
                            data-action="${scope}-open-team-detail"
                            data-team-id="${t.id}"
                            class="w-full min-h-[40px] bg-white active:bg-[#EAF6EC] border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] cursor-pointer"
                        >
                            Detail
                        </button>
                    </div>
                `;
            }).join('')
            : `
                <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-6 text-center space-y-2">
                    ${flower8Petal('w-12 h-12 mx-auto', 'green')}
                    <p class="text-[14px] font-bold text-[#486284]">Kelompok</p>
                    <p class="text-[18px] font-bold text-[#486284]">-</p>
                    <p class="text-[12.5px] text-[#5F7693]">Asisten Praktikum : -</p>
                    <p class="text-[12.5px] text-[#5F7693]">Project : -</p>
                    <p class="text-[12.5px] text-[#5F7693]">Project Owner : -</p>
                </div>
            `;

        mobileView = `
            <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
                <div class="flex items-center justify-between gap-2">
                    <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">Hasil Pengacakan</h1>
                    ${flower8Petal('w-10 h-10 shrink-0', 'green')}
                </div>
                <div class="flex items-center justify-between gap-2">
                    <div class="space-y-0.5">
                        <h2 class="text-[17px] font-bold text-[#486284]">Tim PAD</h2>
                        <p class="text-[12.5px] text-[#5F7693]">Total : ${total} Kelompok</p>
                    </div>
                    ${canCreateCustomTeam ? `
                        <button
                            type="button"
                            data-action="team-open-create-custom"
                            data-scope="${scope}"
                            class="min-h-[38px] px-3 bg-[#308242] text-white font-semibold text-[12px] rounded-[8px] cursor-pointer"
                        >
                            + Tim Custom
                        </button>
                    ` : ''}
                </div>

                <div class="space-y-3">
                    ${mobileTeamCards}
                </div>

                <div class="space-y-2 pt-1">
                    <p class="text-[12px] text-[#5F7693]">Showing ${fromNum}-${toNum} of ${total}</p>
                    ${total > perPage ? `<div class="flex justify-center">${renderPaginationControls(currentPage, lastPage, `${scope}-team-page`)}</div>` : ''}
                </div>
            </div>
        `;
    }

    return `${desktopView}${mobileView}`;
}

export function renderGreenProjectFormCard(teams = [], form = {}, submitting = false, prefix = 'practitioner') {
    const teamOptions = teams.length > 0
        ? teams.map((t) => `
            <option value="${t.id}" ${Number(form.team_id) === Number(t.id) ? 'selected' : ''}>
                Kelompok ${t.id}${t.project?.project_name ? ` — ${escapeHtml(t.project.project_name)}` : ''}
            </option>
        `).join('')
        : '<option value="">Belum ada kelompok tersedia</option>';

    return `
        <div class="w-full max-w-[600px] mx-auto bg-white border-[1.5px] border-[#308242] rounded-[6px] p-5 sm:p-7 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-4 relative z-10">
            <div>
                <h2 class="text-[17px] sm:text-[19px] font-bold text-[#486284] tracking-tight">
                    INPUT DETAIL PROYEK
                </h2>
                <p class="text-[12px] text-[#5F7693] mt-1">
                    *Silakan ketik manual detail proyek yang dibawa oleh Mitra / Project Owner untuk kelas PAD.
                </p>
            </div>

            ${teams.length > 0 ? `
                <div class="space-y-1.5">
                    <label for="${prefix}-project-team" class="block text-[12.5px] font-bold text-[#308242]">
                        Pilih Kelompok
                    </label>
                    <select
                        id="${prefix}-project-team"
                        data-action="${prefix}-select-project-team"
                        class="w-full min-h-[42px] px-3 bg-white border border-[#72C384] rounded-[5px] text-[16px] sm:text-[13px] text-[#1E293B] focus:outline-none focus:border-[#308242]"
                    >
                        ${teamOptions}
                    </select>
                </div>
            ` : `
                <div class="bg-[#F0FAF2] border border-[#8DD99D] rounded-[4px] px-3.5 py-2.5 text-[12.5px] text-[#308242]">
                    Belum ada kelompok PAD yang terbentuk untuk diisi detail proyeknya.
                </div>
            `}

            <div class="space-y-1.5">
                <label for="${prefix}-project-name" class="block text-[12.5px] font-bold text-[#308242]">
                    1. Nama Proyek
                </label>
                <input
                    id="${prefix}-project-name"
                    type="text"
                    data-input="${prefix}-project-name"
                    value="${escapeHtml(form.project_name || '')}"
                    placeholder="Type nama proyek (misal: E-Commerce Smart Village)"
                    class="w-full min-h-[42px] px-3.5 bg-white border border-[#72C384] rounded-[5px] text-[16px] sm:text-[13px] text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#308242]"
                />
            </div>

            <div class="space-y-1.5">
                <label for="${prefix}-project-owner" class="block text-[12.5px] font-bold text-[#308242]">
                    2. Project Owner (PO)
                </label>
                <input
                    id="${prefix}-project-owner"
                    type="text"
                    data-input="${prefix}-project-owner"
                    value="${escapeHtml(form.project_owner_name || '')}"
                    placeholder="Type nama PO (misal: Ir. Hendra S.T., M.Eng.)"
                    class="w-full min-h-[42px] px-3.5 bg-white border border-[#72C384] rounded-[5px] text-[16px] sm:text-[13px] text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#308242]"
                />
            </div>

            <div class="space-y-1.5">
                <label for="${prefix}-project-associate" class="block text-[12.5px] font-bold text-[#308242]">
                    3. Nama Mitra Proyek
                </label>
                <input
                    id="${prefix}-project-associate"
                    type="text"
                    data-input="${prefix}-project-associate"
                    value="${escapeHtml(form.project_associate || '')}"
                    placeholder="Type nama mitra/perusahaan (misal: PT. Digital Solusindo)"
                    class="w-full min-h-[42px] px-3.5 bg-white border border-[#72C384] rounded-[5px] text-[16px] sm:text-[13px] text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#308242]"
                />
            </div>

            <div class="pt-1">
                <button
                    type="button"
                    data-action="${prefix}-save-project"
                    ${submitting || !form.team_id ? 'disabled' : ''}
                    class="w-full sm:w-auto min-w-[200px] min-h-[44px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] rounded-[5px] shadow-xs transition cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                >
                    ${submitting ? 'Menyimpan...' : 'Simpan Detail Proyek'}
                </button>
            </div>
        </div>
    `;
}

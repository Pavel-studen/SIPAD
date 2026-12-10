import { uiIcons } from '../icons.js';
import { groupRoleSkills } from '../skills.js';
import {
    escapeHtml,
    formatDateIndo,
    formatIsoToIndoDate,
    formatShortRangeHeader,
    INDONESIAN_MONTHS,
    roleCompactCode,
} from '../utils.js';
import {
    renderGreenComplaintDetail,
    renderGreenComplaintsList,
    renderGreenStudentDirectory,
    renderGreenTeamResults,
} from './greenShared.js';

function countRoleQuotaTables(evaluations = []) {
    const groups = {
        PM: { title: 'Project Manager', code: 'PM', rows: [] },
        UIUX: { title: 'UI/UX', code: 'UIUX', rows: [] },
        FE: { title: 'FrontEnd Dev', code: 'FE', rows: [] },
        BE: { title: 'BackEnd Dev', code: 'BE', rows: [] },
    };

    for (const ev of evaluations) {
        if (ev.is_bypass) continue;
        if (!ev.has_evaluation && ev.score_role_1 == null && !ev.final_role) continue;
        const code = String(ev.final_role?.code || ev.recommended_role?.code || ev.role_1?.code || '').toUpperCase();
        if (!groups[code]) continue;
        const score = Number(ev.recommended_score ?? ev.score_role_1 ?? 0);
        groups[code].rows.push({
            user_id: ev.user_id,
            name: ev.name || ev.email || 'Mahasiswa',
            nim: ev.nim || '-',
            score,
            scoreRole1: ev.score_role_1,
            scoreRole2: ev.score_role_2,
        });
    }

    Object.values(groups).forEach((g) => {
        g.rows.sort((a, b) => b.score - a.score);
    });

    const minBalanced = Math.min(
        groups.PM.rows.length,
        groups.UIUX.rows.length,
        groups.FE.rows.length,
        groups.BE.rows.length
    );
    const effectiveQuota = minBalanced;

    return { groups, effectiveQuota };
}

function renderRoleResultCard(group, quota, isExpanded) {
    const quotaCount = Math.max(1, quota);
    const bodyRows = group.rows.length > 0
        ? group.rows.map((r, idx) => {
            const rank = idx + 1;
            const inQuota = rank <= quotaCount;
            return `
                <tr class="border-b border-[#E2F3E7] last:border-b-0 ${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FCFA]'}">
                    <td class="py-2 px-3 text-[11.5px] text-[#64748B] w-[42px] tabular-nums">${rank}</td>
                    <td class="py-2 px-3 text-[11.5px] font-bold text-[#1E293B] w-[62px] tabular-nums">${rank}</td>
                    <td class="py-2 px-3 text-[12px] text-[#475569]">
                        <span class="font-medium text-[#1E293B]">${escapeHtml(r.name)}</span>
                        <span class="text-[11px] text-[#64748B] ml-1 tabular-nums">(${escapeHtml(r.nim)})</span>
                    </td>
                    <td class="py-2 px-3 text-[11.5px] font-semibold text-[#334155] text-right whitespace-nowrap tabular-nums w-[108px]">
                        <div>${Number(r.score || 0).toFixed(1)}</div>
                        ${r.scoreRole1 != null && r.scoreRole2 != null ? `<div class="text-[10px] font-normal text-[#64748B]">R1: ${Number(r.scoreRole1).toFixed(1)} • R2: ${Number(r.scoreRole2).toFixed(1)}</div>` : ''}
                    </td>
                    <td class="py-2 px-3 text-center w-[112px]">
                        ${inQuota
                            ? '<span class="inline-block bg-[#308242] text-white text-[10px] font-bold px-2.5 py-1 rounded-[4px] whitespace-nowrap">Masuk Kuota</span>'
                            : '<span class="inline-block bg-white border border-[#CBD5E1] text-[#64748B] text-[10px] font-bold px-2.5 py-1 rounded-[4px] whitespace-nowrap">Di Luar Kuota</span>'
                        }
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr>
                <td colspan="5" class="py-5 px-3 text-center text-[12px] text-[#94A3B8]">
                    Belum ada mahasiswa pada role ${escapeHtml(group.title)}.
                </td>
            </tr>
        `;

    const mobileCards = group.rows.length > 0
        ? group.rows.map((r, idx) => {
            const rank = idx + 1;
            const inQuota = rank <= quotaCount;
            return `
                <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[8px] p-3 space-y-1.5">
                    <p class="text-[13px] font-bold text-[#181C1F]">${escapeHtml(r.name)} <span class="font-normal text-[#5F7693] text-[11.5px]">(${escapeHtml(r.nim)})</span></p>
                    <p class="text-[11.5px] text-[#5F7693]">No ${rank} • Peringkat ${rank}</p>
                    <div class="flex items-center justify-between gap-2 pt-0.5">
                        <div>
                            <span class="text-[12.5px] font-bold text-[#308242] tabular-nums">Skor ${Number(r.score || 0).toFixed(1)}</span>
                            ${r.scoreRole1 != null && r.scoreRole2 != null ? `<span class="block text-[10.5px] text-[#5F7693] tabular-nums">R1: ${Number(r.scoreRole1).toFixed(1)} • R2: ${Number(r.scoreRole2).toFixed(1)}</span>` : ''}
                        </div>
                        <span class="text-[11px] font-semibold ${inQuota ? 'text-[#14532D]' : 'text-[#5F7693]'}">
                            ${inQuota ? 'Masuk Kuota' : 'Di Luar Kuota'}
                        </span>
                    </div>
                </div>
            `;
        }).join('')
        : `<p class="text-[12px] text-[#94A3B8] py-2">Belum ada mahasiswa pada role ${escapeHtml(group.title)}.</p>`;

    return `
        <div class="bg-white border-[1.5px] border-[#308242] rounded-[6px] sm:rounded-[4px] p-3.5 sm:p-4 space-y-2.5 shadow-[0_2px_10px_rgba(48,130,66,0.04)]">
            <button
                type="button"
                data-action="dosen-toggle-role-card"
                data-code="${group.code}"
                class="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
                <div>
                    <h3 class="text-[14px] font-bold text-[#486284]">${escapeHtml(group.title)}</h3>
                    <p class="text-[11px] text-[#64748B]">Kuota: ${group.rows.length > 0 ? Math.min(group.rows.length, quotaCount) : quotaCount} (${group.rows.length} Terdata)</p>
                </div>
                <span class="bg-[#C5E9CD] text-[#14532D] font-bold text-[11px] px-2.5 py-1 rounded-[4px] shrink-0">
                    ${group.rows.length} Kuota
                </span>
            </button>

            ${isExpanded ? `
                <div class="hidden sm:block border border-[#B7E1C1] rounded-[4px] overflow-x-auto">
                    <table class="w-full text-left border-collapse min-w-[440px]">
                        <thead class="bg-[#C5E9CD] text-[#143D20] text-[11px] font-bold">
                            <tr>
                                <th class="py-2 px-3 w-[42px]">No</th>
                                <th class="py-2 px-3 w-[62px]">Peringkat</th>
                                <th class="py-2 px-3">Identitas Mahasiswa</th>
                                <th class="py-2 px-3 text-right w-[66px]">Skor</th>
                                <th class="py-2 px-3 text-center w-[112px]">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bodyRows}
                        </tbody>
                    </table>
                </div>

                <div class="sm:hidden space-y-2 pt-1">
                    ${mobileCards}
                </div>
            ` : ''}
        </div>
    `;
}

function renderMobileCalendarPage(state) {
    const cm = state.dosen.calendarModal;
    if (!cm) return '';

    const year = Number(cm.viewYear);
    const month = Number(cm.viewMonth);
    const isRange = cm.kind === 'registration';
    const hasExisting = Boolean(cm.initialHadValue);
    const title = hasExisting ? 'Ubah Jadwal' : 'Tambah Jadwal';
    const subtitle = isRange
        ? (cm.startIso
            ? `Rentang jadwal: ${formatShortRangeHeader(cm.startIso, cm.endIso)}`
            : 'Pilih tanggal mulai dan tanggal selesai pada kalender.')
        : (cm.startIso
            ? `Tanggal rilis: ${formatIsoToIndoDate(cm.startIso)}`
            : 'Pilih tanggal rilis tim PAD pada kalender.');

    const firstDayOfMonth = new Date(year, month, 1);
    const jsDay = firstDayOfMonth.getDay();
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const toIso = (y, mZero, d) => `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const cells = [];
    for (let i = 0; i < mondayOffset; i++) {
        cells.push('<div></div>');
    }
    for (let day = 1; day <= daysInMonth; day++) {
        const iso = toIso(year, month, day);
        const isStart = cm.startIso === iso;
        const isEnd = isRange && cm.endIso === iso;
        const inBetween = isRange && cm.startIso && cm.endIso && iso > cm.startIso && iso < cm.endIso;
        let cls = 'border border-[#72C384] bg-white text-[#1E293B]';
        if (isStart || isEnd) cls = 'border border-[#308242] bg-[#308242] text-white font-bold';
        else if (inBetween) cls = 'border border-[#8DD99D] bg-[#C5E9CD] text-[#14532D] font-semibold';

        cells.push(`
            <button
                type="button"
                data-action="dosen-calendar-pick-day"
                data-iso="${iso}"
                class="h-10 w-full rounded-[6px] text-[13px] transition cursor-pointer flex items-center justify-center ${cls}"
            >
                ${day}
            </button>
        `);
    }

    const trailingCount = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= trailingCount; i++) {
        cells.push(`<div class="h-10 w-full flex items-center justify-center text-[12px] text-[#CBD5E1]">${i}</div>`);
    }

    const monthOptions = INDONESIAN_MONTHS.map((label, idx) => `<option value="${idx}" ${idx === month ? 'selected' : ''}>${label}</option>`).join('');
    const yearOptions = Array.from({ length: 10 }, (_, idx) => year - 3 + idx).map((y) => `<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`).join('');

    return `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <div>
                <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">${title}</h1>
                <p class="text-[13px] text-[#5F7693] mt-1">${escapeHtml(subtitle)}</p>
            </div>

            <div class="border border-[#72C384] rounded-[10px] p-4 space-y-3 bg-white">
                <div class="flex items-center justify-between gap-2">
                    <button type="button" data-action="dosen-calendar-prev" class="w-9 h-9 rounded-[6px] border border-[#72C384] text-[#308242] flex items-center justify-center cursor-pointer">
                        ${uiIcons.chevronLeft('w-4 h-4')}
                    </button>
                    <div class="flex items-center gap-1.5">
                        <select data-action="dosen-calendar-month" class="h-9 px-2 border border-[#72C384] rounded-[6px] text-[13.5px] font-bold text-[#486284] bg-white">${monthOptions}</select>
                        <select data-action="dosen-calendar-year" class="h-9 px-2 border border-[#72C384] rounded-[6px] text-[13.5px] font-bold text-[#486284] bg-white">${yearOptions}</select>
                    </div>
                    <button type="button" data-action="dosen-calendar-next" class="w-9 h-9 rounded-[6px] border border-[#72C384] text-[#308242] flex items-center justify-center cursor-pointer">
                        ${uiIcons.chevronRight('w-4 h-4')}
                    </button>
                </div>

                <div class="grid grid-cols-7 gap-1.5 text-center text-[11.5px] font-semibold text-[#5F7693]">
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
                </div>

                <div class="grid grid-cols-7 gap-1.5">
                    ${cells.join('')}
                </div>
            </div>

            <div class="space-y-2.5">
                <button type="button" data-action="mobile-back" class="w-full min-h-[44px] bg-white border border-[#308242] text-[#308242] font-semibold text-[14px] rounded-[8px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="dosen-calendar-save"
                    ${!cm.startIso || cm.saving ? 'disabled' : ''}
                    class="w-full min-h-[44px] bg-[#308242] text-white font-semibold text-[14px] rounded-[8px] shadow-xs cursor-pointer disabled:opacity-55"
                >
                    ${cm.saving ? 'Menyimpan...' : (hasExisting ? 'Simpan Perubahan' : 'Simpan Jadwal')}
                </button>
            </div>
        </div>
    `;
}

function renderMobileConfirmSubpage(kind, state) {
    const busy = state.dosen.busyAction === 'autogroup' || state.dosen.busyAction === 'bypass';
    if (kind === 'confirm-autogroup') {
        return `
            <div class="sm:hidden w-full max-w-[440px] mx-auto pt-4 relative z-10 pb-6">
                <div class="bg-white border border-[#8DD99D] rounded-[12px] p-5 space-y-4 shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
                    <h1 class="text-[22px] font-bold text-[#486284] leading-snug">Konfirmasi Pengacakan Tim</h1>
                    <p class="text-[13.5px] text-[#5F7693]">Apakah Anda yakin ingin melakukan pengacakan tim?</p>
                    <div class="space-y-2.5 pt-1">
                        <button type="button" data-action="mobile-back" class="w-full min-h-[44px] border border-[#308242] text-[#308242] font-semibold text-[14px] rounded-[8px] cursor-pointer">Tidak</button>
                        <button type="button" data-action="dosen-confirm-autogroup" ${busy ? 'disabled' : ''} class="w-full min-h-[44px] bg-[#308242] text-white font-semibold text-[14px] rounded-[8px] cursor-pointer disabled:opacity-60">
                            ${busy ? 'Memproses...' : 'Iya'}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    const bf = state.dosen.bypassForm;
    return `
        <div class="sm:hidden w-full max-w-[440px] mx-auto pt-4 relative z-10 pb-6">
            <div class="bg-white border border-[#8DD99D] rounded-[12px] p-5 space-y-4 shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
                <h1 class="text-[22px] font-bold text-[#486284] leading-snug">Konfirmasi Kunci Tim</h1>
                <p class="text-[13.5px] text-[#5F7693]">Apakah Anda yakin ingin mengunci tim di atas?</p>
                <div class="bg-[#EAF6EC] rounded-[8px] p-3.5 space-y-1.5 text-[12.5px] text-[#486284]">
                    <p class="font-bold text-[14px] text-[#181C1F]">${escapeHtml(bf.team_name || '-')}</p>
                    <p>${escapeHtml(bf.category || 'GEMASTIK - Software Development')}</p>
                    ${bf.members.map((m) => `<p class="tabular-nums">${escapeHtml(m.nim || m.email || '-')} | ${escapeHtml(m.name || m.email)}</p>`).join('')}
                </div>
                <div class="space-y-2.5 pt-1">
                    <button type="button" data-action="mobile-back" class="w-full min-h-[44px] border border-[#308242] text-[#308242] font-semibold text-[14px] rounded-[8px] cursor-pointer">Tidak</button>
                    <button type="button" data-action="dosen-confirm-bypass" ${busy ? 'disabled' : ''} class="w-full min-h-[44px] bg-[#308242] text-white font-semibold text-[14px] rounded-[8px] cursor-pointer disabled:opacity-60">
                        ${busy ? 'Menyimpan...' : 'Iya'}
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderControlTab(state) {
    const d = state.dosen;
    const evals = Array.isArray(d.evaluationsAll) ? d.evaluationsAll : [];
    const teams = Array.isArray(d.teams) ? d.teams : [];
    const settings = d.settings || {};
    const allSettings = settings.all_settings || {};

    const totalKrs = evals.length;
    const formDoneCount = evals.filter((e) => e.role_1 || e.final_role || e.recommended_role).length;
    const formDonePct = totalKrs > 0 ? ((formDoneCount / totalKrs) * 100).toFixed(2) : '0';

    const exclusiveTeams = teams.filter((t) => t.team_type === 'external');
    const internalTeams = teams.filter((t) => t.team_type === 'internal');
    const hasLockedRegularTeams = internalTeams.some((t) => Boolean(t.is_locked));

    const bypassMemberTotal = exclusiveTeams.reduce((acc, t) => acc + Number(t.members_count || t.members?.length || 0), 0);

    const regularLockedEvals = evals.filter((e) => !e.is_bypass && e.is_locked && (e.final_role?.code || e.recommended_role?.code));
    const lockedCount = evals.filter((e) => e.is_locked).length;
    const allLocked = totalKrs > 0 && lockedCount === totalKrs;

    const regTimeline = settings.registration_timeline || 'Belum diatur';
    const releaseTimeline = allSettings.team_release_date || 'Belum diatur';
    const isRole2Req = Boolean(settings.is_role_2_required);

    const { groups, effectiveQuota } = countRoleQuotaTables(evals);

    const minLockedPerRole = Math.min(
        regularLockedEvals.filter((e) => e.final_role?.code === 'PM').length,
        regularLockedEvals.filter((e) => e.final_role?.code === 'UIUX').length,
        regularLockedEvals.filter((e) => e.final_role?.code === 'FE').length,
        regularLockedEvals.filter((e) => e.final_role?.code === 'BE').length
    );
    const unlockedRegCount = evals.filter((e) => !e.is_bypass && !e.is_locked).length;
    const canAutoGroup = minLockedPerRole >= 1 && !hasLockedRegularTeams && unlockedRegCount === 0;

    let statusPillHtml = '';
    if (internalTeams.length > 0) {
        statusPillHtml = `
            <span class="bg-[#C5E9CD] text-[#14532D] font-bold text-[11px] px-2.5 py-0.5 rounded-[4px]">Telah dijalankan</span>
            <span class="font-semibold text-[#486284] text-[13px]">
                ${regularLockedEvals.length} Mahasiswa Reguler + ${exclusiveTeams.length} Tim Khusus Diacak
            </span>
        `;
    } else if (canAutoGroup) {
        statusPillHtml = `
            <span class="bg-[#C5E9CD] text-[#14532D] font-bold text-[11px] px-2.5 py-0.5 rounded-[4px]">Siap</span>
            <span class="font-semibold text-[#486284] text-[13px]">
                ${regularLockedEvals.length} Mahasiswa Reguler + ${exclusiveTeams.length} Tim Khusus Terkunci
            </span>
        `;
    } else {
        statusPillHtml = `
            <span class="bg-rose-100 text-rose-700 font-bold text-[11px] px-2.5 py-0.5 rounded-[4px]">Belum Siap</span>
            <span class="font-semibold text-[#486284] text-[13px]">
                ${unlockedRegCount} Mahasiswa Reguler Belum Terkunci (${regularLockedEvals.length} Terkunci)
            </span>
        `;
    }

    const busyLock = d.busyAction === 'lock';
    const busyAutoGroup = d.busyAction === 'autogroup';
    const isExpanded = (code) => d.previewExpanded || d.expandedRoleCodes?.has(code);
    const dosenName = state.user?.name || 'Dosen Pengampu';

    if (d.mobileSubpage === 'calendar' && d.calendarModal) {
        return `${renderMobileCalendarPage(state)}<div class="hidden sm:block">${renderDesktopControl(state, { totalKrs, formDoneCount, formDonePct, exclusiveTeams, bypassMemberTotal, allLocked, regTimeline, releaseTimeline, isRole2Req, lockedCount, busyLock, busyAutoGroup, groups, effectiveQuota, isExpanded, statusPillHtml, internalTeams, hasLockedRegularTeams })}</div>`;
    }
    if (d.mobileSubpage === 'confirm-autogroup') {
        return `${renderMobileConfirmSubpage('confirm-autogroup', state)}<div class="hidden sm:block">${renderDesktopControl(state, { totalKrs, formDoneCount, formDonePct, exclusiveTeams, bypassMemberTotal, allLocked, regTimeline, releaseTimeline, isRole2Req, lockedCount, busyLock, busyAutoGroup, groups, effectiveQuota, isExpanded, statusPillHtml, internalTeams, hasLockedRegularTeams })}</div>`;
    }

    return `
        <div class="hidden sm:block">
            ${renderDesktopControl(state, { totalKrs, formDoneCount, formDonePct, exclusiveTeams, bypassMemberTotal, allLocked, regTimeline, releaseTimeline, isRole2Req, lockedCount, busyLock, busyAutoGroup, groups, effectiveQuota, isExpanded, statusPillHtml, internalTeams, hasLockedRegularTeams })}
        </div>

        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            ${d.mobileSubpage !== 'preview' ? `
                <div class="bg-[#EAF6EC] rounded-[8px] px-3.5 py-2.5 text-[12.5px] font-medium text-[#486284]">
                    ${escapeHtml(dosenName)} (Dosen)
                </div>
            ` : ''}

            <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">Monitoring</h1>

            ${d.error ? `
                <div class="bg-red-50 border border-red-200 text-red-700 rounded-[8px] px-3.5 py-2.5 text-[12.5px] flex items-center justify-between gap-2">
                    <span>${escapeHtml(d.error)}</span>
                    <button type="button" data-action="retry-tab" class="font-semibold underline cursor-pointer">Coba Lagi</button>
                </div>
            ` : ''}

            <div class="grid grid-cols-2 gap-2.5">
                <div class="bg-[#EAF6EC] rounded-[8px] p-3">
                    <p class="text-[11px] font-medium text-[#5F7693]">Total KRS</p>
                    <p class="text-[14px] font-bold text-[#181C1F] mt-0.5 tabular-nums">${totalKrs} Mahasiswa</p>
                </div>
                <div class="bg-[#EAF6EC] rounded-[8px] p-3">
                    <p class="text-[11px] font-medium text-[#5F7693]">Form Selesai</p>
                    <p class="text-[14px] font-bold text-[#181C1F] mt-0.5 tabular-nums">${formDoneCount} / ${totalKrs} (${formDonePct}%)</p>
                </div>
                <div class="bg-[#EAF6EC] rounded-[8px] p-3">
                    <p class="text-[11px] font-medium text-[#5F7693]">Tim Gemastik & LIDM</p>
                    <p class="text-[14px] font-bold text-[#181C1F] mt-0.5 tabular-nums">${exclusiveTeams.length} Tim (${bypassMemberTotal} Mahasiswa)</p>
                </div>
                <div class="bg-[#EAF6EC] rounded-[8px] p-3">
                    <p class="text-[11px] font-medium text-[#5F7693]">Status Kunci Data</p>
                    <p class="text-[14px] font-bold text-[#181C1F] mt-0.5">${allLocked ? 'Terkunci' : 'Buka'}</p>
                </div>
            </div>

            <div class="border border-[#B7E1C1] bg-white rounded-[10px] p-4 space-y-2.5">
                <p class="text-[13px] font-bold text-[#486284]">Jadwal Pendaftaran</p>
                <p class="text-[13px] text-[#5F7693]">${escapeHtml(regTimeline)}</p>
                <button type="button" data-action="dosen-open-calendar" data-kind="registration" class="w-full min-h-[40px] border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] cursor-pointer">
                    Edit
                </button>
            </div>

            <div class="border border-[#B7E1C1] bg-white rounded-[10px] p-4 space-y-2.5">
                <p class="text-[13px] font-bold text-[#486284]">Jadwal Rilis Tim PAD</p>
                <p class="text-[13px] text-[#5F7693]">${escapeHtml(releaseTimeline)}</p>
                <button type="button" data-action="dosen-open-calendar" data-kind="release" class="w-full min-h-[40px] border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] cursor-pointer">
                    Edit
                </button>
            </div>

            <div class="bg-[#EAF6EC] rounded-[10px] p-4 space-y-2">
                <p class="text-[13px] font-bold text-[#486284]">Kewajiban Role Sekunder (Role 2)</p>
                <label class="flex items-start gap-2.5 text-[12.5px] text-[#486284] cursor-pointer">
                    <input type="checkbox" data-action="dosen-toggle-role2" ${isRole2Req ? 'checked' : ''} class="mt-0.5 w-4 h-4 accent-[#308242] shrink-0" />
                    <span>${isRole2Req ? 'Aktif (Mahasiswa WAJIB memilih Role Pilihan Kedua)' : 'Opsional (Mahasiswa tidak diwajibkan memilih Role Kedua)'}</span>
                </label>
            </div>

            <div class="grid grid-cols-2 gap-2">
                <button type="button" data-action="dosen-open-terms-modal" class="min-h-[38px] px-3 border border-[#8DD99D] bg-white text-[#308242] font-semibold text-[12px] rounded-[8px] cursor-pointer">
                    Syarat Pendaftaran
                </button>
                <button type="button" data-action="nav-tab" data-tab="dosen-skills" class="min-h-[38px] px-3 border border-[#8DD99D] bg-white text-[#308242] font-semibold text-[12px] rounded-[8px] cursor-pointer">
                    Kelola Skillset
                </button>
            </div>
            <button type="button" data-action="nav-tab" data-tab="dosen-audit-logs" class="w-full min-h-[38px] px-3 border border-[#8DD99D] bg-white text-[#308242] font-semibold text-[12px] rounded-[8px] cursor-pointer">
                Audit Log Aktivitas
            </button>

            <button
                type="button"
                data-action="dosen-toggle-lock-all"
                data-mode="${allLocked ? 'unlock' : 'lock'}"
                ${busyLock ? 'disabled' : ''}
                class="w-full min-h-[44px] bg-[#308242] text-white font-semibold text-[13.5px] rounded-[8px] shadow-xs cursor-pointer disabled:opacity-60"
            >
                ${busyLock ? 'Memproses...' : (allLocked ? 'Buka Kunci Semua Data Mahasiswa' : 'Kunci Semua Data Mahasiswa')}
            </button>

            <div class="space-y-2.5 pt-1">
                <div class="flex items-center justify-between gap-2">
                    <h2 class="text-[17px] font-bold text-[#486284]">Hasil Perhitungan Sistem</h2>
                    <button
                        type="button"
                        data-action="dosen-toggle-preview"
                        class="bg-[#EAF6EC] text-[#308242] text-[11px] font-semibold px-2.5 py-1 rounded-[6px] cursor-pointer"
                    >
                        ${d.previewExpanded ? 'Tutup Pratinjau' : 'Pratinjau contoh data'}
                    </button>
                </div>

                ${renderRoleResultCard(groups.PM, effectiveQuota, isExpanded('PM'))}
                ${renderRoleResultCard(groups.UIUX, effectiveQuota, isExpanded('UIUX'))}
                ${renderRoleResultCard(groups.FE, effectiveQuota, isExpanded('FE'))}
                ${renderRoleResultCard(groups.BE, effectiveQuota, isExpanded('BE'))}

                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="dosen-students"
                    class="w-full min-h-[44px] bg-[#308242] text-white font-semibold text-[13.5px] rounded-[8px] shadow-xs cursor-pointer"
                >
                    Detail Lengkap Mahasiswa
                </button>
            </div>

            <div class="bg-[#EAF6EC] rounded-[10px] p-4 space-y-2.5">
                <div class="flex flex-wrap items-center gap-2">
                    ${statusPillHtml}
                </div>
                <button
                    type="button"
                    data-action="dosen-open-autogroup-confirm"
                    ${busyAutoGroup ? 'disabled' : ''}
                    class="w-full min-h-[44px] bg-white border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] px-4 cursor-pointer disabled:opacity-60"
                >
                    ${busyAutoGroup ? 'Menjalankan...' : 'Jalankan pengacakan tim PAD otomatis'}
                </button>
                ${internalTeams.length > 0 && !hasLockedRegularTeams ? `
                    <button type="button" data-action="dosen-reset-grouping" class="w-full min-h-[40px] bg-white border border-rose-300 text-rose-700 font-semibold text-[12.5px] rounded-[8px] cursor-pointer">
                        Reset Pembagian Tim
                    </button>
                ` : ''}
            </div>
        </div>
    `;
}

function renderDesktopControl(state, ctx) {
    const d = state.dosen;
    const {
        totalKrs, formDoneCount, formDonePct, exclusiveTeams, bypassMemberTotal,
        allLocked, regTimeline, releaseTimeline, isRole2Req, lockedCount,
        busyLock, busyAutoGroup, groups, effectiveQuota, isExpanded,
        statusPillHtml, internalTeams, hasLockedRegularTeams,
    } = ctx;

    return `
        <div class="w-full max-w-[780px] mx-auto space-y-5 relative z-10">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[28px] font-semibold text-[#486284] tracking-tight">
                    Monitoring
                </h1>
            </div>

            ${d.error ? `
                <div class="bg-red-50 border border-red-200 text-red-700 rounded-[4px] px-4 py-3 text-[13px] flex items-center justify-between gap-2">
                    <span>${escapeHtml(d.error)}</span>
                    <button type="button" data-action="retry-tab" class="font-semibold underline cursor-pointer">Coba Lagi</button>
                </div>
            ` : ''}

            <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div class="bg-white border-[1.5px] border-[#72C384] rounded-[4px] p-3">
                    <p class="text-[11px] font-bold text-[#308242]">Total KRS</p>
                    <p class="text-[13px] font-semibold text-[#486284] mt-1 tabular-nums">${totalKrs} Mahasiswa</p>
                </div>
                <div class="bg-white border-[1.5px] border-[#72C384] rounded-[4px] p-3">
                    <p class="text-[11px] font-bold text-[#308242]">Form Selesai</p>
                    <p class="text-[13px] font-semibold text-[#486284] mt-1 tabular-nums">${formDoneCount} / ${totalKrs} (${formDonePct}%)</p>
                </div>
                <div class="bg-white border-[1.5px] border-[#72C384] rounded-[4px] p-3">
                    <p class="text-[11px] font-bold text-[#308242]">Tim Gemastik & LIDM</p>
                    <p class="text-[13px] font-semibold text-[#486284] mt-1 tabular-nums">${exclusiveTeams.length} Tim (${bypassMemberTotal} Mhs)</p>
                </div>
                <div class="bg-white border-[1.5px] border-[#72C384] rounded-[4px] p-3">
                    <p class="text-[11px] font-bold text-[#308242]">Status Kunci Data</p>
                    <p class="text-[13px] font-semibold text-[#486284] mt-1 inline-flex items-center gap-1.5">
                        ${allLocked ? uiIcons.lockClosed('w-3.5 h-3.5 text-[#308242]') : uiIcons.unlockOpen('w-3.5 h-3.5 text-[#308242]')}
                        <span>${allLocked ? 'Terkunci' : 'Buka'}</span>
                    </p>
                </div>
            </div>

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-5 space-y-3 shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <div class="grid grid-cols-[205px_1fr_88px] gap-2 items-stretch">
                    <div class="bg-[#C5E9CD] text-[#14532D] font-bold text-[12.5px] rounded-[4px] px-3 py-2 flex items-center">
                        Jadwal Pendaftaran
                    </div>
                    <div class="border border-[#72C384] rounded-[4px] px-3 py-2 text-[12.5px] font-semibold text-[#486284] flex items-center justify-center text-center">
                        ${escapeHtml(regTimeline)}
                    </div>
                    <button type="button" data-action="dosen-open-calendar" data-kind="registration" class="min-h-[38px] bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[4px] inline-flex items-center justify-center gap-1.5 px-3 transition cursor-pointer">
                        ${uiIcons.pencil('w-3.5 h-3.5 text-white')}
                        <span>Edit</span>
                    </button>
                </div>

                <div class="grid grid-cols-[205px_1fr_88px] gap-2 items-stretch">
                    <div class="bg-[#C5E9CD] text-[#14532D] font-bold text-[12.5px] rounded-[4px] px-3 py-2 flex items-center">
                        Jadwal Rilis Tim PAD
                    </div>
                    <div class="border border-[#72C384] rounded-[4px] px-3 py-2 text-[12.5px] font-semibold text-[#486284] flex items-center justify-center text-center">
                        ${escapeHtml(releaseTimeline)}
                    </div>
                    <button type="button" data-action="dosen-open-calendar" data-kind="release" class="min-h-[38px] bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[4px] inline-flex items-center justify-center gap-1.5 px-3 transition cursor-pointer">
                        ${uiIcons.pencil('w-3.5 h-3.5 text-white')}
                        <span>Edit</span>
                    </button>
                </div>

                <div class="grid grid-cols-[205px_1fr] gap-2 items-stretch">
                    <div class="bg-[#C5E9CD] text-[#14532D] font-bold text-[12.5px] rounded-[4px] px-3 py-2 flex items-center">
                        Kewajiban Role Sekunder (Role 2)
                    </div>
                    <label class="border border-[#72C384] rounded-[4px] px-3 py-2 text-[12.5px] font-medium text-[#486284] flex items-center gap-2.5 cursor-pointer hover:bg-[#F3FBF5]">
                        <input type="checkbox" data-action="dosen-toggle-role2" ${isRole2Req ? 'checked' : ''} class="w-4 h-4 accent-[#308242] cursor-pointer shrink-0" />
                        <span>${isRole2Req ? 'Aktif (Mahasiswa WAJIB memilih Role Pilihan Kedua)' : 'Opsional (Mahasiswa tidak diwajibkan memilih Role Kedua)'}</span>
                    </label>
                </div>

                <div class="pt-1 flex flex-wrap items-center justify-center gap-3">
                    <button
                        type="button"
                        data-action="nav-tab"
                        data-tab="dosen-skills"
                        class="min-h-[42px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[4px] shadow-xs transition cursor-pointer"
                    >
                        Kelola Skillset Peran
                    </button>
                    <button
                        type="button"
                        data-action="nav-tab"
                        data-tab="dosen-audit-logs"
                        class="min-h-[42px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[4px] shadow-xs transition cursor-pointer"
                    >
                        Audit Log
                    </button>
                </div>

                <div class="pt-1 flex flex-wrap items-center justify-center gap-3">
                    ${allLocked
                        ? `<button type="button" data-action="dosen-toggle-lock-all" data-mode="unlock" ${busyLock ? 'disabled' : ''} class="min-w-[230px] min-h-[42px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[4px] shadow-xs transition cursor-pointer disabled:opacity-60">${busyLock ? 'Memproses...' : 'Buka Kunci Semua Data Mahasiswa'}</button>`
                        : `<button type="button" data-action="dosen-toggle-lock-all" data-mode="lock" ${busyLock ? 'disabled' : ''} class="min-w-[230px] min-h-[42px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[4px] shadow-xs transition cursor-pointer disabled:opacity-60">${busyLock ? 'Memproses...' : 'Kunci Semua Data Mahasiswa'}</button>
                           ${lockedCount > 0 ? `<button type="button" data-action="dosen-toggle-lock-all" data-mode="unlock" ${busyLock ? 'disabled' : ''} class="min-h-[42px] px-4 border border-[#308242] text-[#308242] hover:bg-[#F1FAF3] font-semibold text-[12.5px] rounded-[4px] transition cursor-pointer">Buka Semua Kunci</button>` : ''}`
                    }
                </div>
            </div>

            <div class="space-y-3 pt-1">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 class="text-[15.5px] font-bold text-[#486284]">Hasil Perhitungan Sistem</h2>
                        <p class="text-[11px] text-[#64748B]">Pratinjau skor akhir mahasiswa per role sebelum atau sesudah pengacakan tim PAD.</p>
                    </div>
                    <button
                        type="button"
                        data-action="dosen-toggle-preview"
                        class="bg-[#E6F5EA] hover:bg-[#D5EEDC] border border-[#8DD99D] text-[#308242] font-semibold text-[11px] px-3 py-1 rounded-[4px] cursor-pointer transition"
                    >
                        ${d.previewExpanded ? 'Tutup rincian tabel' : (allLocked ? 'Lihat peringkat final' : 'Pratinjau contoh data')}
                    </button>
                </div>

                ${renderRoleResultCard(groups.PM, effectiveQuota, isExpanded('PM'))}
                ${renderRoleResultCard(groups.UIUX, effectiveQuota, isExpanded('UIUX'))}
                ${renderRoleResultCard(groups.FE, effectiveQuota, isExpanded('FE'))}
                ${renderRoleResultCard(groups.BE, effectiveQuota, isExpanded('BE'))}

                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="dosen-students"
                    class="w-full min-h-[42px] bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[4px] shadow-xs transition cursor-pointer"
                >
                    Detail Lengkap Mahasiswa
                </button>
            </div>

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-5 text-center space-y-3 shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <div class="flex flex-wrap items-center justify-center gap-2">
                    ${statusPillHtml}
                </div>

                <div class="flex flex-wrap items-center justify-center gap-3">
                    <button
                        type="button"
                        data-action="dosen-open-autogroup-confirm"
                        ${busyAutoGroup ? 'disabled' : ''}
                        class="inline-flex items-center justify-center gap-2 border border-[#72C384] bg-white hover:bg-[#F0FAF2] text-[#308242] font-bold text-[12.5px] px-5 min-h-[42px] rounded-[4px] shadow-2xs transition cursor-pointer disabled:opacity-60"
                    >
                        ${uiIcons.dice('w-4 h-4 text-[#486284]')}
                        <span>${busyAutoGroup ? 'Menjalankan...' : 'Jalankan pengacakan tim PAD otomatis'}</span>
                    </button>

                    ${internalTeams.length > 0 && !hasLockedRegularTeams ? `
                        <button type="button" data-action="dosen-reset-grouping" class="inline-flex items-center justify-center gap-1.5 border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 font-semibold text-[12px] px-4 min-h-[42px] rounded-[4px] transition cursor-pointer">
                            Reset Pembagian Tim
                        </button>
                    ` : ''}
                </div>
            </div>
        </div>
    `;
}

const USER_STATUS_BADGE_CLASSES = {
    verified: 'bg-[#E6F5EA] text-[#308242]',
    locked: 'bg-[#E6F5EA] text-[#308242]',
    form_filled: 'bg-sky-50 border border-sky-200 text-sky-700',
    not_submitted: 'bg-rose-50 border border-rose-200 text-rose-700',
};

function resolveUserManagementStatus(user, isRole2Req) {
    if (user.user_role !== 'student') {
        return { key: 'verified', label: 'Verified' };
    }

    if (user.is_locked) {
        return { key: 'locked', label: 'Locked' };
    }

    const hasRole1 = Boolean(user.student_profile?.role_1_id);
    const hasRole2 = Boolean(user.student_profile?.role_2_id);
    const isBypass = Boolean(user.is_bypass || user.student_profile?.is_bypass);
    const isFormFilled = user.student_profile
        ? (hasRole1 && (isBypass || !isRole2Req || hasRole2))
        : Boolean(user.has_profile);

    if (isFormFilled) {
        return { key: 'form_filled', label: 'Form Filled' };
    }

    return { key: 'not_submitted', label: 'Not Submitted' };
}

function renderUserTab(state) {
    const d = state.dosen;
    const isRole2Req = Boolean(d.settings?.is_role_2_required);
    const users = Array.isArray(d.users) ? d.users : [];
    const meta = d.usersMeta || { current_page: 1, last_page: 1, per_page: 6, total: 0 };
    const total = Number(meta.total || users.length);
    const perPage = Number(meta.per_page || 6);
    const currentPage = Number(meta.current_page || 1);
    const lastPage = Math.max(1, Number(meta.last_page || 1));
    const fromNum = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const toNum = total === 0 ? 0 : Math.min(total, fromNum + users.length - 1);

    const roleSelectOptions = (selected) => {
        const opts = [
            { value: 'practitioner', label: 'Praktisi' },
            { value: 'assistant', label: 'Asprak' },
            { value: 'student', label: 'Mahasiswa' },
            { value: 'lecturer', label: 'Dosen' },
            { value: 'admin', label: 'Admin' },
        ];
        return opts.map((o) => `<option value="${o.value}" ${selected === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
    };

    const userRows = users.length > 0
        ? users.map((u, idx) => {
            const nameOrNim = u.student_profile?.nim
                ? `${u.name || '-'} (${u.student_profile.nim})`
                : (u.name || u.nip || '-');

            const userStatus = resolveUserManagementStatus(u, isRole2Req);
            const badgeTone = USER_STATUS_BADGE_CLASSES[userStatus.key] || USER_STATUS_BADGE_CLASSES.not_submitted;
            const statusBadge = `<span class="${badgeTone} font-bold text-[10.5px] px-2.5 py-0.5 rounded-[4px]">${userStatus.label}</span>`;

            return `
                <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FCFA]'} border-b border-[#E2F3E7] last:border-b-0">
                    <td class="py-2.5 px-3 text-[11.5px] text-[#334155]">${escapeHtml(u.email)}</td>
                    <td class="py-2.5 px-3 text-[12px] font-medium text-[#1E293B]">${escapeHtml(nameOrNim)}</td>
                    <td class="py-2 px-3">
                        <select data-action="dosen-inline-role" data-user-id="${u.id}" class="h-[32px] px-2 border border-[#72C384] rounded-[4px] bg-white text-[11.5px] font-medium text-[#1E293B] focus:outline-none focus:border-[#308242]">
                            ${roleSelectOptions(u.user_role)}
                        </select>
                    </td>
                    <td class="py-2.5 px-3 text-center whitespace-nowrap">${statusBadge}</td>
                    <td class="py-2 px-3 text-center w-[64px]">
                        <button type="button" data-action="dosen-delete-user" data-user-id="${u.id}" data-user-email="${escapeHtml(u.email)}" title="Hapus User" class="w-8 h-8 rounded-[4px] bg-[#E8F6EC] hover:bg-rose-100 text-[#308242] hover:text-rose-700 inline-flex items-center justify-center transition cursor-pointer">
                            ${uiIcons.trash('w-4 h-4')}
                        </button>
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr>
                <td colspan="5" class="py-8 px-4 text-center text-[12.5px] text-[#64748B]">
                    Tidak ada email terdaftar yang cocok dengan filter.
                </td>
            </tr>
        `;

    const mobileUserCards = users.length > 0
        ? users.map((u) => {
            const statusText = resolveUserManagementStatus(u, isRole2Req).label;
            return `
                <div class="bg-[#EAF6EC] rounded-[10px] p-4 space-y-2.5">
                    <div>
                        <p class="font-bold text-[14px] text-[#181C1F] truncate">${escapeHtml(u.name || '-')}</p>
                        <p class="text-[12px] text-[#5F7693] truncate">${escapeHtml(u.email)}</p>
                    </div>
                    <div class="space-y-1">
                        <p class="text-[10.5px] font-bold uppercase tracking-wider text-[#5F7693]">PERAN AKSES</p>
                        <select data-action="dosen-inline-role" data-user-id="${u.id}" class="w-full min-h-[40px] px-3 border border-[#72C384] rounded-[8px] bg-white text-[13.5px] font-medium text-[#1E293B]">
                            ${roleSelectOptions(u.user_role)}
                        </select>
                    </div>
                    <p class="text-[11.5px] font-semibold text-[#5F7693]">STATUS DATA: <span class="text-[#181C1F]">${statusText}</span></p>
                    <button type="button" data-action="dosen-delete-user" data-user-id="${u.id}" data-user-email="${escapeHtml(u.email)}" class="w-full min-h-[40px] rounded-[8px] bg-white border border-[#308242] text-[#308242] font-semibold text-[13px] cursor-pointer">
                        Hapus
                    </button>
                </div>
            `;
        }).join('')
        : '<p class="text-[12.5px] text-center text-[#64748B] py-5">Tidak ada pengguna ditemukan.</p>';

    const pageNumbers = Array.from({ length: lastPage }, (_, i) => i + 1)
        .slice(Math.max(0, currentPage - 2), Math.max(3, currentPage + 1))
        .map((pg) => `<button type="button" data-action="dosen-user-page" data-page="${pg}" class="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] sm:rounded-[4px] text-[12px] font-bold flex items-center justify-center cursor-pointer ${pg === currentPage ? 'bg-[#308242] text-white' : 'border border-[#B7E1C1] text-[#475569] bg-white'}">${pg}</button>`).join('');

    return `
        <div class="w-full max-w-[780px] mx-auto space-y-6 relative z-10 pb-6">
            <div class="bg-white sm:border-[1.5px] sm:border-[#308242] rounded-[4px] sm:p-6 space-y-4 sm:shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h2 class="text-[18px] sm:text-[18px] font-bold text-[#486284] tracking-tight">
                    TAMBAH STAKEHOLDER (MANUAL INPUT)
                </h2>

                <div class="grid grid-cols-1 md:grid-cols-[1fr_220px_auto] gap-3 items-end">
                    <div class="space-y-1">
                        <label for="dosen-stakeholder-email" class="block text-[12px] font-bold text-[#486284] sm:text-[#308242]">
                            Ketik Alamat Email:
                        </label>
                        <input
                            id="dosen-stakeholder-email"
                            type="email"
                            data-input="dosen-stakeholder-email"
                            value="${escapeHtml(d.stakeholderForm.email || '')}"
                            placeholder="email.user@ugm.ac.id"
                            class="w-full min-h-[42px] sm:min-h-[40px] px-3 bg-white border border-[#308242] sm:border-[#72C384] focus:border-[#308242] rounded-[8px] sm:rounded-[4px] text-[16px] sm:text-[13px] text-[#1E293B] focus:outline-none"
                        />
                    </div>

                    <div class="space-y-1">
                        <label for="dosen-stakeholder-role" class="block text-[12px] font-bold text-[#486284] sm:text-[#308242]">
                            Pilih Peran Akses:
                        </label>
                        <select
                            id="dosen-stakeholder-role"
                            data-action="dosen-stakeholder-role"
                            class="w-full min-h-[42px] sm:min-h-[40px] px-3 border border-[#308242] sm:border-[#72C384] focus:border-[#308242] rounded-[8px] sm:rounded-[4px] bg-white text-[16px] sm:text-[13px] text-[#1E293B] focus:outline-none"
                        >
                            <option value="practitioner" ${d.stakeholderForm.role === 'practitioner' ? 'selected' : ''}>Praktisi (Dosen Industri)</option>
                            <option value="assistant" ${d.stakeholderForm.role === 'assistant' ? 'selected' : ''}>Asisten Praktikum</option>
                            <option value="student" ${d.stakeholderForm.role === 'student' ? 'selected' : ''}>Mahasiswa</option>
                            <option value="lecturer" ${d.stakeholderForm.role === 'lecturer' ? 'selected' : ''}>Dosen Pengampu</option>
                        </select>
                    </div>

                    <button
                        type="button"
                        data-action="dosen-add-stakeholder"
                        ${d.busyAction === 'add-stakeholder' ? 'disabled' : ''}
                        class="w-full md:w-auto min-h-[42px] sm:min-h-[40px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] sm:text-[12.5px] rounded-[8px] sm:rounded-[4px] transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                        ${d.busyAction === 'add-stakeholder' ? 'Menambah...' : '+ Tambah Email'}
                    </button>
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 pt-1">
                    <span class="text-[12px] text-[#64748B] text-center sm:text-left">atau</span>
                    <label class="w-full sm:w-auto inline-flex items-center justify-center min-h-[42px] sm:min-h-[40px] px-4 bg-white sm:bg-[#308242] border border-[#308242] sm:border-0 hover:bg-[#EAF6EC] sm:hover:bg-[#256834] text-[#308242] sm:text-white font-semibold text-[13px] sm:text-[12.5px] rounded-[8px] sm:rounded-[4px] transition cursor-pointer">
                        <span>${d.importingCsv ? 'Mengimpor CSV/Excel...' : 'Import File CSV Peserta KRS'}</span>
                        <input type="file" accept=".csv,.xlsx,.xls,.txt" data-action="dosen-import-csv" class="hidden" />
                    </label>
                </div>
            </div>

            <div class="space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="text-[18px] font-bold text-[#486284] tracking-tight">EMAIL TERDAFTAR SYSTEM</h2>
                    <button
                        type="button"
                        data-action="dosen-open-archival"
                        class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border border-[#308242] bg-white hover:bg-[#EAF6EC] text-[#308242] text-[12px] font-semibold cursor-pointer transition"
                    >
                        <span>Arsipkan Mahasiswa</span>
                    </button>
                </div>

                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 flex-1 sm:max-w-[360px]">
                        <span class="text-[12px] font-bold text-[#486284] sm:text-[#308242] shrink-0">Search:</span>
                        <input
                            type="search"
                            data-input="dosen-user-search"
                            value="${escapeHtml(d.userSearch || '')}"
                            placeholder="Cari Email / Nama..."
                            class="w-full min-h-[40px] sm:min-h-[36px] px-3 bg-white border border-[#308242] sm:border-[#72C384] rounded-[8px] sm:rounded-[4px] text-[16px] sm:text-[12.5px] text-[#1E293B] focus:outline-none"
                        />
                    </div>
                    <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
                        <span class="text-[12px] font-bold text-[#486284] sm:text-[#308242]">Filter:</span>
                        <select data-action="dosen-user-role-filter" class="min-h-[40px] sm:min-h-[36px] px-3 bg-white border border-[#308242] sm:border-[#72C384] rounded-[8px] sm:rounded-[4px] text-[16px] sm:text-[12.5px] text-[#1E293B]">
                            <option value="" ${!d.userRoleFilter ? 'selected' : ''}>Semua Peran</option>
                            <option value="practitioner" ${d.userRoleFilter === 'practitioner' ? 'selected' : ''}>Praktisi</option>
                            <option value="assistant" ${d.userRoleFilter === 'assistant' ? 'selected' : ''}>Asprak</option>
                            <option value="student" ${d.userRoleFilter === 'student' ? 'selected' : ''}>Mahasiswa</option>
                            <option value="lecturer" ${d.userRoleFilter === 'lecturer' ? 'selected' : ''}>Dosen</option>
                            <option value="admin" ${d.userRoleFilter === 'admin' ? 'selected' : ''}>Master Admin</option>
                        </select>
                    </div>
                </div>

                <div class="hidden md:block bg-white border border-[#8DD99D] rounded-[4px] overflow-x-auto shadow-[0_2px_10px_rgba(48,130,66,0.04)]">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-[#AEE2BA] text-[#143D20] text-[11px] font-bold">
                            <tr>
                                <th class="py-2.5 px-3">EMAIL</th>
                                <th class="py-2.5 px-3">NAMA / NIM</th>
                                <th class="py-2.5 px-3">PERAN AKSES</th>
                                <th class="py-2.5 px-3 text-center">STATUS DATA</th>
                                <th class="py-2.5 px-3 text-center w-[64px]">AKSI</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${userRows}
                        </tbody>
                    </table>
                </div>

                <div class="md:hidden space-y-3">
                    ${mobileUserCards}
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
                    <span>Showing ${fromNum}-${toNum} of ${total}</span>
                    <div class="flex items-center gap-1">
                        <button type="button" data-action="dosen-user-page" data-page="${Math.max(1, currentPage - 1)}" ${currentPage <= 1 ? 'disabled' : ''} class="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] sm:rounded-[4px] border border-[#B7E1C1] flex items-center justify-center cursor-pointer disabled:opacity-40 bg-white">
                            ${uiIcons.chevronLeft('w-3.5 h-3.5')}
                        </button>
                        ${pageNumbers}
                        <button type="button" data-action="dosen-user-page" data-page="${Math.min(lastPage, currentPage + 1)}" ${currentPage >= lastPage ? 'disabled' : ''} class="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] sm:rounded-[4px] border border-[#B7E1C1] flex items-center justify-center cursor-pointer disabled:opacity-40 bg-white">
                            ${uiIcons.chevronRight('w-3.5 h-3.5')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

function renderBypassTab(state) {
    const d = state.dosen;
    const bf = d.bypassForm;
    const allStudents = Array.isArray(d.allStudents) ? d.allStudents : [];
    const exclusiveTeams = (d.teams || []).filter((t) => t.team_type === 'external');

    if (d.mobileSubpage === 'confirm-bypass') {
        return `${renderMobileConfirmSubpage('confirm-bypass', state)}<div class="hidden sm:block">${renderBypassInner(d, bf, allStudents, exclusiveTeams)}</div>`;
    }

    if (d.mobileSubpage === 'confirm-delete-team' && d.deleteTeamTarget) {
        const dt = d.deleteTeamTarget;
        const busy = d.busyAction === 'delete-team';
        return `
            <div class="sm:hidden w-full max-w-[440px] mx-auto pt-4 relative z-10 pb-6">
                <div class="bg-white border border-[#8DD99D] rounded-[12px] p-5 space-y-4 shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
                    <h1 class="text-[22px] font-bold text-[#486284]">Konfirmasi Hapus Tim</h1>
                    <p class="text-[13.5px] text-[#5F7693]">Apakah Anda yakin ingin menghapus tim <strong>${escapeHtml(dt.name)}</strong>?</p>
                    <div class="space-y-2.5 pt-1">
                        <button type="button" data-action="mobile-back" class="w-full min-h-[44px] border border-[#308242] text-[#308242] font-semibold text-[14px] rounded-[8px] cursor-pointer">Tidak</button>
                        <button type="button" data-action="dosen-confirm-delete-team" data-team-id="${dt.id}" ${busy ? 'disabled' : ''} class="w-full min-h-[44px] bg-[#308242] text-white font-semibold text-[14px] rounded-[8px] cursor-pointer disabled:opacity-60">
                            ${busy ? 'Menghapus...' : 'Iya'}
                        </button>
                    </div>
                </div>
            </div>
            <div class="hidden sm:block">${renderBypassInner(d, bf, allStudents, exclusiveTeams)}</div>
        `;
    }

    return renderBypassInner(d, bf, allStudents, exclusiveTeams);
}

function renderBypassInner(d, bf, allStudents, exclusiveTeams) {
    const addedIds = new Set(bf.members.map((m) => Number(m.user_id || m.id)));
    const q = String(bf.memberQuery || '').trim().toLowerCase();
    const suggestions = q.length >= 2
        ? allStudents
            .filter((u) => !addedIds.has(Number(u.id)))
            .filter((u) =>
                String(u.name || '').toLowerCase().includes(q) ||
                String(u.email || '').toLowerCase().includes(q) ||
                String(u.student_profile?.nim || '').toLowerCase().includes(q)
            )
            .slice(0, 5)
        : [];

    const memberBars = bf.members.length > 0
        ? bf.members.map((m, idx) => `
            <div class="bg-[#C5E9CD] sm:bg-[#C5E9CD] border border-[#72C384] rounded-[6px] sm:rounded-[4px] px-3.5 py-2 flex items-center justify-between gap-2 text-[12.5px] font-medium text-[#14532D]">
                <span class="truncate">${escapeHtml(m.nim || m.email || '-')} | ${escapeHtml(m.name || m.email)}${m.roleLabel ? ` (${escapeHtml(m.roleLabel)})` : ''}</span>
                <button type="button" data-action="dosen-bypass-remove-member" data-index="${idx}" aria-label="Hapus Anggota" class="w-8 h-8 rounded-[4px] bg-white sm:bg-transparent hover:bg-[#308242]/15 text-[#14532D] font-bold flex items-center justify-center cursor-pointer shrink-0">
                    X
                </button>
            </div>
        `).join('')
        : '<p class="text-[12px] text-[#94A3B8] italic py-1">Belum ada anggota ditambahkan. Ketik NIM, Nama, atau Email mahasiswa di atas lalu tekan + Tambah Anggota.</p>';

    const exclusiveRows = exclusiveTeams.length > 0
        ? exclusiveTeams.map((t) => {
            const teamTitle = t.project?.project_name || `Tim Khusus #${t.id}`;
            const lomba = t.project?.project_associate || 'GEMASTIK / LIDM';
            const memberCount = t.members_count || t.members?.length || 0;
            const memberNames = (t.members || []).map((m) => m.name || m.email).filter(Boolean).join(', ') || '-';
            return `
                <tr class="bg-white border-b border-[#B7E1C1] last:border-b-0">
                    <td class="py-3 px-4 text-[12.5px] font-medium text-[#1E293B] border-r border-[#B7E1C1]">
                        ${escapeHtml(teamTitle)}
                    </td>
                    <td class="py-3 px-4 text-[12px] text-[#334155] border-r border-[#B7E1C1]">
                        ${escapeHtml(lomba)}
                    </td>
                    <td class="py-3 px-4 text-[12px] text-[#486284]">
                        <span class="font-semibold text-[#1E293B] mr-2">${memberCount} Mahasiswa</span>
                        <span>${escapeHtml(memberNames)}</span>
                    </td>
                    <td class="py-2.5 px-3 text-center w-[64px]">
                        <button
                            type="button"
                            data-action="dosen-open-delete-team"
                            data-team-id="${t.id}"
                            data-team-name="${escapeHtml(teamTitle)}"
                            title="Hapus Tim"
                            class="w-8 h-8 rounded-[4px] bg-[#E8F6EC] hover:bg-rose-100 text-[#308242] hover:text-rose-700 inline-flex items-center justify-center transition cursor-pointer"
                        >
                            ${uiIcons.trash('w-4 h-4')}
                        </button>
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr class="bg-white">
                <td class="py-4 px-4 text-[12.5px] text-[#64748B] border-r border-[#B7E1C1]">-</td>
                <td class="py-4 px-4 text-[12.5px] text-[#64748B] border-r border-[#B7E1C1]">-</td>
                <td class="py-4 px-4 text-[12.5px] text-[#64748B]">-</td>
                <td class="py-4 px-3"></td>
            </tr>
        `;

    const mobileExclusiveCards = exclusiveTeams.length > 0
        ? exclusiveTeams.map((t) => {
            const teamTitle = t.project?.project_name || `Tim Khusus #${t.id}`;
            const lomba = t.project?.project_associate || 'GEMASTIK / LIDM';
            const memberCount = t.members_count || t.members?.length || 0;
            const memberNames = (t.members || []).map((m) => m.name || m.email).filter(Boolean).join(', ') || '-';
            return `
                <div class="bg-[#EAF6EC] rounded-[10px] p-4 space-y-2.5">
                    <p class="text-[15px] font-bold text-[#181C1F] leading-snug">${escapeHtml(teamTitle)}</p>
                    <p class="text-[12px] font-bold text-[#308242]">${escapeHtml(lomba)}</p>
                    <p class="text-[12.5px] font-semibold text-[#486284]">${memberCount} Mahasiswa</p>
                    <p class="text-[12px] text-[#5F7693] leading-relaxed">${escapeHtml(memberNames)}</p>
                    <button
                        type="button"
                        data-action="dosen-open-delete-team"
                        data-team-id="${t.id}"
                        data-team-name="${escapeHtml(teamTitle)}"
                        class="w-full min-h-[40px] bg-white border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] cursor-pointer"
                    >
                        Hapus Tim
                    </button>
                </div>
            `;
        }).join('')
        : `
            <div class="bg-[#EAF6EC] rounded-[10px] p-4 space-y-1.5 text-[12.5px] text-[#486284]">
                <p>NAMA TIM : -</p>
                <p>LOMBA : -</p>
                <p>ANGGOTA : -</p>
                <p>AKSI : -</p>
            </div>
        `;

    return `
        <div class="w-full max-w-[780px] mx-auto space-y-6 relative z-10 pb-6">
            <div class="bg-white sm:border-[1.5px] sm:border-[#308242] rounded-[4px] sm:p-6 space-y-4 sm:shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[18px] font-bold text-[#486284] tracking-tight">
                    DAFTARKAN TIM GEMASTIK/LIDM (BYPASS MATCHING ENGINE)
                </h1>

                <div class="grid grid-cols-1 md:grid-cols-[1fr_240px] gap-3">
                    <div class="space-y-1">
                        <label for="dosen-bypass-name" class="block text-[12px] font-bold text-[#486284] sm:text-[#308242]">Nama Tim</label>
                        <input
                            id="dosen-bypass-name"
                            type="text"
                            data-input="dosen-bypass-name"
                            value="${escapeHtml(bf.team_name || '')}"
                            placeholder="Tim Software Gemastik A"
                            class="w-full min-h-[42px] sm:min-h-[40px] px-3 bg-white border border-[#308242] sm:border-[#72C384] rounded-[8px] sm:rounded-[4px] text-[16px] sm:text-[13px] text-[#1E293B] focus:outline-none"
                        />
                    </div>

                    <div class="space-y-1">
                        <label for="dosen-bypass-cat" class="block text-[12px] font-bold text-[#486284] sm:text-[#308242]">Kategori Lomba</label>
                        <select
                            id="dosen-bypass-cat"
                            data-action="dosen-bypass-category"
                            class="w-full min-h-[42px] sm:min-h-[40px] px-3 border border-[#308242] sm:border-[#72C384] rounded-[8px] sm:rounded-[4px] bg-white text-[16px] sm:text-[13px] text-[#1E293B]"
                        >
                            <option value="GEMASTIK - Software Development" ${bf.category === 'GEMASTIK - Software Development' ? 'selected' : ''}>GEMASTIK - Software Development</option>
                            <option value="LIDM - Inovasi Teknologi Digital Pendidikan" ${bf.category === 'LIDM - Inovasi Teknologi Digital Pendidikan' ? 'selected' : ''}>LIDM - Inovasi Teknologi Digital Pendidikan</option>
                        </select>
                    </div>
                </div>

                <div class="space-y-2">
                    <label for="dosen-bypass-member-query" class="block text-[12px] font-bold text-[#486284] sm:text-[#308242]">Anggota Terikat</label>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <div class="relative flex-1">
                            <input
                                id="dosen-bypass-member-query"
                                type="text"
                                data-input="dosen-bypass-query"
                                value="${escapeHtml(bf.memberQuery || '')}"
                                placeholder="Typing NIM / Nama Mahasiswa..."
                                class="w-full min-h-[42px] sm:min-h-[40px] px-3 bg-white border border-[#308242] sm:border-[#72C384] rounded-[8px] sm:rounded-[4px] text-[16px] sm:text-[13px] text-[#1E293B] focus:outline-none"
                            />
                            ${suggestions.length > 0 ? `
                                <div class="absolute left-0 right-0 top-[calc(100%+4px)] z-30 bg-white border border-[#72C384] rounded-[4px] shadow-md overflow-hidden">
                                    ${suggestions.map((u) => `
                                        <button type="button" data-action="dosen-bypass-pick-suggestion" data-user-id="${u.id}" class="w-full px-3 py-2 text-left text-[12px] hover:bg-[#EAF7ED] border-b border-[#E2F3E7] last:border-b-0 flex items-center justify-between gap-2 cursor-pointer">
                                            <span class="font-medium text-[#1E293B] truncate">${escapeHtml(u.name || u.email)}</span>
                                            <span class="text-[11px] text-[#308242] tabular-nums shrink-0">${escapeHtml(u.student_profile?.nim || u.email)}</span>
                                        </button>
                                    `).join('')}
                                </div>
                            ` : ''}
                        </div>
                        <button
                            type="button"
                            data-action="dosen-bypass-add-member"
                            class="min-h-[42px] sm:min-h-[40px] px-4 bg-white sm:bg-[#308242] border border-[#308242] sm:border-0 hover:bg-[#EAF6EC] sm:hover:bg-[#256834] text-[#308242] sm:text-white font-semibold text-[13px] sm:text-[12.5px] rounded-[8px] sm:rounded-[4px] cursor-pointer shrink-0"
                        >
                            + Tambah Anggota
                        </button>
                    </div>

                    <div class="space-y-1.5 pt-1">
                        ${memberBars}
                    </div>
                </div>

                <div class="pt-1 flex justify-center">
                    <button
                        type="button"
                        data-action="dosen-open-bypass-confirm"
                        class="w-full sm:w-auto min-w-[260px] min-h-[44px] sm:min-h-[42px] px-6 bg-[#308242] hover:bg-[#256834] text-white font-bold text-[13px] sm:text-[12.5px] rounded-[8px] sm:rounded-[4px] shadow-xs transition cursor-pointer"
                    >
                        KUNCI & SIMPAN TIM KHUSUS
                    </button>
                </div>
            </div>

            <div class="space-y-3">
                <h2 class="text-[17px] font-bold text-[#486284] tracking-tight">DAFTAR TIM GEMASTIK/LIDM</h2>
                <div class="hidden sm:block bg-white border border-[#8DD99D] rounded-[4px] overflow-x-auto shadow-[0_2px_10px_rgba(48,130,66,0.04)]">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-[#AEE2BA] text-[#143D20] text-[11.5px] font-bold">
                            <tr>
                                <th class="py-2.5 px-4 border-r border-[#8DD99D]">NAMA TIM</th>
                                <th class="py-2.5 px-4 border-r border-[#8DD99D]">LOMBA</th>
                                <th class="py-2.5 px-4">ANGGOTA</th>
                                <th class="py-2.5 px-3 text-center w-[64px]">AKSI</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${exclusiveRows}
                        </tbody>
                    </table>
                </div>

                <div class="sm:hidden space-y-3">
                    ${mobileExclusiveCards}
                </div>
            </div>
        </div>
    `;
}

function renderSkillsManagementTab(state) {
    const d = state.dosen;
    const sp = d.skillsPage;
    const roles = Array.isArray(d.roles) ? d.roles : [];
    const activeRole = roles.find((r) => Number(r.id) === Number(sp.roleId)) || roles[0] || null;
    const allRoleSkills = Array.isArray(activeRole?.skills) ? activeRole.skills : [];

    // Map each skill id to its inferred category label from skills.js
    const categoryBySkillId = new Map();
    if (activeRole) {
        const grouped = groupRoleSkills(activeRole);
        for (const grp of grouped) {
            for (const sk of grp.skills || []) {
                categoryBySkillId.set(Number(sk.id), grp.title);
            }
        }
    }

    const q = String(sp.search || '').trim().toLowerCase();
    const filteredSkills = q
        ? allRoleSkills.filter((sk) => String(sk.name || '').toLowerCase().includes(q))
        : allRoleSkills;

    const roleTabsHtml = roles.map((r) => {
        const isActive = Number(activeRole?.id) === Number(r.id);
        const count = Array.isArray(r.skills) ? r.skills.length : 0;
        const code = roleCompactCode(r.code, r.name);
        return `
            <button
                type="button"
                data-action="skills-pick-role"
                data-role-id="${r.id}"
                class="p-3 rounded-[6px] border text-left transition cursor-pointer ${isActive ? 'bg-[#308242] border-[#308242] text-white shadow-xs' : 'bg-white border-[#8DD99D] hover:bg-[#F3FBF5] text-[#1E293B]'}"
            >
                <div class="flex items-center justify-between gap-2">
                    <span class="text-[11px] font-bold px-2 py-0.5 rounded ${isActive ? 'bg-white/20 text-white' : 'bg-[#C5E9CD] text-[#14532D]'}">${escapeHtml(code)}</span>
                    <span class="text-[11.5px] font-semibold ${isActive ? 'text-white/90' : 'text-[#308242]'} tabular-nums">${count} Skill</span>
                </div>
                <p class="text-[13px] font-bold mt-2 truncate">${escapeHtml(r.name)}</p>
            </button>
        `;
    }).join('');

    const roleOptionsHtml = roles.map((r) => `
        <option value="${r.id}" ${Number(sp.editingRoleId) === Number(r.id) ? 'selected' : ''}>
            ${escapeHtml(r.name)} (${escapeHtml(roleCompactCode(r.code, r.name))})
        </option>
    `).join('');

    const desktopRows = filteredSkills.length > 0
        ? filteredSkills.map((sk, idx) => {
            const isEditing = Number(sp.editingSkillId) === Number(sk.id);
            const categoryTitle = categoryBySkillId.get(Number(sk.id)) || 'Keahlian Peran';

            if (isEditing) {
                return `
                    <tr class="bg-[#F0FAF2] border-b border-[#B7E1C1]">
                        <td class="py-2.5 px-3 text-[12px] text-[#64748B] tabular-nums w-[46px]">${idx + 1}</td>
                        <td class="py-2.5 px-3" colspan="2">
                            <div class="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-2">
                                <input
                                    type="text"
                                    data-input="skills-edit-name"
                                    value="${escapeHtml(sp.editingSkillName || '')}"
                                    placeholder="Nama skillset..."
                                    class="min-h-[36px] px-2.5 bg-white border border-[#308242] rounded-[4px] text-[12.5px] text-[#1E293B] focus:outline-none"
                                />
                                <select
                                    data-action="skills-edit-role"
                                    class="min-h-[36px] px-2.5 bg-white border border-[#308242] rounded-[4px] text-[12.5px] text-[#1E293B]"
                                >
                                    ${roleOptionsHtml}
                                </select>
                            </div>
                        </td>
                        <td class="py-2.5 px-3 text-center whitespace-nowrap w-[160px]">
                            <div class="inline-flex items-center gap-1.5">
                                <button
                                    type="button"
                                    data-action="skills-save-edit"
                                    ${sp.saving ? 'disabled' : ''}
                                    class="px-2.5 py-1 rounded-[4px] bg-[#308242] hover:bg-[#256834] text-white text-[11.5px] font-semibold cursor-pointer disabled:opacity-55"
                                >
                                    ${sp.saving ? '...' : 'Simpan'}
                                </button>
                                <button
                                    type="button"
                                    data-action="skills-cancel-edit"
                                    class="px-2.5 py-1 rounded-[4px] border border-[#CBD5E1] bg-white text-[#486284] text-[11.5px] font-semibold cursor-pointer"
                                >
                                    Batal
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }

            return `
                <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FCFA]'} border-b border-[#E2F3E7] last:border-b-0">
                    <td class="py-2.5 px-3 text-[12px] text-[#64748B] tabular-nums w-[46px]">${idx + 1}</td>
                    <td class="py-2.5 px-3 text-[12.5px] font-semibold text-[#1E293B]">${escapeHtml(sk.name)}</td>
                    <td class="py-2.5 px-3 text-[11.5px] text-[#5F7693]">${escapeHtml(categoryTitle)}</td>
                    <td class="py-2 px-3 text-center whitespace-nowrap w-[160px]">
                        <div class="inline-flex items-center gap-1.5">
                            <button
                                type="button"
                                data-action="skills-start-edit"
                                data-skill-id="${sk.id}"
                                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-[#308242] bg-white hover:bg-[#EAF6EC] text-[#308242] text-[11.5px] font-semibold cursor-pointer"
                            >
                                ${uiIcons.pencil('w-3 h-3 text-[#308242]')}
                                <span>Edit</span>
                            </button>
                            <button
                                type="button"
                                data-action="skills-open-delete"
                                data-skill-id="${sk.id}"
                                data-skill-name="${escapeHtml(sk.name)}"
                                class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-[11.5px] font-semibold cursor-pointer"
                            >
                                ${uiIcons.trash('w-3 h-3 text-rose-600')}
                                <span>Hapus</span>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('')
        : `
            <tr>
                <td colspan="4" class="py-8 px-4 text-center text-[13px] text-[#64748B]">
                    ${q ? 'Tidak ada skillset yang cocok dengan pencarian.' : 'Belum ada skillset pada role ini.'}
                </td>
            </tr>
        `;

    const mobileCards = filteredSkills.length > 0
        ? filteredSkills.map((sk) => {
            const isEditing = Number(sp.editingSkillId) === Number(sk.id);
            const categoryTitle = categoryBySkillId.get(Number(sk.id)) || 'Keahlian Peran';

            if (isEditing) {
                return `
                    <div class="bg-[#F0FAF2] border border-[#308242] rounded-[10px] p-4 space-y-2.5">
                        <input
                            type="text"
                            data-input="skills-edit-name"
                            value="${escapeHtml(sp.editingSkillName || '')}"
                            class="w-full min-h-[42px] px-3 bg-white border border-[#308242] rounded-[8px] text-[15px] text-[#1E293B]"
                        />
                        <select
                            data-action="skills-edit-role"
                            class="w-full min-h-[42px] px-3 bg-white border border-[#308242] rounded-[8px] text-[14px] text-[#1E293B]"
                        >
                            ${roleOptionsHtml}
                        </select>
                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" data-action="skills-cancel-edit" class="min-h-[40px] border border-[#8DD99D] bg-white text-[#486284] font-semibold text-[13px] rounded-[8px] cursor-pointer">Batal</button>
                            <button type="button" data-action="skills-save-edit" ${sp.saving ? 'disabled' : ''} class="min-h-[40px] bg-[#308242] text-white font-semibold text-[13px] rounded-[8px] cursor-pointer disabled:opacity-55">${sp.saving ? 'Menyimpan...' : 'Simpan'}</button>
                        </div>
                    </div>
                `;
            }

            return `
                <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-3.5 space-y-2">
                    <div>
                        <p class="text-[14px] font-bold text-[#181C1F]">${escapeHtml(sk.name)}</p>
                        <p class="text-[11.5px] text-[#5F7693] mt-0.5">${escapeHtml(categoryTitle)}</p>
                    </div>
                    <div class="grid grid-cols-2 gap-2">
                        <button type="button" data-action="skills-start-edit" data-skill-id="${sk.id}" class="min-h-[38px] bg-white border border-[#308242] text-[#308242] font-semibold text-[12.5px] rounded-[8px] cursor-pointer">
                            Edit
                        </button>
                        <button type="button" data-action="skills-open-delete" data-skill-id="${sk.id}" data-skill-name="${escapeHtml(sk.name)}" class="min-h-[38px] bg-white border border-rose-300 text-rose-700 font-semibold text-[12.5px] rounded-[8px] cursor-pointer">
                            Hapus
                        </button>
                    </div>
                </div>
            `;
        }).join('')
        : `<p class="text-[13px] text-center text-[#64748B] py-6">${q ? 'Tidak ada skillset yang cocok dengan pencarian.' : 'Belum ada skillset pada role ini.'}</p>`;

    return `
        <div class="w-full max-w-[820px] mx-auto space-y-5 relative z-10 pb-6">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)] relative">
                <button
                    type="button"
                    data-action="dosen-back-control"
                    class="hidden sm:inline-flex absolute left-4 top-1/2 -translate-y-1/2 items-center gap-1.5 text-[12px] font-semibold text-[#308242] hover:underline cursor-pointer"
                >
                    ${uiIcons.arrowLeft('w-3.5 h-3.5')}
                    <span>Monitoring</span>
                </button>
                <h1 class="text-[24px] sm:text-[28px] font-semibold text-[#486284] tracking-tight">
                    Kelola Skillset Peran
                </h1>
            </div>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
                ${roleTabsHtml}
            </div>

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-4 sm:p-5 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 class="text-[16px] font-bold text-[#181C1F]">
                            ${escapeHtml(activeRole?.name || 'Pilih Peran')}
                        </h2>
                        <p class="text-[11.5px] text-[#5F7693]">
                            Tambah, ubah, pindahkan role, atau hapus item skillset yang tampil di Form Profiling Mahasiswa.
                        </p>
                    </div>
                    <span class="bg-[#C5E9CD] text-[#14532D] font-bold text-[11.5px] px-2.5 py-1 rounded-[4px]">
                        ${allRoleSkills.length} Skillset
                    </span>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
                    <input
                        type="text"
                        data-input="skills-page-new-name"
                        value="${escapeHtml(sp.newSkillName || '')}"
                        placeholder="Ketik nama skillset baru untuk ${escapeHtml(activeRole?.name || 'role ini')}..."
                        class="w-full min-h-[40px] px-3 bg-white border border-[#72C384] focus:border-[#308242] rounded-[4px] text-[14px] sm:text-[13px] text-[#1E293B] focus:outline-none"
                    />
                    <button
                        type="button"
                        data-action="skills-add-submit"
                        ${sp.saving ? 'disabled' : ''}
                        class="min-h-[40px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[4px] cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                        ${sp.saving ? 'Menyimpan...' : '+ Tambah Skill'}
                    </button>
                </div>

                <div class="relative">
                    <span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                        ${uiIcons.search('w-4 h-4 text-[#64748B]')}
                    </span>
                    <input
                        type="search"
                        data-input="skills-page-search"
                        value="${escapeHtml(sp.search || '')}"
                        placeholder="Cari skillset pada role ${escapeHtml(activeRole?.name || '')}..."
                        class="w-full min-h-[38px] pl-9 pr-3 border border-[#8DD99D] focus:border-[#308242] rounded-[4px] text-[13px] text-[#1E293B] focus:outline-none"
                    />
                </div>

                <div class="hidden sm:block border border-[#B7E1C1] rounded-[4px] overflow-x-auto">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-[#AEE2BA] text-[#143D20] text-[11.5px] font-bold">
                            <tr>
                                <th class="py-2.5 px-3 w-[46px]">No</th>
                                <th class="py-2.5 px-3">Nama Skillset</th>
                                <th class="py-2.5 px-3">Kategori</th>
                                <th class="py-2.5 px-3 text-center w-[160px]">Aksi</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${desktopRows}
                        </tbody>
                    </table>
                </div>

                <div class="sm:hidden space-y-2.5">
                    ${mobileCards}
                </div>
            </div>
        </div>
    `;
}

const AUDIT_MODULE_LABELS = {
    user: 'Manajemen User',
    setting: 'Konfigurasi Sistem',
    skill: 'Master Skillset',
    evaluation: 'Evaluasi Peran',
    team: 'Manajemen Tim',
    project: 'Proyek Tim',
    complaint: 'Pengaduan',
    archival: 'Arsip Mahasiswa',
};

function renderAuditLogsTab(state) {
    const al = state.dosen.auditLogs;
    const items = Array.isArray(al.items) ? al.items : [];
    const meta = al.meta || { current_page: 1, last_page: 1, per_page: 15, total: 0, visible_roles: [] };
    const visibleRoles = Array.isArray(meta.visible_roles) ? meta.visible_roles : [];
    const currentPage = Number(meta.current_page || 1);
    const lastPage = Math.max(1, Number(meta.last_page || 1));
    const total = Number(meta.total || items.length);
    const perPage = Number(meta.per_page || 15);
    const fromNum = total === 0 ? 0 : (currentPage - 1) * perPage + 1;
    const toNum = total === 0 ? 0 : Math.min(total, fromNum + items.length - 1);
    const isAdminViewer = String(state.user?.user_role || '').toLowerCase() === 'admin';

    const visibleRoleNames = visibleRoles.length > 0
        ? visibleRoles.map((r) => r.label).join(', ')
        : 'Tidak ada tingkatan role di bawah Anda';

    const roleFilterOptions = visibleRoles.map((r) => `
        <option value="${escapeHtml(r.value)}" ${al.actorRole === r.value ? 'selected' : ''}>
            ${escapeHtml(r.label)}
        </option>
    `).join('');

    const moduleFilterOptions = Object.entries(AUDIT_MODULE_LABELS).map(([val, label]) => `
        <option value="${escapeHtml(val)}" ${al.module === val ? 'selected' : ''}>
            ${escapeHtml(label)}
        </option>
    `).join('');

    const desktopRows = items.length > 0
        ? items.map((item, idx) => `
            <tr class="${idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FCFA]'} border-b border-[#E2F3E7] last:border-b-0 hover:bg-[#EEF9F1] transition">
                <td class="py-2.5 px-3 text-[11.5px] text-[#5F7693] whitespace-nowrap">${escapeHtml(formatDateIndo(item.created_at) || '-')}</td>
                <td class="py-2.5 px-3 text-[12px]">
                    <p class="font-semibold text-[#1E293B]">${escapeHtml(item.actor_name || item.actor_email || '-')}</p>
                    <span class="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded bg-[#E6F5EA] text-[#308242]">
                        ${escapeHtml(item.actor_role_label || item.actor_role || '-')}
                    </span>
                </td>
                <td class="py-2.5 px-3 text-[11.5px]">
                    <span class="inline-block font-semibold px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569]">
                        ${escapeHtml(AUDIT_MODULE_LABELS[item.module] || item.module || '-')}
                    </span>
                    <p class="text-[10.5px] font-mono text-[#64748B] mt-0.5">${escapeHtml(item.action || '-')}</p>
                </td>
                <td class="py-2.5 px-3 text-[12px] text-[#334155]">${escapeHtml(item.description || '-')}</td>
                <td class="py-2 px-3 text-center whitespace-nowrap w-[86px]">
                    <button
                        type="button"
                        data-action="audit-open-detail"
                        data-log-id="${item.id}"
                        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border border-[#308242] bg-white hover:bg-[#EAF7ED] text-[#308242] text-[11.5px] font-semibold cursor-pointer"
                    >
                        ${uiIcons.fileText('w-3.5 h-3.5 text-[#308242]')}
                        <span>Detail</span>
                    </button>
                </td>
            </tr>
        `).join('')
        : `
            <tr>
                <td colspan="5" class="py-8 px-4 text-center text-[13px] text-[#64748B]">
                    Belum ada catatan audit log yang memenuhi filter saat ini.
                </td>
            </tr>
        `;

    const mobileCards = items.length > 0
        ? items.map((item) => `
            <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-4 space-y-2">
                <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                        <p class="text-[13.5px] font-bold text-[#181C1F] truncate">${escapeHtml(item.actor_name || item.actor_email || '-')}</p>
                        <p class="text-[11px] text-[#5F7693]">${escapeHtml(formatDateIndo(item.created_at) || '-')}</p>
                    </div>
                    <span class="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#308242] text-white shrink-0">
                        ${escapeHtml(item.actor_role_label || item.actor_role || '-')}
                    </span>
                </div>
                <p class="text-[11px] font-mono text-[#486284]">${escapeHtml(AUDIT_MODULE_LABELS[item.module] || item.module)} • ${escapeHtml(item.action)}</p>
                <p class="text-[12.5px] text-[#1E293B]">${escapeHtml(item.description || '-')}</p>
                <button type="button" data-action="audit-open-detail" data-log-id="${item.id}" class="w-full min-h-[38px] bg-white border border-[#308242] text-[#308242] font-semibold text-[12.5px] rounded-[8px] cursor-pointer">
                    Lihat Detail Perubahan
                </button>
            </div>
        `).join('')
        : '<p class="text-[13px] text-center text-[#64748B] py-6">Belum ada audit log.</p>';

    const pageNumbers = Array.from({ length: lastPage }, (_, i) => i + 1)
        .slice(Math.max(0, currentPage - 2), Math.max(3, currentPage + 1))
        .map((pg) => `<button type="button" data-action="audit-page" data-page="${pg}" class="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] sm:rounded-[4px] text-[12px] font-bold flex items-center justify-center cursor-pointer ${pg === currentPage ? 'bg-[#308242] text-white' : 'border border-[#B7E1C1] text-[#475569] bg-white'}">${pg}</button>`).join('');

    return `
        <div class="w-full max-w-[880px] mx-auto space-y-5 relative z-10 pb-6">
            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] py-4 px-5 text-center shadow-[0_2px_10px_rgba(48,130,66,0.05)] relative">
                <button
                    type="button"
                    data-action="nav-tab"
                    data-tab="${isAdminViewer ? 'master-admin' : 'dosen-control'}"
                    class="hidden sm:inline-flex absolute left-4 top-1/2 -translate-y-1/2 items-center gap-1.5 text-[12px] font-semibold text-[#308242] hover:underline cursor-pointer"
                >
                    ${uiIcons.arrowLeft('w-3.5 h-3.5')}
                    <span>${isAdminViewer ? 'Master Admin' : 'Monitoring'}</span>
                </button>
                <h1 class="text-[24px] sm:text-[28px] font-semibold text-[#486284] tracking-tight">
                    Audit Log Aktivitas
                </h1>
            </div>

            ${al.error ? `
                <div class="bg-red-50 border border-red-200 text-red-700 rounded-[6px] px-4 py-3 text-[13px]">
                    ${escapeHtml(al.error)}
                </div>
            ` : ''}

            <div class="bg-white border-[1.5px] border-[#308242] rounded-[4px] p-4 sm:p-5 shadow-[0_3px_14px_rgba(48,130,66,0.06)] space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-[1fr_170px_170px_auto] gap-2.5">
                    <input
                        type="search"
                        data-input="audit-search"
                        value="${escapeHtml(al.search || '')}"
                        placeholder="Cari aktor, deskripsi, atau aksi..."
                        class="w-full min-h-[38px] px-3 border border-[#72C384] rounded-[4px] text-[13px] text-[#1E293B] focus:outline-none focus:border-[#308242]"
                    />
                    <select data-action="audit-filter-role" class="min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[12.5px] text-[#1E293B]">
                        <option value="">Semua Role</option>
                        ${roleFilterOptions}
                    </select>
                    <select data-action="audit-filter-module" class="min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[12.5px] text-[#1E293B]">
                        <option value="">Semua Modul</option>
                        ${moduleFilterOptions}
                    </select>
                    <button
                        type="button"
                        data-action="audit-refresh"
                        class="min-h-[38px] px-4 bg-[#EAF6EC] hover:bg-[#D5EEDC] border border-[#72C384] text-[#308242] font-semibold text-[12.5px] rounded-[4px] cursor-pointer"
                    >
                        Muat Ulang
                    </button>
                </div>

                ${al.loading ? `
                    <div class="py-10 text-center text-[13px] text-[#5F7693]">Memuat audit log...</div>
                ` : `
                    <div class="hidden sm:block border border-[#B7E1C1] rounded-[4px] overflow-x-auto">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-[#AEE2BA] text-[#143D20] text-[11.5px] font-bold">
                                <tr>
                                    <th class="py-2.5 px-3">Waktu</th>
                                    <th class="py-2.5 px-3">Aktor</th>
                                    <th class="py-2.5 px-3">Modul & Aksi</th>
                                    <th class="py-2.5 px-3">Deskripsi Perubahan</th>
                                    <th class="py-2.5 px-3 text-center w-[86px]">Detail</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${desktopRows}
                            </tbody>
                        </table>
                    </div>

                    <div class="sm:hidden space-y-2.5">
                        ${mobileCards}
                    </div>
                `}

                <div class="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#64748B]">
                    <span>Showing ${fromNum}-${toNum} of ${total}</span>
                    <div class="flex items-center gap-1">
                        <button type="button" data-action="audit-page" data-page="${Math.max(1, currentPage - 1)}" ${currentPage <= 1 ? 'disabled' : ''} class="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] sm:rounded-[4px] border border-[#B7E1C1] flex items-center justify-center cursor-pointer disabled:opacity-40 bg-white">
                            ${uiIcons.chevronLeft('w-3.5 h-3.5')}
                        </button>
                        ${pageNumbers}
                        <button type="button" data-action="audit-page" data-page="${Math.min(lastPage, currentPage + 1)}" ${currentPage >= lastPage ? 'disabled' : ''} class="w-8 h-8 sm:w-7 sm:h-7 rounded-[6px] sm:rounded-[4px] border border-[#B7E1C1] flex items-center justify-center cursor-pointer disabled:opacity-40 bg-white">
                            ${uiIcons.chevronRight('w-3.5 h-3.5')}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    `;
}

export function renderDosenView(state) {
    const d = state.dosen;

    if (d.loading && !d.loaded) {
        return `
            <div class="w-full max-w-[780px] mx-auto py-14 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat Panel Kontrol Dosen...</p>
            </div>
        `;
    }

    if (state.activeTab === 'dosen-students') {
        return renderGreenStudentDirectory({
            scope: 'dosen',
            pageTitle: 'Detail Mahasiswa',
            loading: d.loading,
            loaded: d.loaded,
            error: d.error,
            students: d.students,
            meta: d.studentsMeta,
            search: d.studentSearch,
            roles: d.roles,
            selectedUserId: d.selectedStudentId,
            detailLoading: d.studentDetailLoading,
            detail: d.studentDetail,
            overrideEnabled: d.overrideEnabled,
            overrideRole1Id: d.overrideRole1Id,
            overrideRole2Id: d.overrideRole2Id,
            openRoleDropdown: d.openRoleDropdown,
            noteDraft: d.noteDraft,
            saving: d.studentSaving,
            backAction: 'dosen-back-control',
            backLabel: 'Monitoring',
        });
    }

    if (state.activeTab === 'dosen-user') {
        return renderUserTab(state);
    }

    if (state.activeTab === 'dosen-skills') {
        return renderSkillsManagementTab(state);
    }

    if (state.activeTab === 'dosen-audit-logs') {
        return renderAuditLogsTab(state);
    }

    if (state.activeTab === 'dosen-bypass') {
        return renderBypassTab(state);
    }

    if (state.activeTab === 'dosen-complaints') {
        return renderGreenComplaintsList(d.complaints, d.loading && !d.loaded, 'dosen-open-complaint');
    }

    if (state.activeTab === 'dosen-complaint-detail') {
        return renderGreenComplaintDetail(d.detailComplaint, d.detailComplaintLoading, {
            backAction: 'dosen-back-complaints',
            reviewAction: 'dosen-review-complaint',
            reviewingId: d.reviewingId,
        });
    }

    if (state.activeTab === 'dosen-result') {
        return renderGreenTeamResults({
            scope: 'dosen',
            canAssignAsprak: true,
            canCreateCustomTeam: true,
            canManageMembers: true,
            teamManage: state.teamManage,
            roles: d.roles,
            loading: d.loading,
            loaded: d.loaded,
            teams: d.teams,
            teamPage: d.teamPage,
            selectedTeamId: d.selectedTeamId,
            mobileSubpage: d.mobileSubpage,
            projectForm: d.projectForm,
            projectSubmitting: d.projectSubmitting,
            complaints: d.complaints,
            assistants: d.assistants,
            assignModal: d.assignModal,
        });
    }

    return renderControlTab(state);
}

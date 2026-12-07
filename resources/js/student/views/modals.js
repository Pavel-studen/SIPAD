import { roleIcon, uiIcons } from '../icons.js';
import {
    escapeHtml,
    formatDateIndo,
    formatIsoToIndoDate,
    formatShortRangeHeader,
    INDONESIAN_MONTHS,
    normalizeRoleCode,
    parseComplaintText,
    roleDisplayTag,
    roleModalSectionTitle,
} from '../utils.js';
import { renderTeamAddMemberPanel, renderTeamRoleMemberGroups } from './greenShared.js';

function renderConfirmProfileModal() {
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-confirm-profile-title"
            class="w-full max-w-[490px] bg-white border-[2.5px] border-[#0773DF] rounded-[12px] shadow-[0_14px_38px_rgba(7,115,223,0.22)] p-6 sm:px-9 sm:py-8 text-center space-y-5 animate-modal-in"
        >
            <div class="space-y-2">
                <h2 id="modal-confirm-profile-title" class="text-[20px] sm:text-[23px] font-bold text-[#181C1F]">
                    Simpan Profile?
                </h2>
                <p class="text-[13.5px] sm:text-[15px] text-[#486284]">
                    Kamu yakin nih mau simpan profile PAD kamu?
                </p>
            </div>

            <div class="flex items-center justify-center gap-4 sm:gap-8 pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    class="flex-1 sm:flex-none sm:min-w-[140px] min-h-[42px] px-4 border-[1.5px] border-[#83B9EF] hover:border-[#0773DF] hover:bg-[#F5FAFF] text-[#486284] font-medium text-[13.5px] sm:text-[14px] rounded-[4px] transition cursor-pointer"
                >
                    Ga, Besok aja
                </button>
                <button
                    type="button"
                    data-action="confirm-save-profile"
                    class="flex-1 sm:flex-none sm:min-w-[140px] min-h-[42px] px-4 bg-[#0773DF] hover:bg-[#0561BF] text-white font-semibold text-[13.5px] sm:text-[14px] rounded-[4px] transition shadow-xs cursor-pointer"
                >
                    Yes, Simpan
                </button>
            </div>
        </div>
    `;
}

function renderAlertModal(modal) {
    const details = Array.isArray(modal.details) && modal.details.length > 0
        ? `
            <ul class="text-left bg-[#F4F9FF] border border-[#83B9EF] rounded-[6px] px-3.5 py-2.5 text-[12px] text-[#486284] space-y-1">
                ${modal.details.map((d) => `<li>• ${escapeHtml(d)}</li>`).join('')}
            </ul>
        `
        : '';

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-alert-title"
            class="w-full max-w-[490px] bg-white border-[2.5px] border-[#0773DF] rounded-[12px] shadow-[0_14px_38px_rgba(7,115,223,0.22)] p-6 sm:px-9 sm:py-8 text-center space-y-4 animate-modal-in"
        >
            <div class="flex justify-center">
                ${uiIcons.exclamationCircle('w-12 h-12 sm:w-14 sm:h-14 text-[#0773DF]')}
            </div>

            <div class="space-y-1.5">
                <h2 id="modal-alert-title" class="text-[19px] sm:text-[22px] font-bold text-[#486284]">
                    ${escapeHtml(modal.title || 'Perhatian')}
                </h2>
                <p class="text-[13.5px] sm:text-[15px] text-[#5F7693]">
                    ${escapeHtml(modal.subtitle || '')}
                </p>
            </div>

            ${details}

            <div class="pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    ${modal.onCloseTab ? `data-next-tab="${escapeHtml(modal.onCloseTab)}"` : ''}
                    class="min-w-[130px] min-h-[42px] px-6 bg-[#0773DF] hover:bg-[#0561BF] text-white font-semibold text-[13.5px] sm:text-[14px] rounded-[4px] transition shadow-xs cursor-pointer"
                >
                    ${escapeHtml(modal.buttonLabel || 'Siyapp')}
                </button>
            </div>
        </div>
    `;
}

function renderRoleCongratsModal(modal) {
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-role-congrats-title"
            class="w-full max-w-[490px] bg-white border-[2.5px] border-[#0773DF] rounded-[12px] shadow-[0_14px_38px_rgba(7,115,223,0.22)] p-6 sm:px-9 sm:py-8 text-center space-y-4 animate-modal-in"
        >
            <div class="flex justify-center">
                ${uiIcons.exclamationCircle('w-12 h-12 sm:w-14 sm:h-14 text-[#0773DF]')}
            </div>

            <div class="space-y-1.5">
                <h2 id="modal-role-congrats-title" class="text-[18px] sm:text-[21px] font-bold text-[#486284]">
                    Selamat! Role kamu adalah <span class="text-[#0773DF]">${escapeHtml(modal.roleLabel || 'UI/UX')}</span>
                </h2>
                <p class="text-[13.5px] sm:text-[15px] text-[#5F7693]">
                    Semoga role kamu sesuai ya!
                </p>
            </div>

            <div class="pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    class="min-w-[125px] min-h-[42px] px-6 bg-[#0773DF] hover:bg-[#0561BF] text-white font-semibold text-[13.5px] rounded-[4px] transition shadow-xs cursor-pointer"
                >
                    Yay
                </button>
            </div>
        </div>
    `;
}

function renderTeamDetailModal(state) {
    const team = state.myTeam?.data?.team;
    const members = Array.isArray(team?.members) ? team.members : [];
    const roleOrder = ['PM', 'UIUX', 'FE', 'BE'];

    const groupedRows = roleOrder.map((code) => {
        const matched = members.filter((m) => normalizeRoleCode(m.final_role?.code || m.final_role?.name) === code);
        return {
            code,
            title: roleModalSectionTitle(code),
            members: matched,
        };
    });

    const otherMembers = members.filter(
        (m) => !roleOrder.includes(normalizeRoleCode(m.final_role?.code || m.final_role?.name))
    );
    if (otherMembers.length > 0) {
        groupedRows.push({
            code: 'OTHER',
            title: 'Anggota Lainnya',
            members: otherMembers,
        });
    }

    const project = team?.project;
    const supervisor = team?.supervisor;

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-team-detail-title"
            class="w-full max-w-[460px] max-h-[90dvh] bg-white border-[2.5px] border-[#0773DF] rounded-[12px] shadow-[0_14px_40px_rgba(7,115,223,0.25)] flex flex-col overflow-hidden animate-modal-in"
        >
            <!-- Modal Header -->
            <div class="px-5 py-3 border-b border-[#83B9EF] shrink-0 flex items-center justify-between">
                <h2 id="modal-team-detail-title" class="text-[18px] sm:text-[19px] font-bold text-[#486284]">
                    Detail Kelompok ${escapeHtml(team?.id ?? '')}
                </h2>
                <button
                    type="button"
                    data-action="close-modal"
                    aria-label="Tutup modal"
                    class="sm:hidden text-[#486284] hover:text-[#0773DF] text-[20px] leading-none px-1 cursor-pointer"
                >&times;</button>
            </div>

            <!-- Scrollable Content -->
            <div class="p-4 sm:p-5 overflow-y-auto sipad-scroll space-y-2.5 flex-1">
                ${groupedRows.map((section) => `
                    <div class="space-y-1">
                        <h3 class="text-[12.5px] font-bold text-[#486284]">${escapeHtml(section.title)}</h3>
                        ${section.members.length === 0 ? `
                            <div class="border border-[#83B9EF] bg-[#F4F8FD] rounded-[4px] px-3 py-1.5 flex items-center gap-2.5 text-[12px] italic text-[#5F7693]">
                                ${roleIcon(section.code, 'w-4 h-4 text-[#83B9EF] shrink-0')}
                                <span>Belum ada anggota</span>
                            </div>
                        ` : section.members.map((member) => {
                            const isSelf = Number(member.user_id) === Number(state.user?.id);
                            return `
                                <div class="border border-[#83B9EF] bg-[#C0DDF9] rounded-[4px] px-3 py-1.5 flex items-center justify-between gap-2">
                                    <span class="flex items-center gap-2.5 min-w-0">
                                        ${roleIcon(section.code, 'w-4 h-4 text-[#0773DF] shrink-0')}
                                        <span class="text-[12px] font-medium text-[#181C1F] truncate">
                                            ${escapeHtml(member.name || member.email || 'Mahasiswa')}
                                        </span>
                                    </span>
                                    ${isSelf ? '<span class="text-[10px] font-semibold text-[#045DDA] bg-white/80 px-1.5 py-0.5 rounded shrink-0">Kamu</span>' : ''}
                                </div>
                            `;
                        }).join('')}
                    </div>
                `).join('')}

                <hr class="border-t-2 border-[#0773DF] my-1.5" />

                <!-- Project Section -->
                <div class="space-y-1.5">
                    <h3 class="text-[12.5px] font-bold text-[#486284]">Project</h3>
                    <div class="border border-[#83B9EF] rounded-[5px] overflow-hidden bg-white">
                        <div class="bg-[#C0DDF9] border-b border-[#83B9EF] px-3 py-2.5 flex items-center gap-2.5">
                            ${uiIcons.projectTree('w-4 h-4 text-[#0773DF] shrink-0')}
                            <span class="text-[12px] font-semibold text-[#181C1F] leading-snug">
                                ${escapeHtml(project?.name || 'Proyek PAD Belum Ditentukan')}
                            </span>
                        </div>

                        <div class="p-3 space-y-2">
                            <div class="grid grid-cols-[112px_1fr] gap-2 items-stretch">
                                <div class="bg-[#C0DDF9] border border-[#83B9EF]/60 rounded-[3px] px-2.5 py-1.5 flex items-center justify-center text-center text-[11.5px] font-semibold text-[#486284]">
                                    Mitra
                                </div>
                                <div class="border border-[#83B9EF] rounded-[3px] px-2.5 py-1.5 flex items-center text-[11.5px] text-[#30373E]">
                                    ${escapeHtml(project?.associate || 'Internal / Program Studi')}
                                </div>
                            </div>

                            <div class="grid grid-cols-[112px_1fr] gap-2 items-stretch">
                                <div class="bg-[#C0DDF9] border border-[#83B9EF]/60 rounded-[3px] px-2.5 py-1.5 flex items-center justify-center text-center text-[11.5px] font-semibold text-[#486284]">
                                    Project Owner
                                </div>
                                <div class="border border-[#83B9EF] rounded-[3px] px-2.5 py-1.5 flex items-center text-[11px] leading-snug text-[#30373E]">
                                    ${escapeHtml(project?.owner_display_name || project?.owner?.name || '-')}
                                </div>
                            </div>

                            ${supervisor ? `
                                <div class="grid grid-cols-[112px_1fr] gap-2 items-stretch">
                                    <div class="bg-[#C0DDF9] border border-[#83B9EF]/60 rounded-[3px] px-2.5 py-1.5 flex items-center justify-center text-center text-[11.5px] font-semibold text-[#486284]">
                                        Pembimbing
                                    </div>
                                    <div class="border border-[#83B9EF] rounded-[3px] px-2.5 py-1.5 flex items-center text-[11px] leading-snug text-[#30373E]">
                                        ${escapeHtml(supervisor.name)}
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>

            <!-- Footer -->
            <div class="px-5 py-3 border-t border-[#83B9EF]/50 flex justify-end shrink-0 bg-white">
                <button
                    type="button"
                    data-action="close-modal"
                    class="bg-[#0773DF] hover:bg-[#0561BF] text-white font-semibold text-[12px] min-h-[38px] sm:min-h-[32px] px-4 rounded-[4px] inline-flex items-center gap-1.5 transition cursor-pointer"
                >
                    ${uiIcons.check('w-3.5 h-3.5 text-white')}
                    <span>Selesai</span>
                </button>
            </div>
        </div>
    `;
}

function renderConfirmComplaintModal(state) {
    const { form } = state.complaint;
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-confirm-complaint-title"
            class="w-full max-w-[490px] bg-white border-[2.5px] border-[#0773DF] rounded-[12px] shadow-[0_14px_38px_rgba(7,115,223,0.22)] p-6 sm:px-9 sm:py-8 text-center space-y-5 animate-modal-in"
        >
            <div class="space-y-2">
                <h2 id="modal-confirm-complaint-title" class="text-[20px] sm:text-[22px] font-bold text-[#181C1F]">
                    Kirim Pengaduan?
                </h2>
                <p class="text-[13.5px] sm:text-[14.5px] text-[#486284]">
                    Pengaduan terhadap <span class="font-semibold text-[#0773DF]">${escapeHtml(form.reported_name || 'anggota tim')}</span> akan dikirim secara rahasia kepada dosen/pembimbing.
                </p>
            </div>

            <div class="flex items-center justify-center gap-4 sm:gap-8 pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    class="flex-1 sm:flex-none sm:min-w-[130px] min-h-[42px] px-4 border-[1.5px] border-[#83B9EF] hover:border-[#0773DF] text-[#486284] font-medium text-[13.5px] rounded-[4px] transition cursor-pointer"
                >
                    Batal
                </button>
                <button
                    type="button"
                    data-action="confirm-send-complaint"
                    class="flex-1 sm:flex-none sm:min-w-[130px] min-h-[42px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] rounded-[4px] transition shadow-xs cursor-pointer"
                >
                    Ya, Kirim
                </button>
            </div>
        </div>
    `;
}

function renderAsprakTeamDetailModal(state) {
    const team = state.asprak.teams.find((t) => Number(t.id) === Number(state.asprak.selectedTeamId));
    if (!team) return '';

    const members = Array.isArray(team.members) ? team.members : [];
    const teamComplaints = (state.asprak.complaints || []).filter(
        (c) => Number(c.team_id) === Number(team.id)
    );

    const resolveMemberRoleLabel = (userId) => {
        const matched = members.find((m) => Number(m.user_id) === Number(userId));
        return matched?.role ? roleDisplayTag(matched.role.code, matched.role.name) : 'Anggota';
    };

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-asprak-team-title"
            class="w-full max-w-[520px] max-h-[90dvh] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_40px_rgba(48,130,66,0.24)] flex flex-col overflow-hidden animate-modal-in"
        >
            <!-- Header -->
            <div class="px-5 py-3 border-b border-[#B7E1C1] shrink-0 flex items-center justify-between gap-2">
                <div class="flex items-center gap-2 min-w-0">
                    <h2 id="modal-asprak-team-title" class="text-[18px] sm:text-[19px] font-bold text-[#486284] truncate">
                        Detail Kelompok ${escapeHtml(team.id)}
                    </h2>
                    <span class="text-[11px] font-bold bg-[#E6F5EA] text-[#308242] px-2 py-0.5 rounded shrink-0">
                        ${members.length}/5 Anggota
                    </span>
                </div>
                <button
                    type="button"
                    data-action="close-modal"
                    aria-label="Tutup modal"
                    class="text-[#486284] hover:text-[#308242] text-[20px] leading-none px-1 cursor-pointer"
                >&times;</button>
            </div>

            <!-- Scrollable Body -->
            <div class="p-4 sm:p-5 overflow-y-auto sipad-scroll-green space-y-3 flex-1">
                ${renderTeamRoleMemberGroups(team, { canManageMembers: true, compact: true })}
                ${renderTeamAddMemberPanel(team, state.teamManage, state.asprak.roles)}

                <hr class="border-t-2 border-[#308242] my-1.5" />

                <!-- Project Info Section -->
                <div class="space-y-1.5">
                    <h3 class="text-[13px] font-bold text-[#486284]">Informasi Proyek</h3>
                    ${team.project ? `
                        <div class="border border-[#72C384] bg-[#F3FBF5] rounded-[5px] p-3 space-y-1 text-[12px] text-[#181C1F]">
                            <p class="font-bold text-[#308242]">${escapeHtml(team.project.project_name || '-')}</p>
                            <p><span class="font-semibold text-[#486284]">Project Owner:</span> ${escapeHtml(team.project.owner_display_name || team.project.owner?.name || '-')}</p>
                            <p><span class="font-semibold text-[#486284]">Mitra Proyek:</span> ${escapeHtml(team.project.project_associate || '-')}</p>
                        </div>
                    ` : `
                        <div class="border border-[#72C384] bg-[#F3FBF5] rounded-[5px] p-3 text-[12px] italic text-[#5F7693]">
                            Informasi proyek belum tersedia.
                        </div>
                    `}
                </div>

                <hr class="border-t border-[#B7E1C1] my-1.5" />

                <!-- Pengaduan Section (Green Theme) -->
                <div class="space-y-1.5">
                    <h3 class="text-[13px] font-bold text-[#486284]">Pengaduan</h3>
                    ${teamComplaints.length === 0 ? `
                        <div class="border border-[#72C384] bg-[#C5E9CD] rounded-[5px] min-h-[82px] p-3">
                            <p class="text-[12px] font-bold text-[#181C1F]">Tidak ada pengaduan</p>
                        </div>
                    ` : `
                        <div class="space-y-2">
                            ${teamComplaints.map((c) => {
                                const parsed = parseComplaintText(c.description);
                                const roleTag = resolveMemberRoleLabel(c.reported?.id);
                                return `
                                    <div class="border border-[#72C384] bg-[#C5E9CD] rounded-[5px] p-3 space-y-1.5">
                                        <div class="flex items-start justify-between gap-2">
                                            <p class="text-[11.5px] font-bold text-[#181C1F] leading-snug">
                                                ${escapeHtml(roleTag)} - ${escapeHtml(c.reported?.name || '-')} (${escapeHtml(c.reported?.nim || '-')})
                                            </p>
                                            ${c.is_reviewed ? '<span class="shrink-0 text-[10px] font-semibold bg-[#EAF6EC] border border-[#308242] text-[#308242] px-1.5 py-0.5 rounded">Ditinjau</span>' : ''}
                                        </div>
                                        <p class="text-[11.5px] text-[#181C1F] leading-snug line-clamp-2">
                                            ${escapeHtml(parsed.details)}
                                        </p>
                                        <div class="flex items-end justify-between gap-2 pt-0.5">
                                            <span class="text-[11.5px] font-bold text-[#181C1F] truncate">
                                                ${escapeHtml(parsed.reason)}
                                            </span>
                                            <button
                                                type="button"
                                                data-action="asprak-open-complaint"
                                                data-complaint-id="${c.id}"
                                                aria-label="Lihat Detail Pengaduan"
                                                class="w-8 h-8 rounded-[5px] bg-white hover:bg-[#F3FBF5] border border-[#308242]/40 flex items-center justify-center shrink-0 shadow-2xs transition cursor-pointer"
                                            >
                                                ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                                            </button>
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    `}
                </div>
            </div>

            <!-- Footer -->
            <div class="px-5 py-3 border-t border-[#B7E1C1] flex items-center justify-between gap-2 shrink-0 bg-white">
                <button
                    type="button"
                    data-action="asprak-go-project"
                    data-team-id="${team.id}"
                    class="border border-[#308242] text-[#308242] hover:bg-[#F3FBF5] font-semibold text-[12px] min-h-[38px] sm:min-h-[32px] px-3.5 rounded-[4px] transition cursor-pointer"
                >
                    Input Proyek
                </button>

                <button
                    type="button"
                    data-action="team-detail-done"
                    data-team-id="${team.id}"
                    data-scope="asprak"
                    ${state.teamManage?.busy ? 'disabled' : ''}
                    class="bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12px] min-h-[38px] sm:min-h-[32px] px-4 rounded-[4px] inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                >
                    ${uiIcons.check('w-3.5 h-3.5 text-white')}
                    <span>${state.teamManage?.busy ? 'Menyimpan...' : 'Selesai'}</span>
                </button>
            </div>
        </div>
    `;
}

function renderDevSwitcherModal(state) {
    const { users, loading, seeding, notice, error } = state.dev;
    const demoUsers = (users || []).filter((u) => ['student', 'assistant', 'practitioner', 'lecturer', 'admin'].includes(u.user_role));

    const presets = [
        { email: 'master.admin@mail.ugm.ac.id', role: 'admin', label: 'Master Admin (UI_MASTER_ADMIN)', tag: 'Master Admin' },
        { email: 'dosen.pengampu@mail.ugm.ac.id', role: 'lecturer', label: 'Admin Dosen (UI_DOSEN)', tag: 'Dosen' },
        { email: 'praktisi.industri@mail.ugm.ac.id', role: 'practitioner', label: 'Praktisi Industri (UI_ASISTEN_PRAKTIKUM_MANAGE)', tag: 'Praktisi' },
        { email: 'asisten.lab@mail.ugm.ac.id', role: 'assistant', label: 'Asisten Praktikum (Asprak)', tag: 'Asprak' },
        { email: 'mhs.uiux1@mail.ugm.ac.id', role: 'student', label: 'Dashboard Mahasiswa (Tim UI/UX)', tag: 'Tim PAD' },
        { email: 'mhs.baru@mail.ugm.ac.id', role: 'student', label: 'Mahasiswa Baru (Belum Ada Tim)', tag: 'Fresh' },
        { email: 'mhs.bypass@mail.ugm.ac.id', role: 'student', label: 'Mahasiswa Bypass (GEMASTIK)', tag: 'Bypass' },
    ];

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-dev-switcher-title"
            class="w-full max-w-[480px] max-h-[90dvh] bg-white border-[2.5px] border-[#0773DF] rounded-[12px] shadow-[0_14px_38px_rgba(7,115,223,0.22)] flex flex-col overflow-hidden animate-modal-in"
        >
            <div class="px-5 py-3.5 border-b border-[#83B9EF] flex items-center justify-between">
                <h2 id="modal-dev-switcher-title" class="text-[17px] font-bold text-[#486284]">
                    Ganti Akun Uji Lokal
                </h2>
                <button type="button" data-action="close-modal" class="text-[#486284] hover:text-[#0773DF] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="p-5 overflow-y-auto sipad-scroll space-y-4">
                ${error ? `<div class="border border-red-300 bg-red-50 text-red-700 text-[12px] rounded px-3 py-2">${escapeHtml(error)}</div>` : ''}
                ${notice ? `<div class="border border-[#83B9EF] bg-[#F0F7FF] text-[#045DDA] text-[12px] rounded px-3 py-2">${escapeHtml(notice)}</div>` : ''}

                <div class="flex items-center justify-between gap-2">
                    <span class="text-[12px] text-[#5F7693]">Reset / isi dataset simulasi lokal:</span>
                    <button
                        type="button"
                        data-action="dev-seed"
                        ${seeding ? 'disabled' : ''}
                        class="px-3 py-1.5 rounded-[5px] bg-[#308242] hover:bg-[#256834] text-white text-[12px] font-semibold cursor-pointer"
                    >
                        ${seeding ? 'Memproses...' : 'Seed Data Simulasi'}
                    </button>
                </div>

                <div class="space-y-2">
                    ${presets.map((p) => `
                        <button
                            type="button"
                            data-action="dev-login"
                            data-email="${escapeHtml(p.email)}"
                            data-role="${escapeHtml(p.role)}"
                            ${loading ? 'disabled' : ''}
                            class="w-full text-left border border-[#83B9EF] hover:border-[#0773DF] hover:bg-[#F4F9FF] rounded-[6px] px-3.5 py-2.5 flex items-center justify-between gap-2 transition cursor-pointer"
                        >
                            <span class="text-[12.5px] font-semibold text-[#486284] truncate">${escapeHtml(p.label)}</span>
                            <span class="text-[11px] font-mono font-semibold bg-[#C0DDF9] text-[#045DDA] px-2 py-0.5 rounded">${escapeHtml(p.tag)}</span>
                        </button>
                    `).join('')}
                </div>

                ${demoUsers.length > 0 ? `
                    <div class="pt-2 border-t border-[#83B9EF]/60 space-y-1.5">
                        <label class="block text-[11.5px] font-semibold text-[#486284]">Semua Akun Lokal:</label>
                        <div class="flex gap-2">
                            <select
                                id="dev-user-select"
                                class="flex-1 min-h-[40px] border border-[#83B9EF] rounded-[5px] px-3 text-[12px] text-[#181C1F] bg-white focus:outline-none focus:border-[#0773DF]"
                            >
                                ${demoUsers.map((u) => `
                                    <option value="${escapeHtml(u.email)}|${escapeHtml(u.user_role)}" ${u.email === state.user?.email ? 'selected' : ''}>
                                        ${escapeHtml(u.name || u.email)} (${escapeHtml(u.user_role)})
                                    </option>
                                `).join('')}
                            </select>
                            <button
                                type="button"
                                data-action="dev-login-selected"
                                ${loading ? 'disabled' : ''}
                                class="min-h-[40px] px-4 rounded-[5px] bg-[#0773DF] hover:bg-[#0561BF] text-white text-[12px] font-semibold cursor-pointer"
                            >
                                Pakai
                            </button>
                        </div>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

function renderMasterAdminAddModal(state) {
    const m = state.masterAdmin;
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-madmin-add-title"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-8 sm:py-7 space-y-5 animate-modal-in"
        >
            <div class="flex items-center justify-between gap-2">
                <h2 id="modal-madmin-add-title" class="text-[20px] sm:text-[22px] font-bold text-[#1E293B]">
                    Input Data
                </h2>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="space-y-3">
                <div class="relative">
                    <label for="madmin-name-input" class="sr-only">Nama Dosen</label>
                    <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                        ${uiIcons.userEdit('w-4 h-4 text-[#308242]')}
                    </span>
                    <input
                        id="madmin-name-input"
                        type="text"
                        data-input="madmin-name"
                        value="${escapeHtml(m.form.name || '')}"
                        placeholder="Nama Dosen"
                        class="w-full min-h-[42px] pl-10 pr-3.5 border-[1.5px] border-[#8DD99D] focus:border-[#308242] rounded-[5px] text-[16px] sm:text-[13.5px] text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none"
                    />
                </div>
                <div class="relative">
                    <label for="madmin-email-input" class="sr-only">Email Dosen</label>
                    <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                        ${uiIcons.envelope('w-4 h-4 text-[#308242]')}
                    </span>
                    <input
                        id="madmin-email-input"
                        type="email"
                        data-input="madmin-email"
                        value="${escapeHtml(m.form.email || '')}"
                        placeholder="Email Dosen (contoh: dosen@mail.ugm.ac.id)"
                        class="w-full min-h-[42px] pl-10 pr-3.5 border-[1.5px] border-[#8DD99D] focus:border-[#308242] rounded-[5px] text-[16px] sm:text-[13.5px] text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none"
                    />
                </div>
                <div class="relative">
                    <label for="madmin-nip-input" class="sr-only">NIP Dosen</label>
                    <span class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2">
                        ${uiIcons.hashtag('w-4 h-4 text-[#308242]')}
                    </span>
                    <input
                        id="madmin-nip-input"
                        type="text"
                        data-input="madmin-nip"
                        value="${escapeHtml(m.form.nip || '')}"
                        placeholder="NIP Dosen"
                        class="w-full min-h-[42px] pl-10 pr-3.5 border-[1.5px] border-[#8DD99D] focus:border-[#308242] rounded-[5px] text-[16px] sm:text-[13.5px] text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none"
                    />
                </div>
            </div>

            <div class="flex justify-start pt-1">
                <button
                    type="button"
                    data-action="madmin-submit-add"
                    ${m.submitting ? 'disabled' : ''}
                    class="inline-flex items-center justify-center gap-2 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] px-5 min-h-[40px] rounded-[5px] shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                    ${uiIcons.check('w-4 h-4 text-white')}
                    <span>${m.submitting ? 'Menyimpan...' : 'Terima'}</span>
                </button>
            </div>
        </div>
    `;
}

function renderMasterAdminRevokeModal(modal, state) {
    const busy = Boolean(state.masterAdmin.deletingId);
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-madmin-revoke-title"
            class="w-full max-w-[490px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-9 sm:py-8 text-center space-y-5 animate-modal-in"
        >
            <div class="space-y-2">
                <h2 id="modal-madmin-revoke-title" class="text-[20px] sm:text-[23px] font-bold text-[#181C1F]">
                    Cabut Hak Akses?
                </h2>
                <p class="text-[13.5px] sm:text-[15px] text-[#486284]">
                    Apakah anda yakin untuk menghilangkan hak akses admin${modal.userName ? ` (${escapeHtml(modal.userName)})` : ''}?
                </p>
            </div>

            <div class="flex items-center justify-center gap-4 sm:gap-8 pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    class="flex-1 sm:flex-none sm:min-w-[140px] min-h-[42px] px-4 border-[1.5px] border-[#8DD99D] hover:border-[#308242] hover:bg-[#F3FBF5] text-[#486284] font-medium text-[13.5px] rounded-[5px] transition cursor-pointer"
                >
                    Tidak
                </button>
                <button
                    type="button"
                    data-action="madmin-confirm-delete"
                    data-user-id="${modal.userId}"
                    ${busy ? 'disabled' : ''}
                    class="flex-1 sm:flex-none sm:min-w-[140px] min-h-[42px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] rounded-[5px] transition shadow-xs cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Memproses...' : 'Iya'}
                </button>
            </div>
        </div>
    `;
}

function renderGreenAlertModal(modal) {
    const details = Array.isArray(modal.details) && modal.details.length > 0
        ? `
            <ul class="text-left bg-[#F0FAF2] border border-[#8DD99D] rounded-[6px] px-3.5 py-2.5 text-[12px] text-[#486284] space-y-1">
                ${modal.details.map((d) => `<li>• ${escapeHtml(d)}</li>`).join('')}
            </ul>
        `
        : '';

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-green-alert-title"
            class="w-full max-w-[490px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-9 sm:py-8 text-center space-y-4 animate-modal-in"
        >
            <div class="flex justify-center">
                ${uiIcons.exclamationCircle('w-12 h-12 sm:w-14 sm:h-14 text-[#308242]')}
            </div>

            <div class="space-y-1.5">
                <h2 id="modal-green-alert-title" class="text-[19px] sm:text-[22px] font-bold text-[#486284]">
                    ${escapeHtml(modal.title || 'Perhatian')}
                </h2>
                <p class="text-[13.5px] sm:text-[15px] text-[#5F7693]">
                    ${escapeHtml(modal.subtitle || '')}
                </p>
            </div>

            ${details}

            <div class="pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    ${modal.reopenModal ? `data-reopen-modal="${escapeHtml(modal.reopenModal)}"` : ''}
                    class="min-w-[130px] min-h-[42px] px-6 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13.5px] sm:text-[14px] rounded-[5px] transition shadow-xs cursor-pointer"
                >
                    ${escapeHtml(modal.buttonLabel || 'Oke')}
                </button>
            </div>
        </div>
    `;
}

function renderDosenConfirmModal(kind, busy) {
    const isAutoGroup = kind === 'autogroup';
    const title = isAutoGroup ? 'Konfirmasi Pengacakan Tim' : 'Konfirmasi Kunci Tim';
    const subtitle = isAutoGroup
        ? 'Apakah Anda yakin ingin melakukan pengacakan tim?'
        : 'Apakah Anda yakin ingin mengunci tim di atas?';
    const confirmAction = isAutoGroup ? 'dosen-confirm-autogroup' : 'dosen-confirm-bypass';
    const iconHtml = isAutoGroup
        ? uiIcons.dice('w-7 h-7 text-[#308242]')
        : uiIcons.lockClosed('w-7 h-7 text-[#308242]');

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-8 sm:py-7 text-center space-y-4 animate-modal-in"
        >
            <div class="mx-auto w-14 h-14 rounded-full bg-[#C5E9CD] flex items-center justify-center">
                ${iconHtml}
            </div>
            <div class="space-y-1.5">
                <h2 class="text-[19px] sm:text-[21px] font-bold text-[#486284]">${title}</h2>
                <p class="text-[13.5px] text-[#5F7693]">${subtitle}</p>
            </div>
            <div class="flex items-center justify-center gap-4 pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    class="min-w-[100px] min-h-[40px] px-4 border border-[#8DD99D] hover:border-[#308242] text-[#486284] font-semibold text-[13px] rounded-[5px] transition cursor-pointer"
                >
                    Tidak
                </button>
                <button
                    type="button"
                    data-action="${confirmAction}"
                    ${busy ? 'disabled' : ''}
                    class="min-w-[100px] min-h-[40px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[5px] transition cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Proses...' : 'Iya'}
                </button>
            </div>
        </div>
    `;
}

function renderDosenCalendarModal(state) {
    const cm = state.dosen.calendarModal;
    if (!cm) return '';

    const year = Number(cm.viewYear);
    const month = Number(cm.viewMonth); // 0-indexed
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
    const jsDay = firstDayOfMonth.getDay(); // 0=Sun..6=Sat
    const mondayOffset = jsDay === 0 ? 6 : jsDay - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const toIso = (y, mZero, d) =>
        `${y}-${String(mZero + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    const cells = [];
    for (let i = 0; i < mondayOffset; i++) {
        cells.push('<div></div>');
    }
    for (let day = 1; day <= daysInMonth; day++) {
        const iso = toIso(year, month, day);
        const isStart = cm.startIso === iso;
        const isEnd = isRange && cm.endIso === iso;
        const inBetween = isRange && cm.startIso && cm.endIso && iso > cm.startIso && iso < cm.endIso;

        let cls = 'border border-[#72C384] bg-white text-[#1E293B] hover:bg-[#E6F5EA]';
        if (isStart || isEnd) {
            cls = 'border border-[#308242] bg-[#308242] text-white font-bold';
        } else if (inBetween) {
            cls = 'border border-[#8DD99D] bg-[#C5E9CD] text-[#14532D] font-semibold';
        }

        cells.push(`
            <button
                type="button"
                data-action="dosen-calendar-pick-day"
                data-iso="${iso}"
                class="h-9 w-full rounded-[4px] text-[12px] transition cursor-pointer flex items-center justify-center ${cls}"
            >
                ${day}
            </button>
        `);
    }

    const trailingCount = (7 - (cells.length % 7)) % 7;
    for (let i = 1; i <= trailingCount; i++) {
        cells.push(`<div class="h-9 w-full flex items-center justify-center text-[11.5px] text-[#CBD5E1]">${i}</div>`);
    }

    const monthOptions = INDONESIAN_MONTHS.map((label, idx) => `
        <option value="${idx}" ${idx === month ? 'selected' : ''}>${label}</option>
    `).join('');

    const yearOptions = Array.from({ length: 10 }, (_, idx) => year - 3 + idx).map((y) => `
        <option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>
    `).join('');

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-5 sm:p-7 space-y-4 animate-modal-in"
        >
            <div class="flex items-start justify-between gap-2">
                <div>
                    <h2 class="text-[20px] font-bold text-[#486284]">${title}</h2>
                    <p class="text-[12px] text-[#5F7693] mt-0.5">${escapeHtml(subtitle)}</p>
                </div>
                <button
                    type="button"
                    data-action="close-modal"
                    class="w-7 h-7 rounded-[4px] border border-[#8DD99D] text-[#308242] hover:bg-[#E6F5EA] flex items-center justify-center cursor-pointer shrink-0"
                >
                    ${uiIcons.closeX('w-3.5 h-3.5')}
                </button>
            </div>

            <div class="border border-[#72C384] rounded-[8px] p-3.5 space-y-3">
                <div class="flex items-center justify-between gap-2">
                    <button
                        type="button"
                        data-action="dosen-calendar-prev"
                        aria-label="Bulan Sebelumnya"
                        class="w-8 h-8 rounded-[4px] border border-[#72C384] text-[#308242] hover:bg-[#E6F5EA] flex items-center justify-center cursor-pointer"
                    >
                        ${uiIcons.chevronLeft('w-4 h-4')}
                    </button>

                    <div class="flex items-center gap-1.5">
                        <select
                            data-action="dosen-calendar-month"
                            class="h-8 px-2 border border-[#72C384] rounded-[4px] text-[13px] font-bold text-[#486284] bg-white focus:outline-none"
                        >
                            ${monthOptions}
                        </select>
                        <select
                            data-action="dosen-calendar-year"
                            class="h-8 px-2 border border-[#72C384] rounded-[4px] text-[13px] font-bold text-[#486284] bg-white focus:outline-none"
                        >
                            ${yearOptions}
                        </select>
                    </div>

                    <button
                        type="button"
                        data-action="dosen-calendar-next"
                        aria-label="Bulan Berikutnya"
                        class="w-8 h-8 rounded-[4px] border border-[#72C384] text-[#308242] hover:bg-[#E6F5EA] flex items-center justify-center cursor-pointer"
                    >
                        ${uiIcons.chevronRight('w-4 h-4')}
                    </button>
                </div>

                <div class="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-[#5F7693]">
                    <span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span><span>Min</span>
                </div>

                <div class="grid grid-cols-7 gap-1.5">
                    ${cells.join('')}
                </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-1">
                <button
                    type="button"
                    data-action="close-modal"
                    class="min-w-[92px] min-h-[38px] px-4 border border-[#72C384] hover:bg-[#F3FBF5] text-[#486284] font-semibold text-[12.5px] rounded-[5px] cursor-pointer"
                >
                    Batal
                </button>
                <button
                    type="button"
                    data-action="dosen-calendar-save"
                    ${!cm.startIso || cm.saving ? 'disabled' : ''}
                    class="min-w-[140px] min-h-[38px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[5px] shadow-xs cursor-pointer disabled:opacity-55"
                >
                    ${cm.saving ? 'Menyimpan...' : (hasExisting ? 'Simpan Perubahan' : 'Simpan Jadwal')}
                </button>
            </div>
        </div>
    `;
}

function renderDosenAssignAsprakModal(state) {
    const d = state.dosen;
    const am = d.assignModal;
    const assistants = Array.isArray(d.assistants) ? d.assistants : [];
    const teams = Array.isArray(d.teams) ? d.teams : [];
    const selectedTeam = teams.find((t) => Number(t.id) === Number(am.teamId)) || teams[0] || null;
    const activeTeamId = selectedTeam?.id || am.teamId;

    const assistantOptions = assistants.length > 0
        ? assistants.map((a) => `
            <option value="${a.id}" ${Number(am.assistantId) === Number(a.id) ? 'selected' : ''}>
                ${escapeHtml(a.name || a.email)} (${a.supervised_teams_count || 0} Tim)
            </option>
        `).join('')
        : '<option value="">Belum ada Asisten Praktikum</option>';

    const teamOptions = teams.length > 0
        ? teams.map((t) => `
            <option value="${t.id}" ${Number(activeTeamId) === Number(t.id) ? 'selected' : ''}>
                Kelompok ${t.id}${t.project?.project_name ? ` — ${escapeHtml(t.project.project_name)}` : ''}
            </option>
        `).join('')
        : '<option value="">Belum ada kelompok PAD</option>';

    const members = Array.isArray(selectedTeam?.members) ? selectedTeam.members : [];
    const memberRows = members.length > 0
        ? members.map((m) => `
            <div class="flex items-center gap-2 border border-[#72C384] rounded-[4px] px-3 py-1.5 text-[12px] text-[#486284] bg-white">
                ${roleIcon(m.role?.code, 'w-4 h-4 text-[#308242] shrink-0')}
                <span class="truncate font-medium">${escapeHtml(m.name || m.email || '-')}</span>
                <span class="ml-auto text-[10.5px] font-semibold text-[#308242] shrink-0">${escapeHtml(m.role?.code || '')}</span>
            </div>
        `).join('')
        : '<p class="text-[12px] text-[#94A3B8] italic">Belum ada anggota terdaftar di kelompok ini.</p>';

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-5 sm:p-7 space-y-4 animate-modal-in"
        >
            <div class="flex items-start justify-between gap-2">
                <div>
                    <h2 class="text-[18px] sm:text-[20px] font-bold text-[#486284]">Assign Asprak – Kelompok</h2>
                    <p class="text-[11.5px] text-[#5F7693] mt-0.5">Pilih asisten praktikum dan kelompok yang akan didampingi.</p>
                </div>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div class="space-y-1">
                    <label for="assign-asprak-select" class="block text-[11px] font-bold text-[#308242]">Asisten Praktikum</label>
                    <select
                        id="assign-asprak-select"
                        data-action="dosen-assign-pick-assistant"
                        class="w-full min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[13px] sm:text-[12px] text-[#1E293B]"
                    >
                        ${assistantOptions}
                    </select>
                </div>

                <div class="space-y-1">
                    <label for="assign-team-select" class="block text-[11px] font-bold text-[#308242]">Nama kelompok</label>
                    <select
                        id="assign-team-select"
                        data-action="dosen-assign-pick-team"
                        class="w-full min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[13px] sm:text-[12px] text-[#1E293B]"
                    >
                        ${teamOptions}
                    </select>
                </div>
            </div>

            ${selectedTeam ? `
                <div class="border border-[#72C384] rounded-[6px] p-3.5 space-y-3 bg-[#FAFCFA]">
                    <p class="text-[12.5px] font-bold text-[#1E293B]">Detail Kelompok ${selectedTeam.id}</p>
                    <div class="space-y-1.5">
                        ${memberRows}
                    </div>
                    <div class="pt-1 border-t border-[#E2F3E7]">
                        <p class="text-[11px] font-bold text-[#308242]">Nama Project</p>
                        <p class="text-[12.5px] font-bold text-[#486284] mt-0.5">
                            ${escapeHtml(selectedTeam.project?.project_name || 'Belum diisi')}
                        </p>
                        ${selectedTeam.project?.project_description ? `
                            <p class="text-[11px] text-[#5F7693] mt-0.5 line-clamp-2">
                                ${escapeHtml(selectedTeam.project.project_description)}
                            </p>
                        ` : ''}
                    </div>
                </div>
            ` : ''}

            <div class="flex justify-end pt-1">
                <button
                    type="button"
                    data-action="dosen-assign-save"
                    ${!am.assistantId || !activeTeamId || am.saving ? 'disabled' : ''}
                    class="inline-flex items-center justify-center gap-2 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] px-5 min-h-[38px] rounded-[5px] shadow-xs cursor-pointer disabled:opacity-55"
                >
                    ${uiIcons.check('w-3.5 h-3.5 text-white')}
                    <span>${am.saving ? 'Menyimpan...' : 'Terima'}</span>
                </button>
            </div>
        </div>
    `;
}

function renderGreenTeamDetailModal(modal, state) {
    const scope = modal.scope || 'dosen';
    const isDosen = scope === 'dosen';
    const isAsprak = scope === 'asprak';
    const canManageMembers = isDosen || isAsprak;
    const teams = isDosen ? state.dosen.teams : isAsprak ? state.asprak.teams : state.practitioner.teams;
    const complaints = isDosen ? state.dosen.complaints : isAsprak ? state.asprak.complaints : state.practitioner.complaints;
    const roles = isDosen ? state.dosen.roles : isAsprak ? state.asprak.roles : state.practitioner.roles;
    const team = (teams || []).find((t) => Number(t.id) === Number(modal.teamId));
    if (!team) return '';

    const members = Array.isArray(team.members) ? team.members : [];
    const teamComplaints = (complaints || []).filter((c) => Number(c.team_id) === Number(team.id));
    const openComplaintAction = isDosen
        ? 'dosen-open-complaint'
        : isAsprak
            ? 'asprak-open-complaint'
            : 'practitioner-open-complaint';

    const canDeleteThisTeam = isDosen
        ? !(team.team_type === 'internal' && team.is_locked)
        : (isAsprak && Boolean(team.is_custom) && !team.is_locked);

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[860px] max-h-[90dvh] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_40px_rgba(48,130,66,0.24)] flex flex-col overflow-hidden animate-modal-in"
        >
            <div class="px-6 py-4 border-b border-[#B7E1C1] flex items-center justify-between gap-2 shrink-0">
                <div class="flex flex-wrap items-center gap-2">
                    <h2 class="text-[20px] font-bold text-[#486284]">Detail Kelompok ${team.id}</h2>
                    ${team.name ? `<span class="text-[13px] font-semibold text-[#308242]">(${escapeHtml(team.name)})</span>` : ''}
                    ${team.is_custom ? '<span class="text-[11px] font-bold bg-[#E6F5EA] border border-[#8DD99D] text-[#308242] px-2 py-0.5 rounded">Custom</span>' : ''}
                    <span class="text-[11px] font-bold bg-[#F1F5F9] text-[#486284] px-2 py-0.5 rounded tabular-nums">${members.length}/5 Anggota</span>
                </div>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="p-5 sm:p-6 overflow-y-auto sipad-scroll-green grid grid-cols-1 md:grid-cols-2 gap-6 flex-1">
                <!-- Left Column: Project & Complaints -->
                <div class="space-y-4">
                    <div class="space-y-2.5">
                        <div class="space-y-1">
                            <p class="text-[12px] font-semibold text-[#486284]">Nama Project</p>
                            <div class="border border-[#72C384] rounded-[4px] px-3 py-2 text-[12.5px] text-[#1E293B] bg-white">
                                ${escapeHtml(team.project?.project_name || '-')}
                            </div>
                        </div>
                        <div class="space-y-1">
                            <p class="text-[12px] font-semibold text-[#486284]">Project Owner</p>
                            <div class="border border-[#72C384] rounded-[4px] px-3 py-2 text-[12.5px] text-[#1E293B] bg-white">
                                ${escapeHtml(team.project?.owner_display_name || team.project?.owner?.name || '-')}
                            </div>
                        </div>
                        <div class="space-y-1">
                            <p class="text-[12px] font-semibold text-[#486284]">Mitra Project</p>
                            <div class="border border-[#72C384] rounded-[4px] px-3 py-2 text-[12.5px] text-[#1E293B] bg-white">
                                ${escapeHtml(team.project?.project_associate || '-')}
                            </div>
                        </div>
                        <button
                            type="button"
                            data-action="${scope}-open-project-edit"
                            data-team-id="${team.id}"
                            class="inline-flex items-center gap-1.5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12px] px-3.5 min-h-[34px] rounded-[4px] cursor-pointer transition"
                        >
                            ${uiIcons.pencil('w-3.5 h-3.5 text-white')}
                            <span>Edit</span>
                        </button>
                    </div>

                    <div class="space-y-2 pt-1">
                        <h3 class="text-[14px] font-bold text-[#486284]">Pengaduan</h3>
                        ${teamComplaints.length > 0 ? `
                            <div class="space-y-2 max-h-[220px] overflow-y-auto sipad-scroll-green pr-1">
                                ${teamComplaints.map((c) => {
                                    const parsed = parseComplaintText(c.description);
                                    const repRole = members.find((m) => Number(m.user_id) === Number(c.reported?.id))?.role?.code || 'MHS';
                                    return `
                                        <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[5px] p-3 space-y-1.5">
                                            <p class="text-[11.5px] font-bold text-[#181C1F]">
                                                ${escapeHtml(repRole)} - ${escapeHtml(c.reported?.name || '-')} (${escapeHtml(c.reported?.nim || '-')})
                                            </p>
                                            <p class="text-[11.5px] text-[#1E293B] line-clamp-2">${escapeHtml(parsed.details)}</p>
                                            <div class="flex items-center justify-between gap-2 pt-0.5">
                                                <span class="text-[11.5px] font-bold text-[#181C1F] truncate">${escapeHtml(parsed.reason)}</span>
                                                <button
                                                    type="button"
                                                    data-action="${openComplaintAction}"
                                                    data-complaint-id="${c.id}"
                                                    title="Lihat Detail Pengaduan"
                                                    class="w-7 h-7 rounded-[4px] bg-white hover:bg-[#F3FBF5] flex items-center justify-center shrink-0 cursor-pointer"
                                                >
                                                    ${uiIcons.fileText('w-3.5 h-3.5 text-[#308242]')}
                                                </button>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        ` : `
                            <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[5px] min-h-[78px] p-3 flex items-end justify-end">
                                <span class="w-7 h-7 rounded-[4px] bg-white/80 flex items-center justify-center text-[#308242]">
                                    ${uiIcons.fileText('w-3.5 h-3.5 text-[#308242]')}
                                </span>
                            </div>
                        `}
                    </div>
                </div>

                <!-- Right Column: Members, Add Member & Asprak -->
                <div class="space-y-3 md:border-l md:border-[#D7EFE0] md:pl-6">
                    ${renderTeamRoleMemberGroups(team, { canManageMembers })}
                    ${canManageMembers ? renderTeamAddMemberPanel(team, state.teamManage, roles) : ''}

                    <div class="space-y-1 pt-2 border-t border-[#D7EFE0]">
                        <p class="text-[12px] font-bold text-[#486284]">Asisten Praktikum</p>
                        <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[4px] px-3 py-2 flex items-center justify-between gap-2">
                            <span class="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#181C1F] min-w-0">
                                ${uiIcons.userOutline('w-4 h-4 text-[#308242] shrink-0')}
                                <span class="truncate">${escapeHtml(team.supervisor?.name || team.supervisor?.email || '-')}</span>
                            </span>
                            ${isDosen ? `
                                <button
                                    type="button"
                                    data-action="dosen-open-assign-from-team"
                                    data-team-id="${team.id}"
                                    class="inline-flex items-center gap-1 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[11.5px] px-2.5 py-1 rounded-[4px] cursor-pointer shrink-0"
                                >
                                    ${uiIcons.pencil('w-3 h-3 text-white')}
                                    <span>Edit</span>
                                </button>
                            ` : ''}
                        </div>
                    </div>
                </div>
            </div>

            <div class="px-6 py-3.5 border-t border-[#B7E1C1] flex items-center justify-between gap-2 shrink-0 bg-white">
                <div>
                    ${canDeleteThisTeam ? `
                        <button
                            type="button"
                            data-action="dosen-open-delete-team"
                            data-team-id="${team.id}"
                            data-team-name="${escapeHtml(team.name || team.project?.project_name || `Kelompok ${team.id}`)}"
                            class="inline-flex items-center gap-1.5 border border-rose-300 text-rose-700 hover:bg-rose-50 font-semibold text-[12px] px-3.5 min-h-[38px] rounded-[5px] cursor-pointer"
                        >
                            ${uiIcons.trash('w-3.5 h-3.5 text-rose-600')}
                            <span>Hapus Tim</span>
                        </button>
                    ` : ''}
                </div>
                <button
                    type="button"
                    data-action="${canManageMembers ? 'team-detail-done' : 'close-modal'}"
                    ${canManageMembers ? `data-team-id="${team.id}" data-scope="${scope}"` : ''}
                    ${canManageMembers && state.teamManage?.busy ? 'disabled' : ''}
                    class="inline-flex items-center gap-1.5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] px-5 min-h-[38px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${uiIcons.check('w-3.5 h-3.5 text-white')}
                    <span>${canManageMembers && state.teamManage?.busy ? 'Menyimpan...' : 'Selesai'}</span>
                </button>
            </div>
        </div>
    `;
}

function renderGreenProjectEditModal(modal, state) {
    const scope = modal.scope || 'dosen';
    const isDosen = scope === 'dosen';
    const isAsprak = scope === 'asprak';
    const form = isDosen ? state.dosen.projectForm : isAsprak ? state.asprak.projectForm : state.practitioner.projectForm;
    const submitting = isDosen ? state.dosen.projectSubmitting : isAsprak ? state.asprak.projectSubmitting : state.practitioner.projectSubmitting;

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[500px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:p-7 space-y-4 animate-modal-in"
        >
            <div class="flex items-start justify-between gap-2">
                <div>
                    <h2 class="text-[19px] font-bold text-[#486284]">INPUT DETAIL PROYEK</h2>
                    <p class="text-[11.5px] text-[#5F7693] mt-1">
                        *Silakan ketik manual detail proyek yang dibawa oleh Mitra / Project Owner untuk kelas PAD.
                    </p>
                </div>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="space-y-3">
                <div class="space-y-1">
                    <label for="${scope}-modal-pname" class="block text-[12px] font-bold text-[#308242]">1. Nama Proyek</label>
                    <input
                        id="${scope}-modal-pname"
                        type="text"
                        data-input="${scope}-project-name"
                        value="${escapeHtml(form.project_name || '')}"
                        placeholder="Type nama proyek (misal: E-Commerce Smart Village)"
                        class="w-full min-h-[40px] px-3 border border-[#72C384] focus:border-[#308242] rounded-[5px] text-[13px] text-[#1E293B] focus:outline-none"
                    />
                </div>
                <div class="space-y-1">
                    <label for="${scope}-modal-powner" class="block text-[12px] font-bold text-[#308242]">2. Project Owner (PO)</label>
                    <input
                        id="${scope}-modal-powner"
                        type="text"
                        data-input="${scope}-project-owner"
                        value="${escapeHtml(form.project_owner_name || '')}"
                        placeholder="Type nama PO (misal: Ir. Hendra S.T., M.Eng.)"
                        class="w-full min-h-[40px] px-3 border border-[#72C384] focus:border-[#308242] rounded-[5px] text-[13px] text-[#1E293B] focus:outline-none"
                    />
                </div>
                <div class="space-y-1">
                    <label for="${scope}-modal-passoc" class="block text-[12px] font-bold text-[#308242]">3. Nama Mitra Proyek</label>
                    <input
                        id="${scope}-modal-passoc"
                        type="text"
                        data-input="${scope}-project-associate"
                        value="${escapeHtml(form.project_associate || '')}"
                        placeholder="Type nama mitra/perusahaan (misal: PT. Digital Solusindo)"
                        class="w-full min-h-[40px] px-3 border border-[#72C384] focus:border-[#308242] rounded-[5px] text-[13px] text-[#1E293B] focus:outline-none"
                    />
                </div>
            </div>

            <div class="flex items-center justify-end gap-2.5 pt-1">
                <button type="button" data-action="close-modal" class="min-h-[38px] px-4 border border-[#72C384] text-[#486284] font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="${scope}-save-project"
                    ${submitting ? 'disabled' : ''}
                    class="min-h-[38px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[5px] shadow-xs cursor-pointer disabled:opacity-60"
                >
                    ${submitting ? 'Menyimpan...' : 'Simpan Detail Proyek'}
                </button>
            </div>
        </div>
    `;
}

function renderDosenDeleteTeamModal(modal, busy) {
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-8 sm:py-7 text-center space-y-4 animate-modal-in"
        >
            <div class="mx-auto w-14 h-14 rounded-full bg-[#C5E9CD] flex items-center justify-center">
                ${uiIcons.lockClosed('w-7 h-7 text-[#308242]')}
            </div>
            <div class="space-y-1.5">
                <h2 class="text-[19px] sm:text-[21px] font-bold text-[#486284]">Konfirmasi Hapus Tim</h2>
                <p class="text-[13.5px] text-[#5F7693]">
                    Apakah Anda yakin ingin menghapus tim${modal.teamName ? ` <strong>${escapeHtml(modal.teamName)}</strong>` : ''}?
                </p>
            </div>
            <div class="flex items-center justify-center gap-4 pt-1">
                <button type="button" data-action="close-modal" class="min-w-[100px] min-h-[40px] px-4 border border-[#8DD99D] hover:border-[#308242] text-[#486284] font-semibold text-[13px] rounded-[5px] cursor-pointer">
                    Tidak
                </button>
                <button
                    type="button"
                    data-action="dosen-confirm-delete-team"
                    data-team-id="${modal.teamId}"
                    ${busy ? 'disabled' : ''}
                    class="min-w-[100px] min-h-[40px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Menghapus...' : 'Iya'}
                </button>
            </div>
        </div>
    `;
}

function renderConfirmOverrideModal(modal, state) {
    const scope = modal.scope || 'practitioner';
    const busy = scope === 'dosen' ? state.dosen.studentSaving : state.practitioner.saving;
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[480px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-8 sm:py-7 text-center space-y-4 animate-modal-in"
        >
            <div class="mx-auto w-14 h-14 rounded-full bg-[#C5E9CD] flex items-center justify-center">
                ${uiIcons.exclamationCircle('w-8 h-8 text-[#308242]')}
            </div>
            <div class="space-y-1.5">
                <h2 class="text-[19px] sm:text-[21px] font-bold text-[#486284]">Konfirmasi Perubahan Peran</h2>
                <p class="text-[13px] text-[#5F7693]">
                    Periksa ringkasan perubahan final role berikut sebelum menyimpan:
                </p>
            </div>
            <div class="text-left bg-[#F3FBF5] border border-[#8DD99D] rounded-[8px] p-3.5 space-y-1.5 text-[12.5px] text-[#1E293B]">
                <p><span class="font-semibold text-[#486284]">Mahasiswa:</span> ${escapeHtml(modal.studentName || '-')} (${escapeHtml(modal.studentNim || '-')})</p>
                <p><span class="font-semibold text-[#486284]">Role Sebelumnya:</span> ${escapeHtml(modal.previousRoleLabel || '-')}</p>
                <p><span class="font-semibold text-[#486284]">Rekomendasi Sistem:</span> ${escapeHtml(modal.recommendedRoleLabel || '-')}</p>
                <p><span class="font-semibold text-[#486284]">Skor:</span> ${modal.score !== null && modal.score !== undefined ? `${escapeHtml(String(modal.score))}/100` : '-'}</p>
                <p><span class="font-semibold text-[#308242]">Role Baru:</span> <strong class="text-[#308242]">${escapeHtml(modal.roleLabel || '-')}</strong></p>
            </div>
            <div class="flex items-center justify-center gap-4 pt-1">
                <button type="button" data-action="close-modal" class="min-w-[100px] min-h-[40px] px-4 border border-[#8DD99D] text-[#486284] font-semibold text-[13px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="${scope}-confirm-override-save"
                    ${busy ? 'disabled' : ''}
                    class="min-w-[120px] min-h-[40px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Menyimpan...' : 'Ya, Ubah'}
                </button>
            </div>
        </div>
    `;
}

function renderDosenConfirmLockAllModal(state) {
    const busy = state.dosen.busyAction === 'lock';
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-8 sm:py-7 text-center space-y-4 animate-modal-in"
        >
            <div class="mx-auto w-14 h-14 rounded-full bg-[#C5E9CD] flex items-center justify-center">
                ${uiIcons.lockClosed('w-7 h-7 text-[#308242]')}
            </div>
            <div class="space-y-1.5">
                <h2 class="text-[19px] sm:text-[21px] font-bold text-[#486284]">Konfirmasi Kunci Data Mahasiswa</h2>
                <p class="text-[13.5px] text-[#5F7693]">
                    Apakah Anda yakin ingin mengunci seluruh data dan evaluasi final role mahasiswa?
                </p>
            </div>
            <div class="flex items-center justify-center gap-4 pt-1">
                <button type="button" data-action="close-modal" class="min-w-[100px] min-h-[40px] px-4 border border-[#8DD99D] hover:border-[#308242] text-[#486284] font-semibold text-[13px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="dosen-confirm-lock-all"
                    ${busy ? 'disabled' : ''}
                    class="min-w-[120px] min-h-[40px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Memproses...' : 'Ya, Kunci Semua'}
                </button>
            </div>
        </div>
    `;
}

function renderDosenConfirmArchiveModal(modal, state) {
    const busy = Boolean(state.dosen.archival.saving);
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[460px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 sm:px-8 sm:py-7 text-center space-y-4 animate-modal-in"
        >
            <div class="mx-auto w-14 h-14 rounded-full bg-[#C5E9CD] flex items-center justify-center">
                ${uiIcons.exclamationCircle('w-8 h-8 text-[#308242]')}
            </div>
            <div class="space-y-1.5">
                <h2 class="text-[19px] sm:text-[21px] font-bold text-[#486284]">Konfirmasi Pengarsipan Mahasiswa</h2>
                <p class="text-[13.5px] text-[#5F7693]">
                    Apakah Anda yakin ingin mengarsipkan <strong>${escapeHtml(String(modal.count || 0))}</strong> mahasiswa aktif terpilih?
                </p>
            </div>
            <div class="flex items-center justify-center gap-4 pt-1">
                <button type="button" data-action="close-modal" class="min-w-[100px] min-h-[40px] px-4 border border-[#8DD99D] text-[#486284] font-semibold text-[13px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="dosen-confirm-archive"
                    ${busy ? 'disabled' : ''}
                    class="min-w-[120px] min-h-[40px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[13px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Mengarsipkan...' : 'Ya, Arsipkan'}
                </button>
            </div>
        </div>
    `;
}

function renderDosenArchivalModal(state) {
    const ar = state.dosen.archival;
    const list = Array.isArray(ar.list) ? ar.list : [];
    const allSelected = list.length > 0 && list.every((s) => ar.selectedIds.has(Number(s.user_id)));

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[680px] max-h-[90dvh] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_40px_rgba(48,130,66,0.24)] flex flex-col overflow-hidden animate-modal-in"
        >
            <div class="px-5 py-3.5 border-b border-[#B7E1C1] flex items-center justify-between shrink-0">
                <div>
                    <h2 class="text-[18px] font-bold text-[#486284]">Pengarsipan Data Mahasiswa</h2>
                    <p class="text-[11.5px] text-[#5F7693]">Filter berdasarkan angkatan/tahun ajaran lalu arsipkan akun mahasiswa yang telah selesai PAD.</p>
                </div>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="p-5 space-y-3 overflow-y-auto sipad-scroll-green flex-1">
                <div class="grid grid-cols-1 sm:grid-cols-[150px_1fr_auto] gap-2">
                    <input
                        type="text"
                        data-input="archival-year"
                        value="${escapeHtml(ar.year || '')}"
                        placeholder="Angkatan (mis: 2022)"
                        class="min-h-[38px] px-3 border border-[#72C384] rounded-[5px] text-[12.5px] text-[#1E293B]"
                    />
                    <input
                        type="search"
                        data-input="archival-search"
                        value="${escapeHtml(ar.search || '')}"
                        placeholder="Cari nama atau NIM..."
                        class="min-h-[38px] px-3 border border-[#72C384] rounded-[5px] text-[12.5px] text-[#1E293B]"
                    />
                    <button
                        type="button"
                        data-action="archival-refresh"
                        class="min-h-[38px] px-4 bg-[#EAF6EC] hover:bg-[#D5EEDC] border border-[#72C384] text-[#308242] font-semibold text-[12.5px] rounded-[5px] cursor-pointer"
                    >
                        Filter
                    </button>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        data-action="archival-select-all-btn"
                        ${list.length === 0 || ar.loading ? 'disabled' : ''}
                        class="min-h-[34px] px-3.5 border border-[#308242] bg-[#EAF6EC] hover:bg-[#D5EEDC] text-[#308242] font-semibold text-[12px] rounded-[5px] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        ${allSelected ? 'Batal Pilih Semua' : 'Select All'}
                    </button>
                    <span class="text-[12px] font-medium text-[#5F7693]">${ar.selectedIds.size} / ${list.length} dipilih</span>
                </div>

                ${ar.loading ? `
                    <div class="py-10 text-center text-[13px] text-[#5F7693]">Memuat mahasiswa aktif...</div>
                ` : `
                    <div class="border border-[#B7E1C1] rounded-[6px] overflow-hidden">
                        <table class="w-full text-left border-collapse">
                            <thead class="bg-[#AEE2BA] text-[#143D20] text-[11.5px] font-bold">
                                <tr>
                                    <th class="py-2 px-3 w-[40px]">
                                        <input type="checkbox" data-action="archival-toggle-all" ${allSelected ? 'checked' : ''} class="accent-[#308242] w-4 h-4 cursor-pointer" />
                                    </th>
                                    <th class="py-2 px-3">NIM</th>
                                    <th class="py-2 px-3">Nama Mahasiswa</th>
                                    <th class="py-2 px-3">Angkatan</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${list.length > 0 ? list.map((s) => `
                                    <tr class="border-b border-[#E2F3E7] last:border-b-0 bg-white hover:bg-[#F3FBF5]">
                                        <td class="py-2 px-3">
                                            <input type="checkbox" data-action="archival-toggle-one" data-user-id="${s.user_id}" ${ar.selectedIds.has(Number(s.user_id)) ? 'checked' : ''} class="accent-[#308242] w-4 h-4 cursor-pointer" />
                                        </td>
                                        <td class="py-2 px-3 text-[12px] tabular-nums text-[#334155]">${escapeHtml(s.nim || '-')}</td>
                                        <td class="py-2 px-3 text-[12.5px] font-medium text-[#1E293B]">${escapeHtml(s.name || s.email)}</td>
                                        <td class="py-2 px-3 text-[12px] text-[#5F7693]">${escapeHtml(s.angkatan || '-')}</td>
                                    </tr>
                                `).join('') : `
                                    <tr>
                                        <td colspan="4" class="py-8 text-center text-[12.5px] text-[#64748B]">Tidak ada mahasiswa aktif ditemukan.</td>
                                    </tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                `}
            </div>

            <div class="px-5 py-3.5 border-t border-[#B7E1C1] flex items-center justify-between gap-3 shrink-0 bg-white">
                <span class="text-[12px] text-[#5F7693]">${ar.selectedIds.size} mahasiswa dipilih</span>
                <div class="flex items-center gap-2">
                    <button type="button" data-action="close-modal" class="min-h-[38px] px-4 border border-[#72C384] text-[#486284] font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                        Tutup
                    </button>
                    <button
                        type="button"
                        data-action="archival-submit"
                        ${ar.selectedIds.size === 0 || ar.saving ? 'disabled' : ''}
                        class="min-h-[38px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer disabled:opacity-55"
                    >
                        ${ar.saving ? 'Mengarsipkan...' : 'Arsipkan Terpilih'}
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderDosenSkillsModal(state) {
    const sm = state.dosen.skillsModal;
    const roles = Array.isArray(state.dosen.roles) ? state.dosen.roles : [];
    const activeRole = roles.find((r) => Number(r.id) === Number(sm.roleId)) || roles[0] || null;
    const skills = Array.isArray(activeRole?.skills) ? activeRole.skills : [];

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[540px] max-h-[90dvh] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_40px_rgba(48,130,66,0.24)] flex flex-col overflow-hidden animate-modal-in"
        >
            <div class="px-5 py-3.5 border-b border-[#B7E1C1] flex items-center justify-between shrink-0">
                <h2 class="text-[18px] font-bold text-[#486284]">Kelola Master Skillset Peran</h2>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="p-5 space-y-4 overflow-y-auto sipad-scroll-green flex-1">
                <div class="flex flex-wrap gap-1.5">
                    ${roles.map((r) => `
                        <button
                            type="button"
                            data-action="skills-pick-role"
                            data-role-id="${r.id}"
                            class="px-3 py-1.5 rounded-[5px] text-[12px] font-semibold cursor-pointer border ${Number(activeRole?.id) === Number(r.id) ? 'bg-[#308242] text-white border-[#308242]' : 'bg-white text-[#486284] border-[#8DD99D]'}"
                        >
                            ${escapeHtml(r.name)}
                        </button>
                    `).join('')}
                </div>

                <div class="flex gap-2">
                    <input
                        type="text"
                        data-input="skills-new-name"
                        value="${escapeHtml(sm.newSkillName || '')}"
                        placeholder="Nama skillset baru..."
                        class="flex-1 min-h-[38px] px-3 border border-[#72C384] rounded-[5px] text-[13px] text-[#1E293B]"
                    />
                    <button
                        type="button"
                        data-action="skills-add-submit"
                        ${sm.saving ? 'disabled' : ''}
                        class="min-h-[38px] px-4 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer disabled:opacity-60"
                    >
                        + Tambah
                    </button>
                </div>

                <div class="space-y-1.5 max-h-[250px] overflow-y-auto sipad-scroll-green">
                    ${skills.length > 0 ? skills.map((sk) => `
                        <div class="flex items-center justify-between gap-2 bg-[#F3FBF5] border border-[#C5E9CD] rounded-[5px] px-3 py-2 text-[12.5px] text-[#1E293B]">
                            <span>${escapeHtml(sk.name)}</span>
                            <button
                                type="button"
                                data-action="skills-delete-item"
                                data-skill-id="${sk.id}"
                                class="text-rose-600 hover:text-rose-800 text-[11.5px] font-semibold cursor-pointer"
                            >
                                Hapus
                            </button>
                        </div>
                    `).join('') : '<p class="text-[12.5px] text-[#64748B]">Belum ada skillset untuk peran ini.</p>'}
                </div>
            </div>

            <div class="px-5 py-3 border-t border-[#B7E1C1] flex justify-end shrink-0">
                <button type="button" data-action="close-modal" class="min-h-[38px] px-5 bg-[#308242] text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                    Selesai
                </button>
            </div>
        </div>
    `;
}

function renderDosenTermsModal(state) {
    const tm = state.dosen.termsModal;
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[480px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 space-y-4 animate-modal-in"
        >
            <div class="flex items-center justify-between gap-2">
                <h2 class="text-[18px] font-bold text-[#486284]">Syarat Pendaftaran & Tahun Ajaran</h2>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="space-y-3">
                <div class="space-y-1">
                    <label for="terms-academic-year" class="block text-[12px] font-bold text-[#308242]">Tahun Ajaran Aktif</label>
                    <input
                        id="terms-academic-year"
                        type="text"
                        data-input="terms-academic-year"
                        value="${escapeHtml(tm.academicYear || '')}"
                        placeholder="2026/2027"
                        class="w-full min-h-[38px] px-3 border border-[#72C384] rounded-[5px] text-[13px] text-[#1E293B]"
                    />
                </div>
                <div class="space-y-1">
                    <label for="terms-text" class="block text-[12px] font-bold text-[#308242]">Informasi & Syarat Pendaftaran</label>
                    <textarea
                        id="terms-text"
                        rows="3"
                        data-input="terms-text"
                        placeholder="Contoh: Mahasiswa wajib melampirkan tautan portofolio aktif dan mengisi minimal 1 skillset."
                        class="w-full px-3 py-2 border border-[#72C384] rounded-[5px] text-[13px] text-[#1E293B]"
                    >${escapeHtml(tm.terms || '')}</textarea>
                </div>
            </div>

            <div class="flex justify-end gap-2 pt-1">
                <button type="button" data-action="close-modal" class="min-h-[38px] px-4 border border-[#72C384] text-[#486284] font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="dosen-save-terms"
                    ${tm.saving ? 'disabled' : ''}
                    class="min-h-[38px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${tm.saving ? 'Menyimpan...' : 'Simpan'}
                </button>
            </div>
        </div>
    `;
}

function renderCreateCustomTeamModal(modal, state) {
    const scope = modal.scope || 'dosen';
    const isAsprak = scope === 'asprak';
    const cf = state.teamManage.customForm;
    const available = Array.isArray(state.teamManage.availableStudents) ? state.teamManage.availableStudents : [];
    const roles = isAsprak ? (state.asprak.roles || []) : (state.dosen.roles || []);
    const assistants = Array.isArray(state.dosen.assistants) ? state.dosen.assistants : [];
    const draftMembers = Array.isArray(cf.members) ? cf.members : [];
    const draftIds = new Set(draftMembers.map((m) => Number(m.user_id)));
    const remainingStudents = available.filter((s) => !draftIds.has(Number(s.user_id)));

    const hasPm = draftMembers.some((m) => String(m.role_code || '').toUpperCase() === 'PM');
    const isFifthSlot = draftMembers.length === 4;
    const blockPm = isFifthSlot || hasPm;

    const studentOptions = remainingStudents.length > 0
        ? remainingStudents.map((s) => {
            const label = s.display_label || `${s.name || s.email} - ${s.nim || '-'} (${s.role_1_code || '-'}/${s.role_2_code || '-'})`;
            return `<option value="${s.user_id}" ${Number(cf.selectedStudentId) === Number(s.user_id) ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        }).join('')
        : '<option value="">Tidak ada mahasiswa yang belum punya tim</option>';

    const roleOptions = roles.map((r) => {
        const code = String(r.code || '').toUpperCase();
        const disabled = blockPm && code === 'PM';
        return `<option value="${r.id}" ${Number(cf.selectedRoleId) === Number(r.id) ? 'selected' : ''} ${disabled ? 'disabled' : ''}>${escapeHtml(r.name)} (${escapeHtml(code)})${disabled ? ' — tidak tersedia' : ''}</option>`;
    }).join('');

    const assistantOptions = assistants.map((a) => `
        <option value="${a.id}" ${Number(cf.supervisor_id) === Number(a.id) ? 'selected' : ''}>
            ${escapeHtml(a.name || a.email)} (${a.supervised_teams_count || 0} Tim)
        </option>
    `).join('');

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[560px] max-h-[90dvh] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_40px_rgba(48,130,66,0.24)] flex flex-col overflow-hidden animate-modal-in"
        >
            <div class="px-5 py-3.5 border-b border-[#B7E1C1] flex items-center justify-between shrink-0">
                <div>
                    <h2 class="text-[18px] font-bold text-[#486284]">Buat Tim Custom</h2>
                    <p class="text-[11.5px] text-[#5F7693]">Buat tim kosong dari 0 atau langsung tambahkan hingga 5 anggota mahasiswa.</p>
                </div>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="p-5 space-y-4 overflow-y-auto sipad-scroll-green flex-1">
                <div class="space-y-1">
                    <label for="custom-team-name" class="block text-[12px] font-bold text-[#308242]">Nama Tim (Opsional)</label>
                    <input
                        id="custom-team-name"
                        type="text"
                        data-input="custom-team-name"
                        value="${escapeHtml(cf.name || '')}"
                        placeholder="Misal: Tim Custom PAD Alpha (boleh dikosongkan)"
                        class="w-full min-h-[38px] px-3 border border-[#72C384] rounded-[5px] text-[13px] text-[#1E293B] focus:outline-none focus:border-[#308242]"
                    />
                </div>

                ${!isAsprak ? `
                    <div class="space-y-1">
                        <label for="custom-team-supervisor" class="block text-[12px] font-bold text-[#308242]">Asisten Praktikum Pembimbing (Opsional)</label>
                        <select
                            id="custom-team-supervisor"
                            data-action="custom-team-supervisor"
                            class="w-full min-h-[38px] px-3 border border-[#72C384] rounded-[5px] bg-white text-[13px] text-[#1E293B]"
                        >
                            <option value="">-- Belum ditentukan --</option>
                            ${assistantOptions}
                        </select>
                    </div>
                ` : `
                    <div class="bg-[#F0FAF2] border border-[#8DD99D] rounded-[6px] px-3 py-2 text-[12px] text-[#14532D]">
                        Anda akan otomatis ditetapkan sebagai pembimbing tim custom ini.
                    </div>
                `}

                <div class="border border-[#B7E1C1] rounded-[8px] p-3.5 space-y-2.5 bg-[#F8FCFA]">
                    <div class="flex items-center justify-between gap-2">
                        <p class="text-[12.5px] font-bold text-[#486284]">Anggota Awal (${draftMembers.length}/5)</p>
                        <span class="text-[11px] text-[#5F7693]">Kosongkan untuk tim dari 0</span>
                    </div>

                    ${draftMembers.length < 5 ? `
                        ${isFifthSlot ? `
                            <p class="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-[4px] px-2.5 py-1.5">
                                Pengecualian anggota ke-5: wajib memilih role selain PM (UIUX / FE / BE).
                            </p>
                        ` : ''}
                        <select
                            data-action="custom-team-pick-student"
                            class="w-full min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[12.5px] text-[#1E293B]"
                        >
                            <option value="">-- Pilih Mahasiswa (Nama - NIM (Role1/Role2)) --</option>
                            ${studentOptions}
                        </select>
                        <div class="flex flex-col sm:flex-row gap-2">
                            <select
                                data-action="custom-team-pick-role"
                                class="flex-1 min-h-[38px] px-2.5 border border-[#72C384] rounded-[4px] bg-white text-[12.5px] text-[#1E293B]"
                            >
                                <option value="">${isFifthSlot ? '-- Pilih Role Anggota ke-5 (Selain PM) --' : 'Role Otomatis (dari Profil)'}</option>
                                ${roleOptions}
                            </select>
                            <button
                                type="button"
                                data-action="custom-team-add-draft-member"
                                ${!cf.selectedStudentId ? 'disabled' : ''}
                                class="min-h-[38px] px-4 bg-[#EAF6EC] hover:bg-[#D5EEDC] border border-[#308242] text-[#308242] font-semibold text-[12px] rounded-[4px] cursor-pointer disabled:opacity-50"
                            >
                                + Tambah
                            </button>
                        </div>
                    ` : ''}

                    <div class="space-y-1.5 pt-1">
                        ${draftMembers.length > 0 ? draftMembers.map((m, idx) => `
                            <div class="bg-[#C5E9CD] border border-[#72C384] rounded-[4px] px-3 py-1.5 flex items-center justify-between gap-2 text-[12px] text-[#14532D] font-medium">
                                <span class="truncate">${escapeHtml(m.name)} (${escapeHtml(m.nim || '-')}) — <strong>${escapeHtml(m.role_code || 'Auto')}</strong></span>
                                <button type="button" data-action="custom-team-remove-draft-member" data-index="${idx}" class="text-rose-700 font-bold px-1.5 cursor-pointer">×</button>
                            </div>
                        `).join('') : '<p class="text-[11.5px] italic text-[#64748B]">Belum ada anggota dipilih (tim akan dibuat kosong).</p>'}
                    </div>
                </div>
            </div>

            <div class="px-5 py-3.5 border-t border-[#B7E1C1] flex justify-end gap-2 shrink-0 bg-white">
                <button type="button" data-action="close-modal" class="min-h-[38px] px-4 border border-[#72C384] text-[#486284] font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="custom-team-submit"
                    data-scope="${scope}"
                    ${cf.saving ? 'disabled' : ''}
                    class="min-h-[38px] px-5 bg-[#308242] hover:bg-[#256834] text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer disabled:opacity-55"
                >
                    ${cf.saving ? 'Menyimpan...' : 'Buat Tim Custom'}
                </button>
            </div>
        </div>
    `;
}

function renderAuditLogDetailModal(state) {
    const al = state.dosen.auditLogs;
    const item = al.detail;

    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[620px] max-h-[90dvh] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_40px_rgba(48,130,66,0.24)] flex flex-col overflow-hidden animate-modal-in"
        >
            <div class="px-5 py-3.5 border-b border-[#B7E1C1] flex items-center justify-between shrink-0">
                <h2 class="text-[18px] font-bold text-[#486284]">Detail Audit Log</h2>
                <button type="button" data-action="close-modal" class="text-[#64748B] hover:text-[#308242] text-[22px] leading-none px-1 cursor-pointer">&times;</button>
            </div>

            <div class="p-5 space-y-3.5 overflow-y-auto sipad-scroll-green flex-1">
                ${al.detailLoading || !item ? `
                    <div class="py-10 text-center text-[13px] text-[#5F7693]">Memuat detail audit log...</div>
                ` : `
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[12.5px]">
                        <div class="bg-[#F8FCFA] border border-[#B7E1C1] rounded-[6px] p-3">
                            <p class="text-[11px] font-bold text-[#5F7693]">Aktor</p>
                            <p class="font-bold text-[#1E293B] mt-0.5">${escapeHtml(item.actor_name || item.actor_email || '-')}</p>
                            <p class="text-[11.5px] text-[#308242] font-semibold">${escapeHtml(item.actor_role_label || item.actor_role)}</p>
                        </div>
                        <div class="bg-[#F8FCFA] border border-[#B7E1C1] rounded-[6px] p-3">
                            <p class="text-[11px] font-bold text-[#5F7693]">Waktu & Modul</p>
                            <p class="font-semibold text-[#1E293B] mt-0.5">${escapeHtml(formatDateIndo(item.created_at) || '-')}</p>
                            <p class="text-[11.5px] font-mono text-[#486284]">${escapeHtml(item.module)} • ${escapeHtml(item.action)}</p>
                        </div>
                    </div>

                    <div class="bg-[#EAF6EC] border border-[#8DD99D] rounded-[6px] p-3 text-[12.5px] text-[#14532D]">
                        <p class="text-[11px] font-bold uppercase tracking-wider text-[#308242]">Deskripsi</p>
                        <p class="mt-1 font-medium">${escapeHtml(item.description || '-')}</p>
                        ${item.target_user_name ? `<p class="mt-1 text-[11.5px]">Target User: <strong>${escapeHtml(item.target_user_name)}</strong> (${escapeHtml(item.target_user_role_label || item.target_user_role || '-')})</p>` : ''}
                        ${item.ip_address ? `<p class="mt-0.5 text-[11px] text-[#5F7693]">IP Address: ${escapeHtml(item.ip_address)}</p>` : ''}
                    </div>

                    ${(item.old_values || item.new_values) ? `
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px]">
                            <div class="border border-[#E2E8F0] rounded-[6px] p-3 bg-[#F8FAFC]">
                                <p class="font-bold text-[#486284] mb-1">Nilai Sebelumnya</p>
                                <pre class="whitespace-pre-wrap break-all font-mono text-[11px] text-[#334155]">${escapeHtml(item.old_values ? JSON.stringify(item.old_values, null, 2) : '-')}</pre>
                            </div>
                            <div class="border border-[#B7E1C1] rounded-[6px] p-3 bg-[#F3FBF5]">
                                <p class="font-bold text-[#308242] mb-1">Nilai Baru</p>
                                <pre class="whitespace-pre-wrap break-all font-mono text-[11px] text-[#14532D]">${escapeHtml(item.new_values ? JSON.stringify(item.new_values, null, 2) : '-')}</pre>
                            </div>
                        </div>
                    ` : ''}
                `}
            </div>

            <div class="px-5 py-3 border-t border-[#B7E1C1] flex justify-end shrink-0 bg-white">
                <button type="button" data-action="close-modal" class="min-h-[38px] px-5 bg-[#308242] text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                    Tutup
                </button>
            </div>
        </div>
    `;
}

function renderConfirmDeleteSkillModal(modal, state) {
    const busy = Boolean(state.dosen.skillsPage.saving);
    return `
        <div
            data-modal-dialog="true"
            role="dialog"
            aria-modal="true"
            class="w-full max-w-[440px] bg-white border-[2.5px] border-[#308242] rounded-[12px] shadow-[0_14px_38px_rgba(48,130,66,0.22)] p-6 text-center space-y-4 animate-modal-in"
        >
            <h2 class="text-[19px] font-bold text-[#486284]">Hapus Skillset?</h2>
            <p class="text-[13px] text-[#5F7693]">
                Apakah Anda yakin ingin menghapus skillset <strong>${escapeHtml(modal.skillName || '')}</strong>?
            </p>
            <div class="flex items-center justify-center gap-3 pt-1">
                <button type="button" data-action="close-modal" class="min-w-[96px] min-h-[38px] px-4 border border-[#8DD99D] text-[#486284] font-semibold text-[12.5px] rounded-[5px] cursor-pointer">
                    Batal
                </button>
                <button
                    type="button"
                    data-action="skills-confirm-delete"
                    data-skill-id="${modal.skillId}"
                    ${busy ? 'disabled' : ''}
                    class="min-w-[110px] min-h-[38px] px-4 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-[12.5px] rounded-[5px] cursor-pointer disabled:opacity-60"
                >
                    ${busy ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
            </div>
        </div>
    `;
}

export function renderModal(state, opts = {}) {
    if (!state.modal) return '';
    const animate = opts.animate !== false;

    let dialogHtml = '';
    switch (state.modal.type) {
        case 'confirm-profile':
            dialogHtml = renderConfirmProfileModal();
            break;
        case 'alert':
            dialogHtml = renderAlertModal(state.modal);
            break;
        case 'green-alert':
            dialogHtml = renderGreenAlertModal(state.modal);
            break;
        case 'madmin-add':
            dialogHtml = renderMasterAdminAddModal(state);
            break;
        case 'madmin-revoke':
            dialogHtml = renderMasterAdminRevokeModal(state.modal, state);
            break;
        case 'dosen-confirm-autogroup':
            dialogHtml = renderDosenConfirmModal('autogroup', state.dosen.busyAction === 'autogroup');
            break;
        case 'dosen-confirm-lock-all':
            dialogHtml = renderDosenConfirmLockAllModal(state);
            break;
        case 'dosen-confirm-archive':
            dialogHtml = renderDosenConfirmArchiveModal(state.modal, state);
            break;
        case 'dosen-confirm-bypass':
            dialogHtml = renderDosenConfirmModal('bypass', state.dosen.busyAction === 'bypass');
            break;
        case 'dosen-confirm-delete-team':
            dialogHtml = renderDosenDeleteTeamModal(state.modal, state.dosen.busyAction === 'delete-team');
            break;
        case 'dosen-calendar':
            dialogHtml = renderDosenCalendarModal(state);
            break;
        case 'dosen-assign-asprak':
            dialogHtml = renderDosenAssignAsprakModal(state);
            break;
        case 'green-team-detail':
            dialogHtml = renderGreenTeamDetailModal(state.modal, state);
            break;
        case 'green-project-edit':
            dialogHtml = renderGreenProjectEditModal(state.modal, state);
            break;
        case 'confirm-override':
            dialogHtml = renderConfirmOverrideModal(state.modal, state);
            break;
        case 'dosen-archival':
            dialogHtml = renderDosenArchivalModal(state);
            break;
        case 'dosen-skills':
            dialogHtml = renderDosenSkillsModal(state);
            break;
        case 'dosen-terms':
            dialogHtml = renderDosenTermsModal(state);
            break;
        case 'role-congrats':
            dialogHtml = renderRoleCongratsModal(state.modal);
            break;
        case 'team-detail':
            dialogHtml = renderTeamDetailModal(state);
            break;
        case 'asprak-team-detail':
            dialogHtml = renderAsprakTeamDetailModal(state);
            break;
        case 'create-custom-team':
            dialogHtml = renderCreateCustomTeamModal(state.modal, state);
            break;
        case 'audit-log-detail':
            dialogHtml = renderAuditLogDetailModal(state);
            break;
        case 'dosen-confirm-delete-skill':
            dialogHtml = renderConfirmDeleteSkillModal(state.modal, state);
            break;
        case 'confirm-complaint':
            dialogHtml = renderConfirmComplaintModal(state);
            break;
        case 'dev-switcher':
            dialogHtml = renderDevSwitcherModal(state);
            break;
        default:
            return '';
    }

    const renderedDialog = animate
        ? dialogHtml
        : dialogHtml.replace(/\banimate-modal-in\b/g, '');

    return `
        <div
            data-modal-backdrop="true"
            class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-[1px] p-4"
        >
            ${renderedDialog}
        </div>
    `;
}

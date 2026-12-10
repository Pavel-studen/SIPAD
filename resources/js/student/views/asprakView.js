import { flower8Petal, roleIcon, uiIcons } from '../icons.js';
import {
    escapeHtml,
    normalizeRoleCode,
    parseComplaintText,
    roleDisplayTag,
    roleModalSectionTitle,
} from '../utils.js';
import {
    renderGreenComplaintDetail,
    renderGreenComplaintsList,
    renderGreenTeamResults,
    renderTeamAddMemberPanel,
    renderTeamRoleMemberGroups,
} from './greenShared.js';

function renderAsprakMobileTeamDetail(team, complaints, teamManage, roles) {
    const members = Array.isArray(team.members) ? team.members : [];
    const teamComplaints = (complaints || []).filter(
        (c) => Number(c.team_id) === Number(team.id)
    );
    const project = team.project || null;

    const resolveMemberRoleLabel = (userId) => {
        const matched = members.find((m) => Number(m.user_id) === Number(userId));
        return matched?.role ? roleDisplayTag(matched.role.code, matched.role.name) : 'Anggota';
    };

    return `
        <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
            <h1 class="text-[20px] font-bold text-[#486284]">Detail Kelompok ${escapeHtml(team.id)}</h1>

            <div class="space-y-2">
                <h2 class="text-[16px] font-bold text-[#486284]">Informasi Proyek</h2>
                ${project ? `
                    <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-3.5 space-y-1.5 text-[13px] text-[#181C1F]">
                        <p class="font-bold text-[#308242]">${escapeHtml(project.project_name || '-')}</p>
                        <p><span class="font-semibold text-[#486284]">Project Owner:</span> ${escapeHtml(project.owner_display_name || project.owner?.name || '-')}</p>
                        <p><span class="font-semibold text-[#486284]">Mitra:</span> ${escapeHtml(project.project_associate || '-')}</p>
                    </div>
                ` : `
                    <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-3.5 text-[13px] italic text-[#5F7693]">
                        Informasi proyek belum tersedia.
                    </div>
                `}
            </div>

            <h2 class="text-[16px] font-bold text-[#486284]">Anggota kelompok (${members.length}/5)</h2>

            <div class="space-y-2.5">
                ${renderTeamRoleMemberGroups(team, { canManageMembers: true, compact: true })}
                ${renderTeamAddMemberPanel(team, teamManage, roles)}
            </div>

            <hr class="border-t-2 border-[#308242] my-1.5" />

            <div class="space-y-2.5">
                <h2 class="text-[20px] font-bold text-[#486284]">Pengaduan</h2>
                ${teamComplaints.length === 0 ? `
                    <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[12px] px-4 py-6 text-center space-y-2.5">
                        ${flower8Petal('w-12 h-12 mx-auto', 'green')}
                        <p class="text-[14px] font-semibold text-[#486284]">Tidak ada pengaduan</p>
                    </div>
                ` : `
                    <div class="space-y-3">
                        ${teamComplaints.map((c) => {
                            const parsed = parseComplaintText(c.description);
                            const roleTag = resolveMemberRoleLabel(c.reported?.id);
                            return `
                                <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[10px] p-4 space-y-2.5">
                                    <div class="flex items-start justify-between gap-2">
                                        <p class="text-[12.5px] font-bold text-[#181C1F] leading-snug">
                                            ${escapeHtml(roleTag)} - ${escapeHtml(c.reported?.name || '-')} (${escapeHtml(c.reported?.nim || '-')})
                                        </p>
                                        ${c.is_reviewed ? '<span class="shrink-0 text-[10px] font-semibold bg-[#308242] text-white px-2 py-0.5 rounded">Ditinjau</span>' : ''}
                                    </div>
                                    <p class="text-[12.5px] text-[#486284] leading-relaxed line-clamp-3">
                                        ${escapeHtml(parsed.details)}
                                    </p>
                                    <p class="text-[12.5px] font-bold text-[#181C1F]">
                                        ${escapeHtml(parsed.reason)}
                                    </p>
                                    <button
                                        type="button"
                                        data-action="asprak-open-complaint"
                                        data-complaint-id="${c.id}"
                                        class="w-full min-h-[42px] bg-white active:bg-[#D5EEDC] border border-[#308242] text-[#308242] font-semibold text-[13px] rounded-[8px] cursor-pointer"
                                    >
                                        Detail Pengaduan
                                    </button>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `}
            </div>

            <button
                type="button"
                data-action="team-detail-done"
                data-team-id="${team.id}"
                data-scope="asprak"
                ${teamManage?.busy ? 'disabled' : ''}
                class="w-full min-h-[46px] bg-[#308242] active:bg-[#256834] text-white font-semibold text-[14.5px] rounded-[8px] shadow-xs cursor-pointer disabled:opacity-60"
            >
                ${teamManage?.busy ? 'Menyimpan...' : 'Selesai'}
            </button>
        </div>
    `;
}

function renderAsprakDashboard(state) {
    const { loading, loaded, error, teams, complaints, selectedTeamId, mobileSubpage } = state.asprak;

    if (loading && !loaded) {
        return `
            <div class="w-full max-w-[600px] mx-auto relative z-10 py-16 flex flex-col items-center justify-center gap-3">
                <div class="w-9 h-9 rounded-full border-4 border-[#C5E9CD] border-t-[#308242] animate-spin"></div>
                <p class="text-[13px] font-medium text-[#486284]">Memuat daftar tim bimbingan PAD...</p>
            </div>
        `;
    }

    if (error && !loaded) {
        return `
            <div class="w-full max-w-[560px] mx-auto relative z-10 border-[1.5px] border-[#308242] bg-white p-6 text-center space-y-3 rounded-[4px]">
                <p class="text-[14px] font-semibold text-[#486284]">${escapeHtml(error)}</p>
                <button type="button" data-action="retry-tab" class="bg-[#308242] hover:bg-[#256834] text-white text-[13px] font-semibold px-4 py-2 rounded-[5px] cursor-pointer">
                    Muat Ulang
                </button>
            </div>
        `;
    }

    const desktopView = `
        <div class="hidden sm:flex w-full max-w-[640px] mx-auto relative z-10 flex-col items-center">
            <!-- Title Box matching UI_DESKTOP/UI_ASISTEN_PRAKTIKUM/Dashboard & Detail Kelompok.png -->
            <div class="w-full max-w-[540px] border-[1.5px] border-[#308242] bg-white px-5 py-3 text-center mb-7 shadow-[0_2px_10px_rgba(48,130,66,0.05)]">
                <h1 class="text-[32px] font-bold text-[#486284] leading-tight">Selamat Datang</h1>
            </div>

            <!-- Striped Green Teams Table Card -->
            <div class="w-full max-w-[580px] shadow-[0_3px_14px_rgba(48,130,66,0.06)]">
                <div class="border-[1.5px] border-[#308242] border-b-0 bg-white py-3 px-4 flex items-center justify-between gap-2">
                    <h2 class="text-[15.5px] font-bold text-[#486284]">Daftar Tim Bimbingan PAD</h2>
                    <button
                        type="button"
                        data-action="team-open-create-custom"
                        data-scope="asprak"
                        class="px-3 py-1.5 rounded-[4px] bg-[#308242] hover:bg-[#256834] text-white text-[12px] font-semibold cursor-pointer"
                    >
                        + Buat Tim Custom
                    </button>
                </div>

                <div class="border-[1.5px] border-[#308242] max-h-[320px] overflow-y-auto sipad-scroll-green bg-[#C5E9CD]">
                    <div class="bg-[#C5E9CD] sticky top-0 z-10 grid grid-cols-[120px_1fr_84px] px-5 py-2.5 text-[13px] font-bold text-[#143D20] items-center border-b border-[#72C384]">
                        <span class="text-center">Tim</span>
                        <span class="text-center">Project Owner</span>
                        <span class="text-center">Detail</span>
                    </div>

                    ${teams.length === 0 ? `
                        <div class="bg-[#AEE2BA] px-5 py-8 text-center text-[13px] font-medium text-[#181C1F]">
                            Belum ada kelompok PAD yang ditugaskan kepada Anda sebagai pembimbing.
                        </div>
                    ` : teams.map((team, idx) => {
                        const poName = team.project?.owner_display_name || team.project?.owner?.name || 'Belum diatur';
                        return `
                            <div class="${idx % 2 === 0 ? 'bg-[#AEE2BA]' : 'bg-[#C5E9CD]'} grid grid-cols-[120px_1fr_84px] px-5 py-3 items-center gap-2 text-[13px] text-[#181C1F]">
                                <span class="font-medium text-center">Kelompok ${escapeHtml(team.id)}</span>
                                <span class="text-center sm:text-left truncate px-1">${escapeHtml(poName)}</span>
                                <div class="flex justify-center">
                                    <button
                                        type="button"
                                        data-action="asprak-open-team"
                                        data-team-id="${team.id}"
                                        aria-label="Lihat Detail Kelompok ${escapeHtml(team.id)}"
                                        class="w-8 h-8 rounded-[6px] bg-white hover:bg-[#EAF6EC] border border-[#308242]/35 flex items-center justify-center shadow-2xs transition cursor-pointer"
                                    >
                                        ${uiIcons.fileText('w-4 h-4 text-[#308242]')}
                                    </button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        </div>
    `;

    const selectedMobileTeam = mobileSubpage === 'team-detail' && selectedTeamId
        ? teams.find((t) => Number(t.id) === Number(selectedTeamId))
        : null;

    const mobileView = selectedMobileTeam
        ? renderAsprakMobileTeamDetail(selectedMobileTeam, complaints, state.teamManage, state.asprak.roles)
        : `
            <div class="sm:hidden w-full max-w-[440px] mx-auto space-y-4 relative z-10 pb-6">
                <div class="flex items-start justify-between gap-3">
                    <div class="space-y-0.5">
                        <h1 class="text-[24px] font-bold text-[#486284] tracking-tight">Selamat Datang</h1>
                        <p class="text-[14px] font-medium text-[#5F7693]">Asisten Praktikum</p>
                    </div>
                    ${flower8Petal('w-12 h-12 shrink-0', 'green')}
                </div>

                <div class="flex items-center justify-between gap-2">
                    <h2 class="text-[16px] font-bold text-[#486284]">Daftar Tim Bimbingan PAD</h2>
                    <button
                        type="button"
                        data-action="team-open-create-custom"
                        data-scope="asprak"
                        class="px-3 py-1.5 rounded-[6px] bg-[#308242] text-white text-[12px] font-semibold cursor-pointer"
                    >
                        + Tim Custom
                    </button>
                </div>

                ${teams.length === 0 ? `
                    <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[12px] p-6 text-center space-y-2.5">
                        ${flower8Petal('w-12 h-12 mx-auto', 'green')}
                        <p class="text-[13.5px] font-medium text-[#486284]">
                            Belum ada kelompok PAD yang ditugaskan kepada Anda sebagai pembimbing.
                        </p>
                    </div>
                ` : `
                    <div class="space-y-3">
                        ${teams.map((team) => {
                            const poName = team.project?.owner_display_name || team.project?.owner?.name || 'Belum diatur';
                            return `
                                <div class="bg-[#EAF6EC] border border-[#B7E1C1] rounded-[12px] p-4 space-y-3">
                                    <div class="space-y-1">
                                        <p class="text-[16px] font-bold text-[#308242]">Kelompok ${escapeHtml(team.id)}</p>
                                        <p class="text-[11.5px] font-medium text-[#5F7693]">Project Owner</p>
                                        <p class="text-[13.5px] font-medium text-[#486284] leading-snug">${escapeHtml(poName)}</p>
                                    </div>
                                    <button
                                        type="button"
                                        data-action="asprak-open-team"
                                        data-team-id="${team.id}"
                                        class="w-full min-h-[42px] bg-white active:bg-[#D5EEDC] border border-[#308242] text-[#308242] font-semibold text-[13.5px] rounded-[8px] transition cursor-pointer"
                                    >
                                        Detail Kelompok ${escapeHtml(team.id)}
                                    </button>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `}
            </div>
        `;

    return `${desktopView}${mobileView}`;
}

export function renderAsprakView(state) {
    if (state.activeTab === 'asprak-complaints') {
        return renderGreenComplaintsList(
            state.asprak.complaints,
            state.asprak.loading && !state.asprak.loaded,
            'asprak-open-complaint'
        );
    }

    if (state.activeTab === 'asprak-complaint') {
        return renderGreenComplaintDetail(
            state.asprak.detailComplaint,
            state.asprak.detailComplaintLoading,
            {
                backAction: 'asprak-back-complaints',
                reviewAction: 'asprak-review-complaint',
                reviewingId: state.asprak.reviewingId,
            }
        );
    }

    if (state.activeTab === 'asprak-project') {
        return renderGreenTeamResults({
            scope: 'asprak',
            canAssignAsprak: false,
            canCreateCustomTeam: true,
            canManageMembers: true,
            teamManage: state.teamManage,
            roles: state.asprak.roles,
            loading: state.asprak.loading,
            loaded: state.asprak.loaded,
            teams: state.asprak.teams,
            teamPage: state.asprak.teamPage,
            selectedTeamId: state.asprak.selectedTeamId,
            mobileSubpage: state.asprak.mobileSubpage,
            projectForm: state.asprak.projectForm,
            projectSubmitting: state.asprak.projectSubmitting,
            complaints: state.asprak.complaints,
        });
    }

    return renderAsprakDashboard(state);
}

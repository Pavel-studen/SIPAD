import {
    addTeamMember,
    archiveStudents,
    assignTeamSupervisor,
    autoGroupTeams,
    clearStoredToken,
    createCustomTeam,
    createSkill,
    deleteSkill,
    deleteTeam,
    deleteUser,
    devFetchUsers,
    devGenerateToken,
    devSeedSampleData,
    downloadComplaintEvidence,
    exchangeGoogleCallback,
    fetchArchivableStudents,
    fetchAssistants,
    fetchAuditLogDetail,
    fetchAuditLogs,
    fetchAvailableStudents,
    fetchComplaintDetail,
    fetchComplaints,
    fetchEvaluationDetail,
    fetchEvaluations,
    fetchMe,
    fetchMyTeam,
    fetchProfilingConfig,
    fetchRoles,
    fetchSettings,
    fetchTeams,
    fetchTeammates,
    fetchUsers,
    getGoogleRedirect,
    getStoredToken,
    importWhitelistFile,
    initiateLecturer,
    lockAllEvaluations,
    logoutApi,
    overrideStudentRole,
    removeTeamMember,
    resetStudentRole,
    resetTeamGrouping,
    reviewComplaint,
    saveTeamProject,
    setStoredToken,
    setUnauthorizedHandler,
    storeExclusiveTeam,
    storeWhitelistUser,
    submitComplaint,
    submitStudentProfile,
    unarchiveStudents,
    unlockAllEvaluations,
    updateEvaluationNote,
    updateSettings,
    updateSkill,
    updateUserRole,
    uploadStudentAvatar,
    verifyStudentEvaluation,
} from './api.js';
import { resetSessionState, state, subscribe } from './state.js';
import {
    downloadCsvFile,
    escapeHtml,
    formatApiError,
    formatIndoDateRange,
    formatIsoToIndoDate,
    NIM_REGEX,
    normalizeRoleCode,
    parseNimStatus,
    roleDisplayTag,
    roleFullTitle,
} from './utils.js';
import { renderAsprakView } from './views/asprakView.js';
import { renderAuthScreen } from './views/authView.js';
import { renderDashboardView } from './views/dashboardView.js';
import { renderDosenView } from './views/dosenView.js';
import { renderHasilRoleView } from './views/hasilRoleView.js';
import {
    isGreenPortalTab,
    renderBottomNav,
    renderGreenSideGrids,
    renderHeader,
} from './views/layout.js';
import { renderMasterAdminView } from './views/masterAdminView.js';
import { renderModal } from './views/modals.js';
import { renderPengaduanView } from './views/pengaduanView.js';
import { renderPractitionerView } from './views/practitionerView.js';
import { renderProfileView } from './views/profileView.js';

const rootEl = document.getElementById('sipad-app');
const isLocal = Boolean(window.__SIPAD_CONFIG__?.isLocal);
let lastRenderedModalKey = '';

function getModalKey(modal) {
    if (!modal) return '';
    return `${modal.type || ''}:${modal.scope || ''}:${modal.teamId || ''}:${modal.userId || ''}:${modal.skillId || ''}`;
}

const STUDENT_TABS = ['dashboard', 'pilih-peran', 'hasil-role', 'pengaduan'];

const TAB_PATH_MAP = {
    dashboard: '/dashboard',
    'pilih-peran': '/pilih-peran',
    'hasil-role': '/hasil-role',
    pengaduan: '/pengaduan',
    'asprak-dashboard': '/asisten',
    'asprak-project': '/asisten/input-proyek',
    'asprak-complaints': '/asisten/pengaduan',
    'master-admin': '/master-admin',
    'dosen-control': '/dosen/control',
    'dosen-students': '/dosen/mahasiswa',
    'dosen-user': '/dosen/user',
    'dosen-skills': '/dosen/skills',
    'dosen-audit-logs': '/dosen/audit-log',
    'dosen-bypass': '/dosen/bypass',
    'dosen-complaints': '/dosen/pengaduan',
    'dosen-result': '/dosen/result',
    'practitioner-students': '/praktisi/mahasiswa',
    'practitioner-complaints': '/praktisi/pengaduan',
    'practitioner-project': '/praktisi/input-proyek',
    landing: '/landing',
    'access-blocked': '/auth/access-blocked',
};

function resolveHomeTabForUser(user) {
    const role = String(user?.user_role || user?.role || 'student').toLowerCase();
    if (role === 'admin') return 'master-admin';
    if (role === 'lecturer') return 'dosen-control';
    if (role === 'practitioner') return 'practitioner-students';
    if (role === 'assistant') return 'asprak-dashboard';
    return 'dashboard';
}

function isTabAllowedForRole(userRole, tab) {
    const role = String(userRole || 'student').toLowerCase();
    if (tab === 'landing' || tab === 'access-blocked') return true;
    if (STUDENT_TABS.includes(tab)) return role === 'student';
    if (tab === 'master-admin') return role === 'admin';
    if (tab.startsWith('dosen-')) return role === 'lecturer' || role === 'admin';
    if (tab.startsWith('practitioner-')) return role === 'practitioner' || role === 'lecturer' || role === 'admin';
    if (tab.startsWith('asprak-')) return role === 'assistant';
    return false;
}

function getTabFromPath(pathname) {
    if (pathname.includes('/auth/access-blocked')) return 'access-blocked';
    if (pathname === '/login' || pathname === '/landing') return 'landing';
    if (pathname.startsWith('/master-admin/audit-log')) return 'dosen-audit-logs';
    if (pathname.startsWith('/master-admin')) return 'master-admin';
    if (pathname.includes('/dosen/pengaduan/') || pathname.includes('/lecturer/pengaduan/')) return 'dosen-complaint-detail';
    if (pathname.includes('/dosen/pengaduan')) return 'dosen-complaints';
    if (pathname.includes('/dosen/mahasiswa')) return 'dosen-students';
    if (pathname.includes('/dosen/skills') || pathname.includes('/dosen/skillset')) return 'dosen-skills';
    if (pathname.includes('/dosen/audit-log')) return 'dosen-audit-logs';
    if (pathname.includes('/dosen/result') || pathname.includes('/dosen/hasil-pengacakan') || pathname.includes('/lecturer/result')) return 'dosen-result';
    if (pathname.includes('/dosen/bypass') || pathname.includes('/lecturer/bypass')) return 'dosen-bypass';
    if (pathname.includes('/dosen/user') || pathname.includes('/dosen/access') || pathname.includes('/lecturer/access')) return 'dosen-user';
    if (pathname.startsWith('/dosen') || pathname.startsWith('/lecturer')) return 'dosen-control';
    if (pathname.includes('/praktisi/pengaduan/')) return 'practitioner-complaint-detail';
    if (pathname.includes('/praktisi/pengaduan') || pathname.includes('/practitioner/complaint')) return 'practitioner-complaints';
    if (pathname.includes('/praktisi/input-proyek')) return 'practitioner-project';
    if (pathname.startsWith('/praktisi') || pathname.startsWith('/practitioner')) return 'practitioner-students';
    if (pathname.includes('/asisten/input-proyek') || pathname.includes('/asprak/input-proyek')) return 'asprak-project';
    if (pathname.includes('/asisten/pengaduan/') || pathname.includes('/asprak/pengaduan/')) return 'asprak-complaint';
    if (pathname.includes('/asisten/pengaduan') || pathname.includes('/asprak/pengaduan')) return 'asprak-complaints';
    if (pathname.startsWith('/asisten') || pathname.startsWith('/asprak')) return 'asprak-dashboard';
    if (pathname.includes('/dashboard')) return 'dashboard';
    if (pathname.includes('/hasil-role')) return 'hasil-role';
    if (pathname.includes('/pengaduan')) return 'pengaduan';
    if (pathname.includes('/pilih-peran') || pathname.includes('/profile')) return 'pilih-peran';
    return 'home';
}

function syncUrlToTab(tab, replace = false, extraId = null) {
    let targetPath = TAB_PATH_MAP[tab];
    if (tab === 'asprak-complaint' && extraId) {
        targetPath = `/asisten/pengaduan/${extraId}`;
    } else if (tab === 'dosen-complaint-detail' && extraId) {
        targetPath = `/dosen/pengaduan/${extraId}`;
    } else if (tab === 'practitioner-complaint-detail' && extraId) {
        targetPath = `/praktisi/pengaduan/${extraId}`;
    }
    if (!targetPath) return;

    if (window.location.pathname !== targetPath) {
        const method = replace ? 'replaceState' : 'pushState';
        window.history[method]({ tab, complaintId: extraId }, '', targetPath);
    }
}

function renderApp() {
    if (!rootEl) return;

    const isGreen = isGreenPortalTab(state.activeTab);

    if (state.booting) {
        lastRenderedModalKey = '';
        rootEl.innerHTML = `
            <div class="min-h-dvh flex items-center justify-center bg-white">
                <div class="flex flex-col items-center gap-3 text-[#486284]">
                    <div class="w-9 h-9 rounded-full border-4 ${isGreen ? 'border-[#C5E9CD] border-t-[#308242]' : 'border-[#C0DDF9] border-t-[#0773DF]'} animate-spin"></div>
                    <span class="text-sm font-semibold tracking-wide">Menyiapkan Portal SIPAD...</span>
                </div>
            </div>
        `;
        return;
    }

    if (!state.user || state.activeTab === 'access-blocked' || state.activeTab === 'landing') {
        lastRenderedModalKey = '';
        rootEl.innerHTML = renderAuthScreen(state);
        return;
    }

    let pageHtml = '';
    if (state.activeTab === 'master-admin') {
        pageHtml = renderMasterAdminView(state);
    } else if (state.activeTab.startsWith('dosen-')) {
        pageHtml = renderDosenView(state);
    } else if (state.activeTab.startsWith('practitioner-')) {
        pageHtml = renderPractitionerView(state);
    } else if (state.activeTab.startsWith('asprak-')) {
        pageHtml = renderAsprakView(state);
    } else if (state.activeTab === 'dashboard') {
        pageHtml = renderDashboardView(state);
    } else if (state.activeTab === 'hasil-role') {
        pageHtml = renderHasilRoleView(state);
    } else if (state.activeTab === 'pengaduan') {
        pageHtml = renderPengaduanView(state);
    } else {
        pageHtml = renderProfileView(state);
    }

    const bottomNavHtml = renderBottomNav(state.activeTab, state.user);
    const hasBottomDock = bottomNavHtml !== '';
    const isSplitDirectory =
        (state.activeTab === 'practitioner-students' && Boolean(state.practitioner.selectedUserId)) ||
        (state.activeTab === 'dosen-students' && Boolean(state.dosen.selectedStudentId));
    const paddingClasses = isSplitDirectory
        ? `px-4 sm:px-8 lg:px-10 xl:px-14 pt-5 sm:pt-9 ${hasBottomDock ? 'pb-28 sm:pb-4' : 'pb-10'}`
        : isGreen
            ? `px-4 sm:px-14 md:px-20 lg:px-28 xl:px-40 pt-5 sm:pt-9 ${hasBottomDock ? 'pb-28 sm:pb-4' : 'pb-10'}`
            : `px-4 sm:px-20 md:px-24 lg:px-28 xl:px-36 pt-6 sm:pt-9 ${hasBottomDock ? 'pb-24 sm:pb-4' : 'pb-10'}`;

    const roleTitleMap = {
        'master-admin': 'SIPAD — Master Admin',
        'dosen-control': 'SIPAD — Monitoring Dosen',
        'dosen-students': 'SIPAD — Detail Mahasiswa',
        'dosen-user': 'SIPAD — Manajemen Stakeholder',
        'dosen-skills': 'SIPAD — Kelola Skillset Peran',
        'dosen-audit-logs': 'SIPAD — Audit Log Aktivitas',
        'dosen-bypass': 'SIPAD — Tim Khusus GEMASTIK/LIDM',
        'dosen-complaints': 'SIPAD — Daftar Aduan',
        'dosen-complaint-detail': 'SIPAD — Detail Pengaduan',
        'dosen-result': 'SIPAD — Hasil Pengacakan Tim',
        'practitioner-students': 'SIPAD — Portal Praktisi',
        'practitioner-complaints': 'SIPAD — Daftar Aduan Praktisi',
        'practitioner-complaint-detail': 'SIPAD — Detail Pengaduan',
        'practitioner-project': 'SIPAD — Hasil Pengacakan & Proyek',
        'asprak-dashboard': 'SIPAD — Asisten Praktikum',
        'asprak-project': 'SIPAD — Input Proyek Asprak',
        'asprak-complaints': 'SIPAD — Daftar Aduan Asprak',
        'asprak-complaint': 'SIPAD — Detail Pengaduan Asprak',
    };
    if (roleTitleMap[state.activeTab]) {
        document.title = roleTitleMap[state.activeTab];
    } else {
        document.title = 'SIPAD — Portal Mahasiswa';
    }

    const bgDecorHtml = isGreen ? renderGreenSideGrids() : '';
    const modalKey = getModalKey(state.modal);
    const shouldAnimateModal = Boolean(modalKey) && modalKey !== lastRenderedModalKey;
    let prevModalScrollTop = null;
    if (modalKey && !shouldAnimateModal) {
        const prevScrollEl = rootEl.querySelector('[data-modal-dialog="true"] .overflow-y-auto');
        if (prevScrollEl) {
            prevModalScrollTop = prevScrollEl.scrollTop;
        }
    }

    rootEl.innerHTML = `
        ${renderHeader(state)}

        <main class="flex-1 relative flex flex-col justify-between">
            ${bgDecorHtml}

            <section class="flex-1 w-full ${paddingClasses} flex flex-col justify-center">
                ${pageHtml}
            </section>

            ${bottomNavHtml}
        </main>

        ${renderModal(state, { animate: shouldAnimateModal })}
    `;

    lastRenderedModalKey = modalKey;
    if (prevModalScrollTop !== null) {
        const nextScrollEl = rootEl.querySelector('[data-modal-dialog="true"] .overflow-y-auto');
        if (nextScrollEl) {
            nextScrollEl.scrollTop = prevModalScrollTop;
        }
    }
}

subscribe(renderApp);

async function loadDevUsersIfLocal() {
    if (!isLocal) return;
    try {
        const res = await devFetchUsers();
        state.dev.users = Array.isArray(res?.data) ? res.data : [];
        renderApp();
    } catch {
        // Ignore if dev routes are disabled
    }
}

async function loadProfiling(force = false) {
    if (state.profiling.loading || (state.profiling.loaded && !force)) return;
    state.profiling.loading = true;
    state.profiling.error = '';
    renderApp();

    try {
        const res = await fetchProfilingConfig();
        const data = res?.data || {};
        state.profiling.config = data.config || state.profiling.config;
        state.profiling.roles = Array.isArray(data.roles) ? data.roles : [];

        const current = data.current_profile;
        state.profiling.form.name = state.user?.name || '';
        state.profiling.form.email = state.user?.email || '';
        state.profiling.form.nim = current?.nim || state.user?.student_profile?.nim || '';
        state.profiling.form.role_1_id = current?.role_1_id ?? null;
        state.profiling.form.role_2_id = state.profiling.config.is_bypass ? null : (current?.role_2_id ?? null);
        state.profiling.form.portfolio_link = current?.portfolio_link || '';
        state.profiling.form.skill_ids = new Set((current?.selected_skill_ids || []).map(Number));
        state.profiling.loaded = true;
    } catch (error) {
        state.profiling.error = formatApiError(error, 'Gagal memuat konfigurasi profiling mahasiswa.');
    } finally {
        state.profiling.loading = false;
        renderApp();
    }
}

async function loadMyTeam(force = false) {
    if (state.myTeam.loading || (state.myTeam.loaded && !force)) return;
    state.myTeam.loading = true;
    state.myTeam.error = '';
    renderApp();

    try {
        const res = await fetchMyTeam();
        state.myTeam.data = res?.data || null;
        state.myTeam.loaded = true;
    } catch (error) {
        state.myTeam.error = formatApiError(error, 'Gagal memuat informasi Role dan Tim PAD.');
    } finally {
        state.myTeam.loading = false;
        renderApp();
    }
}

async function loadComplaintContext(force = false) {
    if (state.complaint.loading || (state.complaint.loaded && !force)) return;
    state.complaint.loading = true;
    state.complaint.teammatesError = '';
    renderApp();

    try {
        const [matesRes, historyRes] = await Promise.allSettled([
            fetchTeammates(),
            fetchComplaints(),
        ]);

        if (matesRes.status === 'fulfilled') {
            state.complaint.teammates = matesRes.value?.data?.teammates || [];
            state.complaint.teammatesError = '';
        } else {
            state.complaint.teammates = [];
            state.complaint.teammatesError = formatApiError(
                matesRes.reason,
                'Anda belum terdaftar dalam kelompok sehingga belum dapat membuat pengaduan.'
            );
        }

        if (historyRes.status === 'fulfilled') {
            state.complaint.history = Array.isArray(historyRes.value?.data) ? historyRes.value.data : [];
        }

        state.complaint.loaded = true;
    } finally {
        state.complaint.loading = false;
        renderApp();
    }
}

async function loadAsprakData(force = false, silent = false) {
    if (state.asprak.loading || (state.asprak.loaded && !force)) return;
    if (!silent) {
        state.asprak.loading = true;
        state.asprak.error = '';
        renderApp();
    }

    try {
        const [teamsRes, complaintsRes, rolesRes] = await Promise.allSettled([
            fetchTeams(),
            fetchComplaints(),
            fetchRoles(),
        ]);

        if (teamsRes.status === 'fulfilled') {
            state.asprak.teams = Array.isArray(teamsRes.value?.data) ? teamsRes.value.data : [];
        } else {
            state.asprak.error = formatApiError(teamsRes.reason, 'Gagal memuat daftar tim bimbingan PAD.');
        }

        if (complaintsRes.status === 'fulfilled') {
            state.asprak.complaints = Array.isArray(complaintsRes.value?.data) ? complaintsRes.value.data : [];
        }

        if (rolesRes.status === 'fulfilled') {
            state.asprak.roles = Array.isArray(rolesRes.value?.data) ? rolesRes.value.data : [];
        }

        if (!state.asprak.projectForm.team_id && state.asprak.teams.length > 0) {
            prefillAsprakProjectForm(state.asprak.teams[0].id);
        }

        state.asprak.loaded = true;
    } finally {
        state.asprak.loading = false;
        renderApp();
    }
}

async function loadAsprakComplaintById(complaintId) {
    state.asprak.detailComplaintLoading = true;
    state.asprak.detailComplaint = null;
    renderApp();

    try {
        const res = await fetchComplaintDetail(complaintId);
        state.asprak.detailComplaint = res?.data || null;
    } catch {
        state.asprak.detailComplaint = null;
    } finally {
        state.asprak.detailComplaintLoading = false;
        renderApp();
    }
}

function prefillAsprakProjectForm(teamId) {
    const team = state.asprak.teams.find((t) => Number(t.id) === Number(teamId));
    if (!team) {
        state.asprak.projectForm = {
            team_id: teamId ? Number(teamId) : null,
            project_name: '',
            project_owner_name: '',
            project_associate: '',
        };
        return;
    }

    state.asprak.projectForm = {
        team_id: Number(team.id),
        project_name: team.project?.project_name || '',
        project_owner_name: team.project?.owner_display_name || team.project?.owner?.name || '',
        project_associate: team.project?.project_associate || '',
    };
}

async function loadMasterAdminData(force = false) {
    if (state.masterAdmin.loading || (state.masterAdmin.loaded && !force)) return;
    state.masterAdmin.loading = true;
    state.masterAdmin.error = '';
    renderApp();

    try {
        const res = await fetchUsers({ all: true });
        const allUsers = Array.isArray(res?.data) ? res.data : [];
        state.masterAdmin.lecturers = allUsers.filter(
            (u) => u.user_role === 'lecturer' || u.user_role === 'admin'
        );
        state.masterAdmin.loaded = true;
    } catch (error) {
        state.masterAdmin.error = formatApiError(error, 'Gagal memuat daftar Dosen Admin.');
    } finally {
        state.masterAdmin.loading = false;
        renderApp();
    }
}

function prefillGreenProjectForm(targetFormObj, teams, teamId) {
    const team = teams.find((t) => Number(t.id) === Number(teamId));
    if (!team) {
        targetFormObj.team_id = teamId ? Number(teamId) : null;
        targetFormObj.project_name = '';
        targetFormObj.project_owner_name = '';
        targetFormObj.project_associate = '';
        return;
    }
    targetFormObj.team_id = Number(team.id);
    targetFormObj.project_name = team.project?.project_name || '';
    targetFormObj.project_owner_name = team.project?.owner_display_name || team.project?.owner?.name || '';
    targetFormObj.project_associate = team.project?.project_associate || '';
}

async function loadPractitionerData(force = false, silent = false) {
    if (state.practitioner.loading || (state.practitioner.loaded && !force)) return;
    if (!silent) {
        state.practitioner.loading = true;
        state.practitioner.error = '';
        renderApp();
    }

    try {
        const [evalRes, rolesRes, complaintsRes, teamsRes] = await Promise.allSettled([
            fetchEvaluations({
                search: state.practitioner.search || undefined,
                page: state.practitioner.page || 1,
                per_page: 6,
            }),
            fetchRoles(),
            fetchComplaints(),
            fetchTeams(),
        ]);

        if (evalRes.status === 'fulfilled') {
            state.practitioner.students = Array.isArray(evalRes.value?.data) ? evalRes.value.data : [];
            state.practitioner.meta = evalRes.value?.meta || { current_page: 1, last_page: 1, per_page: 6, total: state.practitioner.students.length };
        } else {
            state.practitioner.error = formatApiError(evalRes.reason, 'Gagal memuat data mahasiswa.');
        }

        if (rolesRes.status === 'fulfilled') {
            state.practitioner.roles = Array.isArray(rolesRes.value?.data) ? rolesRes.value.data : [];
        }
        if (complaintsRes.status === 'fulfilled') {
            state.practitioner.complaints = Array.isArray(complaintsRes.value?.data) ? complaintsRes.value.data : [];
        }
        if (teamsRes.status === 'fulfilled') {
            state.practitioner.teams = Array.isArray(teamsRes.value?.data) ? teamsRes.value.data : [];
            if (!state.practitioner.projectForm.team_id && state.practitioner.teams.length > 0) {
                prefillGreenProjectForm(state.practitioner.projectForm, state.practitioner.teams, state.practitioner.teams[0].id);
            }
        }

        state.practitioner.loaded = true;
    } finally {
        state.practitioner.loading = false;
        renderApp();
    }
}

async function loadPractitionerStudentDetail(userId) {
    state.practitioner.selectedUserId = Number(userId);
    state.practitioner.detailLoading = true;
    state.practitioner.detail = null;
    state.practitioner.openRoleDropdown = null;
    renderApp();

    try {
        const res = await fetchEvaluationDetail(userId);
        const detail = res?.data || null;
        state.practitioner.detail = detail;
        if (detail) {
            const evalData = detail.evaluation || {};
            const st = detail.student || {};
            state.practitioner.noteDraft = evalData.evaluation_note || '';
            state.practitioner.overrideEnabled = Boolean(evalData.is_overridden);
            state.practitioner.overrideRole1Id = evalData.final_role_id || st.role_1?.id || state.practitioner.roles[0]?.id || null;
            state.practitioner.overrideRole2Id = st.role_2?.id || null;
        }
    } catch (error) {
        state.practitioner.selectedUserId = null;
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Memuat Detail',
            subtitle: formatApiError(error, 'Data skillset mahasiswa tidak dapat diambil.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.practitioner.detailLoading = false;
        renderApp();
    }
}

async function loadPractitionerComplaintById(complaintId) {
    state.practitioner.detailComplaintLoading = true;
    state.practitioner.detailComplaint = null;
    renderApp();
    try {
        const res = await fetchComplaintDetail(complaintId);
        state.practitioner.detailComplaint = res?.data || null;
    } catch {
        state.practitioner.detailComplaint = null;
    } finally {
        state.practitioner.detailComplaintLoading = false;
        renderApp();
    }
}

async function loadDosenUsersOnly(silent = false) {
    try {
        const usersRes = await fetchUsers({
            search: state.dosen.userSearch || undefined,
            user_role: state.dosen.userRoleFilter || undefined,
            page: state.dosen.userPage || 1,
            per_page: 6,
        });
        state.dosen.users = Array.isArray(usersRes?.data) ? usersRes.data : [];
        state.dosen.usersMeta = usersRes?.meta || { current_page: 1, last_page: 1, per_page: 6, total: state.dosen.users.length };
    } catch (error) {
        if (!silent) {
            state.dosen.error = formatApiError(error, 'Gagal memuat daftar user.');
        }
    } finally {
        renderApp();
    }
}

async function loadDosenStudentsOnly(silent = false) {
    try {
        const res = await fetchEvaluations({
            search: state.dosen.studentSearch || undefined,
            page: state.dosen.studentPage || 1,
            per_page: 9,
        });
        state.dosen.students = Array.isArray(res?.data) ? res.data : [];
        state.dosen.studentsMeta = res?.meta || {
            current_page: 1,
            last_page: 1,
            per_page: 9,
            total: state.dosen.students.length,
        };
    } catch (error) {
        if (!silent) {
            state.dosen.error = formatApiError(error, 'Gagal memuat daftar mahasiswa.');
        }
    } finally {
        renderApp();
    }
}

async function loadDosenStudentDetail(userId) {
    state.dosen.selectedStudentId = Number(userId);
    state.dosen.studentDetailLoading = true;
    state.dosen.studentDetail = null;
    state.dosen.openRoleDropdown = null;
    renderApp();

    try {
        const res = await fetchEvaluationDetail(userId);
        const detail = res?.data || null;
        state.dosen.studentDetail = detail;
        if (detail) {
            const evalData = detail.evaluation || {};
            const st = detail.student || {};
            state.dosen.noteDraft = evalData.evaluation_note || '';
            state.dosen.overrideEnabled = Boolean(evalData.is_overridden);
            state.dosen.overrideRole1Id = evalData.final_role_id || st.role_1?.id || state.dosen.roles[0]?.id || null;
            state.dosen.overrideRole2Id = st.role_2?.id || null;
        }
    } catch (error) {
        state.dosen.selectedStudentId = null;
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Memuat Detail',
            subtitle: formatApiError(error, 'Data skillset mahasiswa tidak dapat diambil.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.studentDetailLoading = false;
        renderApp();
    }
}

async function loadDosenData(force = false, silent = false) {
    if (state.dosen.loading || (state.dosen.loaded && !force)) return;
    if (!silent) {
        state.dosen.loading = true;
        state.dosen.error = '';
        renderApp();
    }

    try {
        const [settingsRes, rolesRes, evalAllRes, studentsPagedRes, usersRes, allStudentsRes, teamsRes, assistantsRes, complaintsRes] = await Promise.allSettled([
            fetchSettings(),
            fetchRoles(),
            fetchEvaluations({ per_page: 'all' }),
            fetchEvaluations({
                search: state.dosen.studentSearch || undefined,
                page: state.dosen.studentPage || 1,
                per_page: 9,
            }),
            fetchUsers({
                search: state.dosen.userSearch || undefined,
                user_role: state.dosen.userRoleFilter || undefined,
                page: state.dosen.userPage || 1,
                per_page: 6,
            }),
            fetchUsers({ user_role: 'student', all: true }),
            fetchTeams(),
            fetchAssistants(),
            fetchComplaints(),
        ]);

        if (settingsRes.status === 'fulfilled') {
            state.dosen.settings = settingsRes.value?.data || null;
        }
        if (rolesRes.status === 'fulfilled') {
            state.dosen.roles = Array.isArray(rolesRes.value?.data) ? rolesRes.value.data : [];
        }
        if (evalAllRes.status === 'fulfilled') {
            state.dosen.evaluationsAll = Array.isArray(evalAllRes.value?.data) ? evalAllRes.value.data : [];
        } else {
            state.dosen.error = formatApiError(evalAllRes.reason, 'Gagal memuat data monitoring.');
        }
        if (studentsPagedRes.status === 'fulfilled') {
            state.dosen.students = Array.isArray(studentsPagedRes.value?.data) ? studentsPagedRes.value.data : [];
            state.dosen.studentsMeta = studentsPagedRes.value?.meta || {
                current_page: 1,
                last_page: 1,
                per_page: 9,
                total: state.dosen.students.length,
            };
        }
        if (usersRes.status === 'fulfilled') {
            state.dosen.users = Array.isArray(usersRes.value?.data) ? usersRes.value.data : [];
            state.dosen.usersMeta = usersRes.value?.meta || { current_page: 1, last_page: 1, per_page: 6, total: state.dosen.users.length };
        }
        if (allStudentsRes.status === 'fulfilled') {
            state.dosen.allStudents = Array.isArray(allStudentsRes.value?.data) ? allStudentsRes.value.data : [];
        }
        if (teamsRes.status === 'fulfilled') {
            state.dosen.teams = Array.isArray(teamsRes.value?.data) ? teamsRes.value.data : [];
            if (!state.dosen.projectForm.team_id && state.dosen.teams.length > 0) {
                prefillGreenProjectForm(state.dosen.projectForm, state.dosen.teams, state.dosen.teams[0].id);
            }
        }
        if (assistantsRes.status === 'fulfilled') {
            state.dosen.assistants = Array.isArray(assistantsRes.value?.data) ? assistantsRes.value.data : [];
        }
        if (complaintsRes.status === 'fulfilled') {
            state.dosen.complaints = Array.isArray(complaintsRes.value?.data) ? complaintsRes.value.data : [];
        }

        state.dosen.loaded = true;
    } finally {
        state.dosen.loading = false;
        renderApp();
    }
}

async function loadDosenComplaintById(complaintId) {
    state.dosen.detailComplaintLoading = true;
    state.dosen.detailComplaint = null;
    renderApp();
    try {
        const res = await fetchComplaintDetail(complaintId);
        state.dosen.detailComplaint = res?.data || null;
    } catch {
        state.dosen.detailComplaint = null;
    } finally {
        state.dosen.detailComplaintLoading = false;
        renderApp();
    }
}

async function loadActiveTabData(force = false) {
    if (!state.user) return;
    if (state.activeTab === 'master-admin') {
        await loadMasterAdminData(force);
    } else if (state.activeTab === 'practitioner-students' || state.activeTab === 'practitioner-complaints' || state.activeTab === 'practitioner-project') {
        await loadPractitionerData(force);
    } else if (state.activeTab === 'practitioner-complaint-detail') {
        await loadPractitionerData(force);
        const targetId = state.practitioner.detailComplaint?.id || state.initialComplaintId;
        if (targetId) await loadPractitionerComplaintById(targetId);
    } else if (state.activeTab === 'dosen-control' || state.activeTab === 'dosen-students' || state.activeTab === 'dosen-user' || state.activeTab === 'dosen-skills' || state.activeTab === 'dosen-bypass' || state.activeTab === 'dosen-complaints' || state.activeTab === 'dosen-result') {
        await loadDosenData(force);
    } else if (state.activeTab === 'dosen-audit-logs') {
        await loadAuditLogs(force);
    } else if (state.activeTab === 'dosen-complaint-detail') {
        await loadDosenData(force);
        const targetId = state.dosen.detailComplaint?.id || state.initialComplaintId;
        if (targetId) await loadDosenComplaintById(targetId);
    } else if (state.activeTab === 'asprak-dashboard' || state.activeTab === 'asprak-project' || state.activeTab === 'asprak-complaints') {
        await loadAsprakData(force);
    } else if (state.activeTab === 'asprak-complaint') {
        await loadAsprakData(force);
        const targetId = state.asprak.detailComplaint?.id || state.initialComplaintId;
        if (targetId) {
            await loadAsprakComplaintById(targetId);
        }
    } else if (state.activeTab === 'dashboard' || state.activeTab === 'hasil-role') {
        await loadMyTeam(force);
    } else if (state.activeTab === 'pengaduan') {
        await loadComplaintContext(force);
    } else if (state.activeTab === 'pilih-peran') {
        await loadProfiling(force);
    }
}

async function navigateToTab(tab, pushHistory = true, extraId = null) {
    if (state.user) {
        const userRole = String(state.user.user_role || state.user.role || 'student').toLowerCase();
        if (!isTabAllowedForRole(userRole, tab)) {
            tab = resolveHomeTabForUser(state.user);
            extraId = null;
        }
    }

    state.activeTab = tab;
    state.profileDropdownOpen = false;
    state.profiling.openRoleDropdown = null;
    state.complaint.dropdownOpen = false;
    state.practitioner.openRoleDropdown = null;
    state.dosen.openRoleDropdown = null;
    state.masterAdmin.mobileSubpage = null;
    state.dosen.mobileSubpage = null;
    state.practitioner.teamSubpage = null;
    state.asprak.mobileSubpage = null;
    state.asprak.selectedTeamId = null;
    state.myTeam.mobileDetailOpen = false;
    if (pushHistory) {
        syncUrlToTab(tab, false, extraId);
    }
    renderApp();
    await loadActiveTabData();
}

async function hydrateAuthenticatedSession(token) {
    setStoredToken(token);
    state.token = token;

    const meRes = await fetchMe();
    state.user = meRes?.data || null;
    if (!state.user) {
        throw new Error('Profil pengguna tidak ditemukan.');
    }

    const userRole = String(state.user.user_role || state.user.role || 'student').toLowerCase();

    if (state.activeTab === 'home' || state.activeTab === 'landing' || state.activeTab === 'access-blocked') {
        state.activeTab = resolveHomeTabForUser(state.user);
    } else if (!isTabAllowedForRole(userRole, state.activeTab)) {
        state.activeTab = resolveHomeTabForUser(state.user);
    }

    syncUrlToTab(state.activeTab, true, state.initialComplaintId);

    if (userRole === 'admin' || userRole === 'lecturer' || userRole === 'practitioner' || userRole === 'assistant') {
        await loadActiveTabData(true);
        return;
    }

    await Promise.allSettled([
        loadProfiling(true),
        loadMyTeam(true),
        state.activeTab === 'pengaduan' ? loadComplaintContext(true) : Promise.resolve(),
    ]);
}

async function boot() {
    setUnauthorizedHandler(() => {
        resetSessionState();
        state.modal = null;
        state.activeTab = 'landing';
        renderApp();
        loadDevUsersIfLocal();
    });

    try {
        const params = new URLSearchParams(window.location.search);
        const oauthCode = params.get('code');
        if (oauthCode && window.location.pathname === '/auth/sso-return') {
            state.authLoading = true;
            renderApp();
            try {
                const redirectUri = `${window.location.origin}/auth/sso-return`;
                const cbRes = await exchangeGoogleCallback({ code: oauthCode, redirect_uri: redirectUri });
                if (cbRes?.token) {
                    state.activeTab = 'home';
                    await hydrateAuthenticatedSession(cbRes.token);
                    syncUrlToTab(state.activeTab, true);
                    return;
                }
            } catch (error) {
                if (error?.response?.status === 403) {
                    state.accessBlocked = {
                        email: params.get('email') || 'pengguna@gmail.com',
                        message: formatApiError(error, 'Akses ditolak, hanya email @mail.ugm.ac.id yang diizinkan.'),
                    };
                    state.activeTab = 'access-blocked';
                    syncUrlToTab('access-blocked', true);
                    return;
                }
                state.dev.error = formatApiError(error, 'Autentikasi Google SSO gagal.');
            } finally {
                state.authLoading = false;
            }
        }

        const existingToken = getStoredToken();
        if (existingToken && state.activeTab !== 'access-blocked') {
            try {
                await hydrateAuthenticatedSession(existingToken);
                return;
            } catch {
                clearStoredToken();
                resetSessionState();
            }
        }

        if (state.activeTab === 'home') {
            state.activeTab = 'landing';
        }
        await loadDevUsersIfLocal();
    } finally {
        state.booting = false;
        renderApp();
    }
}

function validateBeforeSavingProfile() {
    const { config, form } = state.profiling;
    const missing = [];

    if (!String(form.name || '').trim()) {
        missing.push('Nama lengkap wajib diisi.');
    }

    const nimTrimmed = String(form.nim || '').trim();
    if (!nimTrimmed) {
        missing.push('NIM mahasiswa wajib diisi.');
    } else if (!NIM_REGEX.test(nimTrimmed)) {
        missing.push('Format NIM harus sesuai pola UGM (contoh: 21/471001/SV/19001).');
    }

    if (!form.role_1_id) {
        missing.push('Pilihan Role 1 wajib dipilih.');
    }

    const isRole2Required = Boolean(config.is_role_2_required) && !Boolean(config.is_bypass);
    if (isRole2Required && !form.role_2_id) {
        missing.push('Pilihan Role 2 wajib diisi sesuai ketentuan sistem.');
    }

    if (form.role_1_id && form.role_2_id && Number(form.role_1_id) === Number(form.role_2_id)) {
        missing.push('Role 1 dan Role 2 tidak boleh sama.');
    }

    const portfolioTrimmed = String(form.portfolio_link || '').trim();
    if (portfolioTrimmed) {
        try {
            const parsedUrl = new URL(portfolioTrimmed);
            if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
                missing.push('Format link portofolio tidak valid (gunakan awalan http:// atau https://).');
            }
        } catch {
            missing.push('Format link portofolio tidak valid (gunakan awalan http:// atau https://).');
        }
    }

    if (form.skill_ids.size === 0) {
        missing.push('Pilih minimal satu skillset yang kamu kuasai.');
    }

    return missing;
}

function validateBeforeSendingComplaint() {
    const { form } = state.complaint;
    const missing = [];

    if (!form.reported_id) {
        missing.push('Pilih anggota kelompok yang ingin dilaporkan.');
    }

    const reason = String(form.reason || '').trim();
    const details = String(form.description || '').trim();
    const combinedLength = (reason + details).trim().length;

    if (!reason && !details) {
        missing.push('Alasan atau deskripsi lanjut pengaduan wajib diisi.');
    } else if (combinedLength < 5) {
        missing.push('Uraian alasan/deskripsi pengaduan minimal 5 karakter.');
    }

    if (!form.file) {
        missing.push('Lampirkan file bukti (JPG, JPEG, PNG, atau PDF, maks. 10 MB).');
    }

    if (!form.confirmed) {
        missing.push('Centang pernyataan kebenaran bukti dan alasan pengaduan.');
    }

    return missing;
}

function buildCombinedComplaintDescription() {
    const reason = String(state.complaint.form.reason || '').trim();
    const details = String(state.complaint.form.description || '').trim();
    if (reason && details) {
        return `Alasan: ${reason}\n\n${details}`;
    }
    return reason || details;
}

function updateNimHelperDom(nimValue) {
    const status = parseNimStatus(nimValue);
    const html = status.empty
        ? '<span class="text-[#5F7693]">Format NIM UGM: <span class="font-mono">21/471001/SV/19001</span></span>'
        : status.valid
            ? `<span class="text-[#308242] font-medium">Format NIM valid • Angkatan ${escapeHtml(status.angkatan)}</span>`
            : '<span class="text-amber-600 font-medium">Gunakan format NIM UGM: 21/471001/SV/19001</span>';

    ['nim-status-helper', 'nim-status-helper-mobile'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    });
}

let searchDebounceTimer = null;

function restoreInputFocus(selector, caretStart, caretEnd) {
    const el = document.querySelector(selector);
    if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        el.focus();
        try {
            if (typeof caretStart === 'number') {
                el.setSelectionRange(caretStart, typeof caretEnd === 'number' ? caretEnd : caretStart);
            }
        } catch {
            // Input type search/email might ignore setSelectionRange on some browsers
        }
    }
}

// --- Input Handlers ---
document.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return;

    const field = target.dataset.input;
    if (!field) return;

    if (field === 'profile-name') {
        state.profiling.form.name = target.value;
    } else if (field === 'profile-nim') {
        state.profiling.form.nim = target.value;
        updateNimHelperDom(target.value);
    } else if (field === 'profile-portfolio') {
        state.profiling.form.portfolio_link = target.value;
    } else if (field === 'complaint-reason') {
        state.complaint.form.reason = target.value;
    } else if (field === 'complaint-description') {
        state.complaint.form.description = target.value;
    } else if (field === 'asprak-project-name') {
        state.asprak.projectForm.project_name = target.value;
    } else if (field === 'asprak-project-owner') {
        state.asprak.projectForm.project_owner_name = target.value;
    } else if (field === 'asprak-project-associate') {
        state.asprak.projectForm.project_associate = target.value;
    } else if (field === 'madmin-name') {
        state.masterAdmin.form.name = target.value;
    } else if (field === 'madmin-email') {
        state.masterAdmin.form.email = target.value;
    } else if (field === 'madmin-nip') {
        state.masterAdmin.form.nip = target.value;
    } else if (field === 'practitioner-note') {
        state.practitioner.noteDraft = target.value;
    } else if (field === 'dosen-note') {
        state.dosen.noteDraft = target.value;
    } else if (field === 'practitioner-project-name') {
        state.practitioner.projectForm.project_name = target.value;
    } else if (field === 'practitioner-project-owner') {
        state.practitioner.projectForm.project_owner_name = target.value;
    } else if (field === 'practitioner-project-associate') {
        state.practitioner.projectForm.project_associate = target.value;
    } else if (field === 'dosen-stakeholder-email') {
        state.dosen.stakeholderForm.email = target.value;
    } else if (field === 'dosen-project-name') {
        state.dosen.projectForm.project_name = target.value;
    } else if (field === 'dosen-project-owner') {
        state.dosen.projectForm.project_owner_name = target.value;
    } else if (field === 'dosen-project-associate') {
        state.dosen.projectForm.project_associate = target.value;
    } else if (field === 'dosen-bypass-name') {
        state.dosen.bypassForm.team_name = target.value;
    } else if (field === 'dosen-bypass-query') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        state.dosen.bypassForm.memberQuery = target.value;
        renderApp();
        restoreInputFocus('[data-input="dosen-bypass-query"]', start, end);
    } else if (field === 'archival-year') {
        state.dosen.archival.year = target.value;
    } else if (field === 'archival-search') {
        state.dosen.archival.search = target.value;
    } else if (field === 'skills-new-name') {
        state.dosen.skillsModal.newSkillName = target.value;
    } else if (field === 'skills-page-new-name') {
        state.dosen.skillsPage.newSkillName = target.value;
    } else if (field === 'skills-edit-name') {
        state.dosen.skillsPage.editingSkillName = target.value;
    } else if (field === 'skills-page-search') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        state.dosen.skillsPage.search = target.value;
        renderApp();
        restoreInputFocus('[data-input="skills-page-search"]', start, end);
    } else if (field === 'custom-team-name') {
        state.teamManage.customForm.name = target.value;
    } else if (field === 'audit-search') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        state.dosen.auditLogs.search = target.value;
        state.dosen.auditLogs.page = 1;
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = window.setTimeout(async () => {
            await loadAuditLogs(true);
            restoreInputFocus('[data-input="audit-search"]', start, end);
        }, 260);
    } else if (field === 'terms-academic-year') {
        state.dosen.termsModal.academicYear = target.value;
    } else if (field === 'terms-text') {
        state.dosen.termsModal.terms = target.value;
    } else if (field === 'dosen-search') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        state.dosen.studentSearch = target.value;
        state.dosen.studentPage = 1;
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = window.setTimeout(async () => {
            await loadDosenStudentsOnly(true);
            restoreInputFocus('[data-input="dosen-search"]', start, end);
        }, 260);
    } else if (field === 'practitioner-search') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        state.practitioner.search = target.value;
        state.practitioner.page = 1;
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = window.setTimeout(async () => {
            await loadPractitionerData(true, true);
            restoreInputFocus('[data-input="practitioner-search"]', start, end);
        }, 260);
    } else if (field === 'dosen-user-search') {
        const start = target.selectionStart;
        const end = target.selectionEnd;
        state.dosen.userSearch = target.value;
        state.dosen.userPage = 1;
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = window.setTimeout(async () => {
            await loadDosenUsersOnly(true);
            restoreInputFocus('[data-input="dosen-user-search"]', start, end);
        }, 260);
    }
});

document.addEventListener('change', async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;

    const action = target.dataset.action;

    if (target instanceof HTMLSelectElement) {
        if (action === 'asprak-select-project-team') {
            prefillAsprakProjectForm(Number(target.value));
            renderApp();
            return;
        }
        if (action === 'practitioner-select-project-team') {
            prefillGreenProjectForm(state.practitioner.projectForm, state.practitioner.teams, Number(target.value));
            renderApp();
            return;
        }
        if (action === 'dosen-select-project-team') {
            prefillGreenProjectForm(state.dosen.projectForm, state.dosen.teams, Number(target.value));
            renderApp();
            return;
        }
        if (action === 'dosen-stakeholder-role') {
            state.dosen.stakeholderForm.role = target.value;
            return;
        }
        if (action === 'dosen-user-role-filter') {
            state.dosen.userRoleFilter = target.value;
            state.dosen.userPage = 1;
            await loadDosenUsersOnly();
            return;
        }
        if (action === 'dosen-inline-role') {
            const userId = Number(target.dataset.userId);
            const newRole = target.value;
            try {
                await updateUserRole(userId, newRole);
                await loadDosenData(true);
                await loadDevUsersIfLocal();
            } catch (error) {
                state.modal = {
                    type: 'green-alert',
                    title: 'Gagal Mengubah Peran',
                    subtitle: formatApiError(error, 'Peran user tidak dapat diperbarui.'),
                    buttonLabel: 'Oke',
                };
                await loadDosenUsersOnly(true);
            }
            return;
        }
        if (action === 'dosen-bypass-category') {
            state.dosen.bypassForm.category = target.value;
            return;
        }
        if (action === 'dosen-calendar-month' && state.dosen.calendarModal) {
            state.dosen.calendarModal.viewMonth = Number(target.value);
            renderApp();
            return;
        }
        if (action === 'dosen-calendar-year' && state.dosen.calendarModal) {
            state.dosen.calendarModal.viewYear = Number(target.value);
            renderApp();
            return;
        }
        if (action === 'dosen-assign-pick-assistant') {
            state.dosen.assignModal.assistantId = Number(target.value) || null;
            renderApp();
            return;
        }
        if (action === 'dosen-assign-pick-team') {
            state.dosen.assignModal.teamId = Number(target.value) || null;
            renderApp();
            return;
        }
        if (action === 'skills-edit-role') {
            state.dosen.skillsPage.editingRoleId = Number(target.value) || null;
            return;
        }
        if (action === 'audit-filter-role') {
            state.dosen.auditLogs.actorRole = target.value;
            state.dosen.auditLogs.page = 1;
            await loadAuditLogs(true);
            return;
        }
        if (action === 'audit-filter-module') {
            state.dosen.auditLogs.module = target.value;
            state.dosen.auditLogs.page = 1;
            await loadAuditLogs(true);
            return;
        }
        if (action === 'team-pick-available-student') {
            state.teamManage.selectedStudentId = target.value;
            renderApp();
            return;
        }
        if (action === 'team-pick-member-role') {
            state.teamManage.selectedRoleId = target.value;
            renderApp();
            return;
        }
        if (action === 'custom-team-supervisor') {
            state.teamManage.customForm.supervisor_id = target.value;
            return;
        }
        if (action === 'custom-team-pick-student') {
            state.teamManage.customForm.selectedStudentId = target.value;
            renderApp();
            return;
        }
        if (action === 'custom-team-pick-role') {
            state.teamManage.customForm.selectedRoleId = target.value;
            renderApp();
            return;
        }
    }

    if (!(target instanceof HTMLInputElement)) return;

    if (action === 'practitioner-toggle-override') {
        state.practitioner.overrideEnabled = Boolean(target.checked);
        if (target.checked && !state.practitioner.detail?.evaluation?.is_overridden) {
            state.practitioner.overrideRole1Id = null;
        } else if (!target.checked && state.practitioner.detail) {
            const evalData = state.practitioner.detail.evaluation || {};
            const st = state.practitioner.detail.student || {};
            state.practitioner.overrideRole1Id = evalData.final_role_id || st.role_1?.id || null;
        }
        state.practitioner.openRoleDropdown = null;
        renderApp();
        return;
    }

    if (action === 'dosen-toggle-override') {
        state.dosen.overrideEnabled = Boolean(target.checked);
        if (target.checked && !state.dosen.studentDetail?.evaluation?.is_overridden) {
            state.dosen.overrideRole1Id = null;
        } else if (!target.checked && state.dosen.studentDetail) {
            const evalData = state.dosen.studentDetail.evaluation || {};
            const st = state.dosen.studentDetail.student || {};
            state.dosen.overrideRole1Id = evalData.final_role_id || st.role_1?.id || null;
        }
        state.dosen.openRoleDropdown = null;
        renderApp();
        return;
    }

    if (action === 'archival-toggle-all') {
        if (target.checked) {
            state.dosen.archival.selectedIds = new Set(
                (state.dosen.archival.list || []).map((s) => Number(s.user_id))
            );
        } else {
            state.dosen.archival.selectedIds = new Set();
        }
        renderApp();
        return;
    }

    if (action === 'archival-toggle-one') {
        const uid = Number(target.dataset.userId);
        if (target.checked) {
            state.dosen.archival.selectedIds.add(uid);
        } else {
            state.dosen.archival.selectedIds.delete(uid);
        }
        renderApp();
        return;
    }

    if (action === 'dosen-toggle-role2') {
        const nextVal = Boolean(target.checked);
        try {
            const res = await updateSettings({ is_role_2_required: nextVal });
            state.dosen.settings = res?.data || state.dosen.settings;
            renderApp();
        } catch (error) {
            state.modal = {
                type: 'green-alert',
                title: 'Gagal Memperbarui Pengaturan',
                subtitle: formatApiError(error, 'Tidak dapat mengubah kewajiban Role Sekunder.'),
                buttonLabel: 'Oke',
            };
            renderApp();
        }
        return;
    }

    if (action === 'dosen-import-csv') {
        const file = target.files?.[0];
        if (!file) return;
        state.dosen.importingCsv = true;
        renderApp();
        try {
            const res = await importWhitelistFile(file);
            await loadDosenData(true);
            await loadDevUsersIfLocal();
            state.modal = {
                type: 'green-alert',
                title: 'Import KRS Berhasil!',
                subtitle: res?.message || `${res?.total_imported || 0} peserta berhasil diimpor.`,
                details: Array.isArray(res?.errors) && res.errors.length > 0 ? res.errors.slice(0, 5) : undefined,
                buttonLabel: 'Oke',
            };
        } catch (error) {
            state.modal = {
                type: 'green-alert',
                title: 'Gagal Mengimpor KRS',
                subtitle: formatApiError(error, 'Pastikan file berformat CSV/XLSX dengan kolom email, nim, name.'),
                buttonLabel: 'Oke',
            };
        } finally {
            target.value = '';
            state.dosen.importingCsv = false;
            renderApp();
        }
        return;
    }

    if (action === 'toggle-skill') {
        const skillId = Number(target.dataset.skillId);
        if (target.checked) {
            state.profiling.form.skill_ids.add(skillId);
        } else {
            state.profiling.form.skill_ids.delete(skillId);
        }
        renderApp();
        return;
    }

    if (action === 'toggle-complaint-confirm') {
        state.complaint.form.confirmed = Boolean(target.checked);
        renderApp();
        return;
    }

    if (action === 'upload-avatar') {
        const file = target.files?.[0];
        if (!file) return;

        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            state.modal = {
                type: 'alert',
                title: 'Format Foto Tidak Didukung',
                subtitle: 'Gunakan gambar berformat JPG, PNG, atau WEBP maksimal 2 MB.',
                buttonLabel: 'Siyapp',
            };
            renderApp();
            return;
        }

        if (file.size > 2 * 1024 * 1024) {
            state.modal = {
                type: 'alert',
                title: 'Ukuran Foto Terlalu Besar',
                subtitle: 'Ukuran foto profil maksimal adalah 2 MB.',
                buttonLabel: 'Siyapp',
            };
            renderApp();
            return;
        }

        state.profiling.avatarPreview = URL.createObjectURL(file);
        state.profiling.avatarUploading = true;
        renderApp();

        try {
            const res = await uploadStudentAvatar(file);
            const newUrl = res?.data?.avatar_link;
            if (newUrl && state.user) {
                state.user.avatar_link = newUrl;
            }
        } catch (error) {
            state.profiling.avatarPreview = '';
            state.modal = {
                type: 'alert',
                title: 'Gagal Unggah Foto',
                subtitle: formatApiError(error, 'Tidak dapat mengunggah foto profil.'),
                buttonLabel: 'Siyapp',
            };
        } finally {
            state.profiling.avatarUploading = false;
            renderApp();
        }
        return;
    }

    if (action === 'select-complaint-file') {
        const file = target.files?.[0];
        if (!file) return;

        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        const allowedExts = ['jpg', 'jpeg', 'png', 'pdf'];
        if (!allowedExts.includes(ext)) {
            state.modal = {
                type: 'alert',
                title: 'Format File Bukti Tidak Valid',
                subtitle: 'Berkas bukti wajib berformat JPG, JPEG, PNG, atau PDF.',
                buttonLabel: 'Siyapp',
            };
            target.value = '';
            renderApp();
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            state.modal = {
                type: 'alert',
                title: 'Ukuran File Terlalu Besar',
                subtitle: 'Ukuran file bukti tidak boleh melebihi 10 MB.',
                buttonLabel: 'Siyapp',
            };
            target.value = '';
            renderApp();
            return;
        }

        state.complaint.form.file = file;
        renderApp();
    }
});

// --- Click Actions ---
document.addEventListener('click', async (event) => {
    const rawTarget = event.target;
    if (!(rawTarget instanceof Element)) return;

    const clickedInsideDropdown = rawTarget.closest('[data-dropdown-panel]') ||
        rawTarget.closest('[data-action="toggle-profile-menu"]') ||
        rawTarget.closest('[data-action="toggle-role-dropdown"]') ||
        rawTarget.closest('[data-action="toggle-teammate-dropdown"]') ||
        rawTarget.closest('[data-action="practitioner-toggle-role-dropdown"]') ||
        rawTarget.closest('[data-action="dosen-toggle-role-dropdown"]');

    if (!clickedInsideDropdown && (state.profileDropdownOpen || state.profiling.openRoleDropdown || state.complaint.dropdownOpen || state.practitioner.openRoleDropdown || state.dosen.openRoleDropdown)) {
        state.profileDropdownOpen = false;
        state.profiling.openRoleDropdown = null;
        state.complaint.dropdownOpen = false;
        state.practitioner.openRoleDropdown = null;
        state.dosen.openRoleDropdown = null;
        renderApp();
    }

    if (rawTarget.dataset?.action === 'practitioner-backdrop-close') {
        state.practitioner.selectedUserId = null;
        state.practitioner.detail = null;
        state.practitioner.openRoleDropdown = null;
        renderApp();
        return;
    }

    if (rawTarget.dataset?.modalBackdrop === 'true') {
        state.modal = null;
        state.teamManage.selectedStudentId = '';
        state.teamManage.selectedRoleId = '';
        renderApp();
        return;
    }

    const actionEl = rawTarget.closest('[data-action]');
    if (!actionEl) return;

    const action = actionEl.dataset.action;

    switch (action) {
        case 'toggle-profile-menu':
            state.profileDropdownOpen = !state.profileDropdownOpen;
            state.profiling.openRoleDropdown = null;
            state.complaint.dropdownOpen = false;
            renderApp();
            break;

        case 'nav-home':
            await navigateToTab(resolveHomeTabForUser(state.user));
            break;

        case 'go-profile':
            state.profiling.step = 'profile';
            await navigateToTab('pilih-peran');
            break;

        case 'nav-tab': {
            const tab = actionEl.dataset.tab || 'dashboard';
            await navigateToTab(tab);
            break;
        }

        case 'retry-tab':
            await loadActiveTabData(true);
            break;

        case 'logout':
            state.profileDropdownOpen = false;
            try {
                await logoutApi();
            } catch {
                // Always clear local token
            }
            clearStoredToken();
            resetSessionState();
            state.modal = null;
            state.activeTab = 'landing';
            syncUrlToTab('landing', true);
            renderApp();
            await loadDevUsersIfLocal();
            break;

        case 'toggle-dev-drawer':
            state.devDrawerOpen = !state.devDrawerOpen;
            renderApp();
            break;

        case 'simulate-403-blocked':
            state.accessBlocked = {
                email: 'hudajawor123@gmail.com',
                message: 'Akses ditolak, hanya email dengan domain @mail.ugm.ac.id yang diizinkan untuk login.',
            };
            state.activeTab = 'access-blocked';
            syncUrlToTab('access-blocked');
            renderApp();
            break;

        case 'back-to-landing':
            state.activeTab = 'landing';
            syncUrlToTab('landing');
            renderApp();
            break;

        case 'sso-login':
            state.authLoading = true;
            state.dev.error = '';
            renderApp();
            try {
                const redirectUri = `${window.location.origin}/auth/sso-return`;
                const res = await getGoogleRedirect(redirectUri);
                if (res?.url) {
                    window.location.href = res.url;
                    return;
                }
            } catch (error) {
                state.dev.error = formatApiError(error, 'Gagal memulai login Google SSO.');
            } finally {
                state.authLoading = false;
                renderApp();
            }
            break;

        case 'open-dev-switcher':
            state.profileDropdownOpen = false;
            state.dev.error = '';
            state.dev.notice = '';
            state.modal = { type: 'dev-switcher' };
            renderApp();
            await loadDevUsersIfLocal();
            break;

        case 'dev-seed':
            state.dev.seeding = true;
            state.dev.error = '';
            state.dev.notice = '';
            renderApp();
            try {
                const res = await devSeedSampleData();
                state.dev.notice = res?.message || 'Data simulasi berhasil dibuat.';
                await loadDevUsersIfLocal();
            } catch (error) {
                state.dev.error = formatApiError(error, 'Gagal mengisi data simulasi.');
            } finally {
                state.dev.seeding = false;
                renderApp();
            }
            break;

        case 'dev-login': {
            const email = actionEl.dataset.email;
            const role = actionEl.dataset.role || 'student';
            await loginViaDevToken(email, role);
            break;
        }

        case 'dev-login-selected': {
            const selectEl = document.getElementById('dev-user-select');
            const value = selectEl?.value || '';
            const [email, role] = value.split('|');
            if (email) {
                await loginViaDevToken(email, role || 'student');
            }
            break;
        }

        // --- Profile & Skillset Actions ---
        case 'toggle-role-dropdown': {
            const slot = Number(actionEl.dataset.slot);
            state.profiling.openRoleDropdown = state.profiling.openRoleDropdown === slot ? null : slot;
            state.profileDropdownOpen = false;
            renderApp();
            break;
        }

        case 'select-role': {
            const slot = Number(actionEl.dataset.slot);
            const roleId = Number(actionEl.dataset.roleId);
            if (slot === 1) {
                state.profiling.form.role_1_id = roleId;
                if (Number(state.profiling.form.role_2_id) === roleId) {
                    state.profiling.form.role_2_id = null;
                }
            } else if (slot === 2 && Number(state.profiling.form.role_1_id) !== roleId) {
                state.profiling.form.role_2_id = roleId;
            }
            state.profiling.openRoleDropdown = null;
            renderApp();
            break;
        }

        case 'clear-role-2':
            state.profiling.form.role_2_id = null;
            state.profiling.activeSkillRoleSlot = 1;
            renderApp();
            break;

        case 'go-skillset':
            if (state.profiling.config.is_registration_open === false) {
                state.modal = {
                    type: 'alert',
                    title: 'Di Luar Jadwal Pendaftaran',
                    subtitle: state.profiling.config.registration_window_message || 'Sistem belum mengizinkan pengisian profiling di luar jadwal pendaftaran.',
                    buttonLabel: 'Siyapp',
                };
                renderApp();
                break;
            }
            if (!state.profiling.form.role_1_id) {
                state.modal = {
                    type: 'alert',
                    title: 'Profile kamu belum lengkap :(',
                    subtitle: 'Lengkapin dulu yuk! Sebelum lanjut ke Skillset Form',
                    details: ['Pilih Role 1 kamu terlebih dahulu.'],
                    buttonLabel: 'Siyapp',
                };
                renderApp();
                break;
            }
            state.profiling.openRoleDropdown = null;
            state.profiling.step = 'skillset';
            state.profiling.activeSkillRoleSlot = 1;
            renderApp();
            break;

        case 'back-to-profile':
            state.profiling.step = 'profile';
            renderApp();
            break;

        case 'switch-skill-role': {
            const slot = Number(actionEl.dataset.slot);
            state.profiling.activeSkillRoleSlot = slot === 2 ? 2 : 1;
            renderApp();
            break;
        }

        case 'clear-role-skills': {
            const roleId = Number(actionEl.dataset.roleId);
            const role = state.profiling.roles.find((r) => Number(r.id) === roleId);
            if (role && Array.isArray(role.skills)) {
                for (const s of role.skills) {
                    state.profiling.form.skill_ids.delete(Number(s.id));
                }
            }
            renderApp();
            break;
        }

        case 'submit-profile-check': {
            if (state.profiling.config.is_registration_open === false) {
                state.modal = {
                    type: 'alert',
                    title: 'Di Luar Jadwal Pendaftaran',
                    subtitle: state.profiling.config.registration_window_message || 'Sistem belum mengizinkan pengisian profiling di luar jadwal pendaftaran.',
                    buttonLabel: 'Siyapp',
                };
                renderApp();
                break;
            }
            const missing = validateBeforeSavingProfile();
            if (missing.length > 0) {
                state.modal = {
                    type: 'alert',
                    title: 'Profile kamu belum lengkap :(',
                    subtitle: 'Lengkapin dulu yuk! Sebelum di simpann',
                    details: missing,
                    buttonLabel: 'Siyapp',
                };
                renderApp();
                break;
            }
            state.modal = { type: 'confirm-profile' };
            renderApp();
            break;
        }

        case 'confirm-save-profile':
            await executeSaveProfile();
            break;

        // --- Hasil Role & Tim Actions ---
        case 'click-role-card': {
            const finalRole = state.myTeam.data?.final_role;
            const roleLabel = roleDisplayTag(finalRole?.code, finalRole?.name);
            if (!state.myTeam.roleCardFlipped) {
                state.myTeam.roleCardFlipped = true;
                renderApp();
                window.setTimeout(() => {
                    if (state.activeTab === 'hasil-role' && state.myTeam.data?.has_team) {
                        state.modal = { type: 'role-congrats', roleLabel };
                        renderApp();
                    }
                }, 520);
            } else {
                state.modal = { type: 'role-congrats', roleLabel };
                renderApp();
            }
            break;
        }

        case 'click-team-card':
            if (!state.myTeam.teamCardFlipped) {
                state.myTeam.teamCardFlipped = true;
                renderApp();
                window.setTimeout(() => {
                    if (state.activeTab === 'hasil-role' && state.myTeam.data?.has_team) {
                        if (window.innerWidth < 640) {
                            state.myTeam.mobileDetailOpen = true;
                        } else {
                            state.modal = { type: 'team-detail' };
                        }
                        renderApp();
                    }
                }, 520);
            } else {
                if (window.innerWidth < 640) {
                    state.myTeam.mobileDetailOpen = true;
                } else {
                    state.modal = { type: 'team-detail' };
                }
                renderApp();
            }
            break;

        case 'open-team-detail-direct':
            if (window.innerWidth < 640) {
                if (state.activeTab !== 'hasil-role') {
                    await navigateToTab('hasil-role');
                }
                state.myTeam.mobileDetailOpen = true;
                renderApp();
            } else {
                state.modal = { type: 'team-detail' };
                renderApp();
            }
            break;

        case 'close-mobile-team-detail':
            state.myTeam.mobileDetailOpen = false;
            renderApp();
            break;

        case 'reset-card-flips':
            state.myTeam.roleCardFlipped = false;
            state.myTeam.teamCardFlipped = false;
            state.myTeam.mobileDetailOpen = false;
            renderApp();
            break;

        // --- Pengaduan Actions ---
        case 'toggle-teammate-dropdown':
            state.complaint.dropdownOpen = !state.complaint.dropdownOpen;
            state.profileDropdownOpen = false;
            renderApp();
            break;

        case 'select-teammate': {
            const userId = Number(actionEl.dataset.userId);
            const mate = state.complaint.teammates.find((m) => Number(m.user_id) === userId);
            if (mate) {
                state.complaint.form.reported_id = mate.user_id;
                state.complaint.form.reported_name = mate.name || mate.email || '';
                state.complaint.form.reported_nim = mate.nim || '';
            }
            state.complaint.dropdownOpen = false;
            renderApp();
            break;
        }

        case 'clear-complaint-file':
            state.complaint.form.file = null;
            renderApp();
            break;

        case 'clear-complaint':
            state.complaint.form = {
                reported_id: null,
                reported_name: '',
                reported_nim: '',
                reason: '',
                file: null,
                description: '',
                confirmed: false,
            };
            renderApp();
            break;

        case 'submit-complaint-check': {
            const missing = validateBeforeSendingComplaint();
            if (missing.length > 0) {
                state.modal = {
                    type: 'alert',
                    title: 'Pengaduan kamu belum lengkap :(',
                    subtitle: 'Lengkapin dulu yuk! Sebelum dikirim',
                    details: missing,
                    buttonLabel: 'Siyapp',
                };
                renderApp();
                break;
            }
            state.modal = { type: 'confirm-complaint' };
            renderApp();
            break;
        }

        case 'confirm-send-complaint':
            await executeSendComplaint();
            break;

        case 'toggle-complaint-history':
            state.complaint.historyOpen = !state.complaint.historyOpen;
            renderApp();
            if (state.complaint.historyOpen && state.complaint.history.length === 0) {
                state.complaint.historyLoading = true;
                renderApp();
                try {
                    const res = await fetchComplaints();
                    state.complaint.history = Array.isArray(res?.data) ? res.data : [];
                } catch {
                    // Ignore silently
                } finally {
                    state.complaint.historyLoading = false;
                    renderApp();
                }
            }
            break;

        case 'download-evidence': {
            const complaintId = Number(actionEl.dataset.complaintId);
            const filename = actionEl.dataset.filename || `bukti_pengaduan_${complaintId}`;
            state.complaint.downloadingId = complaintId;
            renderApp();
            try {
                await downloadComplaintEvidence(complaintId, filename);
            } catch (error) {
                state.modal = {
                    type: 'alert',
                    title: 'Gagal Mengunduh Berkas',
                    subtitle: formatApiError(error, 'Berkas bukti tidak dapat diunduh.'),
                    buttonLabel: 'Tutup',
                };
            } finally {
                state.complaint.downloadingId = null;
                renderApp();
            }
            break;
        }

        // --- Asisten Praktikum Actions ---
        case 'asprak-open-team': {
            const teamId = Number(actionEl.dataset.teamId);
            state.asprak.selectedTeamId = teamId;
            state.teamManage.selectedStudentId = '';
            state.teamManage.selectedRoleId = '';
            if (window.innerWidth < 640) {
                state.asprak.mobileSubpage = 'team-detail';
            } else {
                state.modal = { type: 'asprak-team-detail' };
            }
            renderApp();
            await loadAvailableStudents({ silent: true });
            break;
        }

        case 'asprak-close-mobile-team':
            state.asprak.selectedTeamId = null;
            state.asprak.mobileSubpage = null;
            renderApp();
            break;

        case 'asprak-team-page':
            state.asprak.teamPage = Number(actionEl.dataset.page || 1);
            renderApp();
            break;

        case 'asprak-open-team-detail': {
            const tid = Number(actionEl.dataset.teamId);
            state.asprak.selectedTeamId = tid;
            state.teamManage.selectedStudentId = '';
            state.teamManage.selectedRoleId = '';
            prefillAsprakProjectForm(tid);
            if (window.innerWidth < 640) {
                state.asprak.mobileSubpage = 'detail';
            } else {
                state.modal = { type: 'green-team-detail', scope: 'asprak', teamId: tid };
            }
            renderApp();
            await loadAvailableStudents({ silent: true });
            break;
        }

        case 'asprak-close-team-detail':
            state.asprak.selectedTeamId = null;
            state.asprak.mobileSubpage = null;
            state.modal = null;
            renderApp();
            break;

        case 'asprak-open-project-edit': {
            const tid = Number(actionEl.dataset.teamId || state.asprak.selectedTeamId);
            prefillAsprakProjectForm(tid);
            if (window.innerWidth < 640) {
                state.asprak.selectedTeamId = tid;
                state.asprak.mobileSubpage = 'project-edit';
            } else {
                state.modal = { type: 'green-project-edit', scope: 'asprak', teamId: tid };
            }
            renderApp();
            break;
        }

        case 'asprak-open-complaint': {
            const complaintId = Number(actionEl.dataset.complaintId);
            state.modal = null;
            state.initialComplaintId = complaintId;
            state.activeTab = 'asprak-complaint';
            syncUrlToTab('asprak-complaint', false, complaintId);
            renderApp();
            await loadAsprakComplaintById(complaintId);
            break;
        }

        case 'asprak-review-complaint': {
            const complaintId = Number(actionEl.dataset.complaintId);
            state.asprak.reviewingId = complaintId;
            renderApp();
            try {
                const res = await reviewComplaint(complaintId);
                const updated = res?.data || null;
                if (updated) {
                    state.asprak.detailComplaint = updated;
                    state.asprak.complaints = state.asprak.complaints.map((item) =>
                        Number(item.id) === complaintId ? updated : item
                    );
                }
            } catch (error) {
                state.modal = {
                    type: 'green-alert',
                    title: 'Gagal Menandai Tinjauan',
                    subtitle: formatApiError(error, 'Tidak dapat memperbarui status tinjauan.'),
                    buttonLabel: 'Oke',
                };
            } finally {
                state.asprak.reviewingId = null;
                renderApp();
            }
            break;
        }

        case 'asprak-go-project': {
            const requestedTeamId = actionEl.dataset.teamId ? Number(actionEl.dataset.teamId) : null;
            state.modal = null;
            state.profileDropdownOpen = false;
            await loadAsprakData();
            const fallbackId = requestedTeamId || state.asprak.projectForm.team_id || state.asprak.teams[0]?.id || null;
            prefillAsprakProjectForm(fallbackId);
            state.activeTab = 'asprak-project';
            state.asprak.selectedTeamId = null;
            state.asprak.mobileSubpage = null;
            if (requestedTeamId) {
                state.asprak.selectedTeamId = requestedTeamId;
                if (window.innerWidth < 640) {
                    state.asprak.mobileSubpage = 'detail';
                } else {
                    state.modal = { type: 'green-project-edit', scope: 'asprak', teamId: requestedTeamId };
                }
            }
            syncUrlToTab('asprak-project');
            renderApp();
            break;
        }

        case 'asprak-save-project':
            await executeSaveAsprakProject();
            break;

        case 'asprak-back-dashboard':
            state.modal = null;
            await navigateToTab('asprak-dashboard');
            break;

        case 'asprak-back-complaints':
            state.modal = null;
            await navigateToTab('asprak-complaints');
            break;

        // --- Mobile Navigation & Back Actions ---
        case 'mobile-back': {
            const tab = state.activeTab;
            if (tab === 'pilih-peran') {
                if (state.profiling.step === 'skillset') {
                    state.profiling.step = 'profile';
                    renderApp();
                } else {
                    await navigateToTab('dashboard');
                }
                break;
            }
            if (tab === 'hasil-role') {
                if (state.myTeam.mobileDetailOpen) {
                    state.myTeam.mobileDetailOpen = false;
                    renderApp();
                } else {
                    await navigateToTab('dashboard');
                }
                break;
            }
            if (tab === 'pengaduan') {
                await navigateToTab('dashboard');
                break;
            }
            if (tab === 'asprak-dashboard') {
                state.asprak.mobileSubpage = null;
                state.asprak.selectedTeamId = null;
                renderApp();
                break;
            }
            if (tab === 'asprak-complaint') {
                await navigateToTab('asprak-complaints');
                break;
            }
            if (tab === 'asprak-project') {
                if (state.asprak.mobileSubpage === 'project-edit') {
                    state.asprak.mobileSubpage = 'detail';
                    renderApp();
                } else if (state.asprak.selectedTeamId) {
                    state.asprak.selectedTeamId = null;
                    state.asprak.mobileSubpage = null;
                    renderApp();
                } else {
                    await navigateToTab('asprak-dashboard');
                }
                break;
            }
            if (tab === 'master-admin') {
                state.masterAdmin.mobileSubpage = null;
                state.masterAdmin.revokeTarget = null;
                renderApp();
                break;
            }
            if (tab === 'dosen-control') {
                state.dosen.mobileSubpage = null;
                state.dosen.previewExpanded = false;
                state.dosen.expandedRoleCodes.clear();
                state.dosen.calendarModal = null;
                renderApp();
                break;
            }
            if (tab === 'dosen-students') {
                if (state.dosen.selectedStudentId) {
                    state.dosen.selectedStudentId = null;
                    state.dosen.studentDetail = null;
                    state.dosen.openRoleDropdown = null;
                    renderApp();
                } else {
                    await navigateToTab('dosen-control');
                }
                break;
            }
            if (tab === 'dosen-bypass') {
                if (state.dosen.mobileSubpage) {
                    state.dosen.mobileSubpage = null;
                    state.dosen.deleteTeamTarget = null;
                    renderApp();
                } else {
                    await navigateToTab('dosen-control');
                }
                break;
            }
            if (tab === 'dosen-complaint-detail') {
                await navigateToTab('dosen-complaints');
                break;
            }
            if (tab === 'dosen-user' || tab === 'dosen-complaints') {
                await navigateToTab('dosen-control');
                break;
            }
            if (tab === 'dosen-result') {
                if (state.dosen.mobileSubpage === 'project-edit' || state.dosen.mobileSubpage === 'assign-asprak') {
                    state.dosen.mobileSubpage = 'team-detail';
                    renderApp();
                } else if (state.dosen.selectedTeamId) {
                    state.dosen.selectedTeamId = null;
                    state.dosen.mobileSubpage = null;
                    renderApp();
                } else {
                    await navigateToTab('dosen-control');
                }
                break;
            }
            if (tab === 'practitioner-students') {
                state.practitioner.selectedUserId = null;
                state.practitioner.detail = null;
                state.practitioner.openRoleDropdown = null;
                renderApp();
                break;
            }
            if (tab === 'practitioner-complaint-detail') {
                await navigateToTab('practitioner-complaints');
                break;
            }
            if (tab === 'practitioner-complaints') {
                await navigateToTab('practitioner-students');
                break;
            }
            if (tab === 'practitioner-project') {
                if (state.practitioner.teamSubpage === 'project-edit') {
                    state.practitioner.teamSubpage = 'detail';
                    renderApp();
                } else if (state.practitioner.selectedTeamId) {
                    state.practitioner.selectedTeamId = null;
                    state.practitioner.teamSubpage = null;
                    renderApp();
                } else {
                    await navigateToTab('practitioner-students');
                }
                break;
            }
            break;
        }

        case 'dosen-nav-scroll': {
            const strip = document.getElementById('dosen-mobile-nav-strip');
            if (strip) {
                const dir = Number(actionEl.dataset.dir || 1);
                strip.scrollBy({ left: dir * 130, behavior: 'smooth' });
            }
            break;
        }

        // --- Master Admin Actions ---
        case 'madmin-open-add':
            if (window.innerWidth < 640) {
                state.masterAdmin.mobileSubpage = 'add';
            } else {
                state.modal = { type: 'madmin-add' };
            }
            renderApp();
            break;

        case 'madmin-mobile-cancel-subpage':
            state.masterAdmin.mobileSubpage = null;
            state.masterAdmin.revokeTarget = null;
            renderApp();
            break;

        case 'madmin-submit-add':
            await executeMasterAdminAddLecturer();
            break;

        case 'madmin-confirm-revoke': {
            const uid = Number(actionEl.dataset.userId);
            const uname = actionEl.dataset.userName || '';
            const unip = actionEl.dataset.userNip || '-';
            if (window.innerWidth < 640) {
                state.masterAdmin.revokeTarget = { id: uid, name: uname, nip: unip };
                state.masterAdmin.mobileSubpage = 'revoke';
            } else {
                state.modal = {
                    type: 'madmin-revoke',
                    userId: uid,
                    userName: uname,
                };
            }
            renderApp();
            break;
        }

        case 'madmin-confirm-delete':
            await executeMasterAdminRevoke(Number(actionEl.dataset.userId));
            break;

        // --- Praktisi Industri & Evaluator Actions ---
        case 'practitioner-page': {
            const nextPage = Number(actionEl.dataset.page || 1);
            if (nextPage >= 1 && nextPage !== state.practitioner.page) {
                state.practitioner.page = nextPage;
                await loadPractitionerData(true);
            }
            break;
        }

        case 'practitioner-open-detail':
            await loadPractitionerStudentDetail(Number(actionEl.dataset.userId));
            break;

        case 'practitioner-close-detail':
            state.practitioner.selectedUserId = null;
            state.practitioner.detail = null;
            state.practitioner.openRoleDropdown = null;
            renderApp();
            break;

        case 'practitioner-toggle-role-dropdown': {
            const slot = Number(actionEl.dataset.slot);
            state.practitioner.openRoleDropdown = state.practitioner.openRoleDropdown === slot ? null : slot;
            renderApp();
            break;
        }

        case 'practitioner-pick-override-role': {
            const slot = Number(actionEl.dataset.slot);
            const roleId = Number(actionEl.dataset.roleId);
            if (slot === 1) {
                state.practitioner.overrideRole1Id = roleId;
                if (Number(state.practitioner.overrideRole2Id) === roleId) {
                    state.practitioner.overrideRole2Id = null;
                }
            } else if (slot === 2 && Number(state.practitioner.overrideRole1Id) !== roleId) {
                state.practitioner.overrideRole2Id = roleId;
            }
            state.practitioner.openRoleDropdown = null;
            renderApp();
            break;
        }

        case 'practitioner-save-detail':
            if (state.practitioner.overrideEnabled && !state.practitioner.detail?.evaluation?.is_locked) {
                const st = state.practitioner.detail?.student || {};
                const ev = state.practitioner.detail?.evaluation || {};
                const currentFinalRoleId = ev.final_role_id ? Number(ev.final_role_id) : null;
                const chosenRole1Id = state.practitioner.overrideRole1Id ? Number(state.practitioner.overrideRole1Id) : null;
                const currentRole2Id = st.role_2?.id ? Number(st.role_2.id) : null;
                const chosenRole2Id = state.practitioner.overrideRole2Id ? Number(state.practitioner.overrideRole2Id) : null;
                const role2Changed = chosenRole2Id !== currentRole2Id;

                if (!chosenRole1Id || (currentFinalRoleId !== null && chosenRole1Id === currentFinalRoleId && !role2Changed)) {
                    state.modal = {
                        type: 'green-alert',
                        title: 'Role Baru Belum Dipilih',
                        subtitle: 'Pilih role baru yang berbeda dari final role saat ini sebelum menyimpan override.',
                        buttonLabel: 'Oke',
                    };
                    renderApp();
                    break;
                }
                const prevRole = ev.final_role || st.role_1;
                const recRole = ev.recommended_role;
                const r = state.practitioner.roles.find((rl) => Number(rl.id) === chosenRole1Id);
                const scoreVal = ev.recommended_score ?? ev.score_role_1;
                state.modal = {
                    type: 'confirm-override',
                    scope: 'practitioner',
                    studentName: st.name || st.email || '-',
                    studentNim: st.nim || '-',
                    previousRoleLabel: prevRole ? roleFullTitle(prevRole.code, prevRole.name) : '-',
                    recommendedRoleLabel: recRole ? roleFullTitle(recRole.code, recRole.name) : '-',
                    score: scoreVal !== null && scoreVal !== undefined ? Math.round(Number(scoreVal)) : null,
                    roleLabel: r ? roleFullTitle(r.code, r.name) : 'Peran Terpilih',
                };
                renderApp();
            } else {
                await executePractitionerSaveDetail();
            }
            break;

        case 'practitioner-save-note':
            await executePractitionerSaveNote();
            break;

        case 'practitioner-confirm-override-save':
            state.modal = null;
            await executePractitionerSaveDetail();
            break;

        case 'practitioner-reset-role':
            await executePractitionerResetRole();
            break;

        case 'practitioner-export':
            await executeExportStudentsCsv(state.practitioner.search);
            break;

        case 'practitioner-team-page':
            state.practitioner.teamPage = Number(actionEl.dataset.page || 1);
            renderApp();
            break;

        case 'practitioner-open-team-detail': {
            const tid = Number(actionEl.dataset.teamId);
            state.practitioner.selectedTeamId = tid;
            prefillGreenProjectForm(state.practitioner.projectForm, state.practitioner.teams, tid);
            if (window.innerWidth < 640) {
                state.practitioner.teamSubpage = 'detail';
            } else {
                state.modal = { type: 'green-team-detail', scope: 'practitioner', teamId: tid };
            }
            renderApp();
            break;
        }

        case 'practitioner-close-team-detail':
            state.practitioner.selectedTeamId = null;
            state.practitioner.teamSubpage = null;
            state.modal = null;
            renderApp();
            break;

        case 'practitioner-open-project-edit': {
            const tid = Number(actionEl.dataset.teamId || state.practitioner.selectedTeamId);
            prefillGreenProjectForm(state.practitioner.projectForm, state.practitioner.teams, tid);
            if (window.innerWidth < 640) {
                state.practitioner.selectedTeamId = tid;
                state.practitioner.teamSubpage = 'project-edit';
            } else {
                state.modal = { type: 'green-project-edit', scope: 'practitioner', teamId: tid };
            }
            renderApp();
            break;
        }

        case 'practitioner-open-complaint': {
            const cid = Number(actionEl.dataset.complaintId);
            state.modal = null;
            state.initialComplaintId = cid;
            state.activeTab = 'practitioner-complaint-detail';
            syncUrlToTab('practitioner-complaint-detail', false, cid);
            renderApp();
            await loadPractitionerComplaintById(cid);
            break;
        }

        case 'practitioner-back-complaints':
            await navigateToTab('practitioner-complaints');
            break;

        case 'practitioner-review-complaint':
            await executeStaffReviewComplaint('practitioner', Number(actionEl.dataset.complaintId));
            break;

        case 'practitioner-save-project':
            await executeSaveGreenProject('practitioner');
            break;

        // --- Dosen Pengampu Actions ---
        case 'dosen-toggle-preview':
            state.dosen.previewExpanded = !state.dosen.previewExpanded;
            if (window.innerWidth < 640) {
                state.dosen.mobileSubpage = state.dosen.previewExpanded ? 'preview' : null;
            }
            renderApp();
            break;

        case 'dosen-toggle-role-card': {
            const code = actionEl.dataset.code;
            if (!code) break;
            if (state.dosen.previewExpanded) {
                state.dosen.previewExpanded = false;
                state.dosen.expandedRoleCodes = new Set(['PM', 'UIUX', 'FE', 'BE'].filter((c) => c !== code));
            } else if (state.dosen.expandedRoleCodes.has(code)) {
                state.dosen.expandedRoleCodes.delete(code);
            } else {
                state.dosen.expandedRoleCodes.add(code);
            }
            renderApp();
            break;
        }

        case 'dosen-back-control':
            await navigateToTab('dosen-control');
            break;

        case 'dosen-page': {
            const nextPage = Number(actionEl.dataset.page || 1);
            if (nextPage >= 1 && nextPage !== state.dosen.studentPage) {
                state.dosen.studentPage = nextPage;
                await loadDosenStudentsOnly();
            }
            break;
        }

        case 'dosen-open-detail':
            await loadDosenStudentDetail(Number(actionEl.dataset.userId));
            break;

        case 'dosen-close-detail':
            state.dosen.selectedStudentId = null;
            state.dosen.studentDetail = null;
            state.dosen.openRoleDropdown = null;
            renderApp();
            break;

        case 'dosen-toggle-role-dropdown': {
            const slot = Number(actionEl.dataset.slot);
            state.dosen.openRoleDropdown = state.dosen.openRoleDropdown === slot ? null : slot;
            renderApp();
            break;
        }

        case 'dosen-pick-override-role': {
            const slot = Number(actionEl.dataset.slot);
            const roleId = Number(actionEl.dataset.roleId);
            if (slot === 1) {
                state.dosen.overrideRole1Id = roleId;
                if (Number(state.dosen.overrideRole2Id) === roleId) {
                    state.dosen.overrideRole2Id = null;
                }
            } else if (slot === 2 && Number(state.dosen.overrideRole1Id) !== roleId) {
                state.dosen.overrideRole2Id = roleId;
            }
            state.dosen.openRoleDropdown = null;
            renderApp();
            break;
        }

        case 'dosen-save-detail':
            if (state.dosen.overrideEnabled && !state.dosen.studentDetail?.evaluation?.is_locked) {
                const st = state.dosen.studentDetail?.student || {};
                const ev = state.dosen.studentDetail?.evaluation || {};
                const currentFinalRoleId = ev.final_role_id ? Number(ev.final_role_id) : null;
                const chosenRole1Id = state.dosen.overrideRole1Id ? Number(state.dosen.overrideRole1Id) : null;
                const currentRole2Id = st.role_2?.id ? Number(st.role_2.id) : null;
                const chosenRole2Id = state.dosen.overrideRole2Id ? Number(state.dosen.overrideRole2Id) : null;
                const role2Changed = chosenRole2Id !== currentRole2Id;

                if (!chosenRole1Id || (currentFinalRoleId !== null && chosenRole1Id === currentFinalRoleId && !role2Changed)) {
                    state.modal = {
                        type: 'green-alert',
                        title: 'Role Baru Belum Dipilih',
                        subtitle: 'Pilih role baru yang berbeda dari final role saat ini sebelum menyimpan override.',
                        buttonLabel: 'Oke',
                    };
                    renderApp();
                    break;
                }
                const prevRole = ev.final_role || st.role_1;
                const recRole = ev.recommended_role;
                const r = state.dosen.roles.find((rl) => Number(rl.id) === chosenRole1Id);
                const scoreVal = ev.recommended_score ?? ev.score_role_1;
                state.modal = {
                    type: 'confirm-override',
                    scope: 'dosen',
                    studentName: st.name || st.email || '-',
                    studentNim: st.nim || '-',
                    previousRoleLabel: prevRole ? roleFullTitle(prevRole.code, prevRole.name) : '-',
                    recommendedRoleLabel: recRole ? roleFullTitle(recRole.code, recRole.name) : '-',
                    score: scoreVal !== null && scoreVal !== undefined ? Math.round(Number(scoreVal)) : null,
                    roleLabel: r ? roleFullTitle(r.code, r.name) : 'Peran Terpilih',
                };
                renderApp();
            } else {
                await executeDosenSaveStudentDetail();
            }
            break;

        case 'dosen-save-note':
            await executeDosenSaveNote();
            break;

        case 'dosen-confirm-override-save':
            state.modal = null;
            await executeDosenSaveStudentDetail();
            break;

        case 'dosen-reset-role':
            await executeDosenResetStudentRole();
            break;

        case 'dosen-export':
            await executeExportStudentsCsv(state.dosen.studentSearch);
            break;

        case 'dosen-open-calendar':
            openDosenCalendarModal(actionEl.dataset.kind || 'registration');
            break;

        case 'dosen-calendar-prev':
            if (state.dosen.calendarModal) {
                let m = state.dosen.calendarModal.viewMonth - 1;
                let y = state.dosen.calendarModal.viewYear;
                if (m < 0) {
                    m = 11;
                    y -= 1;
                }
                state.dosen.calendarModal.viewMonth = m;
                state.dosen.calendarModal.viewYear = y;
                renderApp();
            }
            break;

        case 'dosen-calendar-next':
            if (state.dosen.calendarModal) {
                let m = state.dosen.calendarModal.viewMonth + 1;
                let y = state.dosen.calendarModal.viewYear;
                if (m > 11) {
                    m = 0;
                    y += 1;
                }
                state.dosen.calendarModal.viewMonth = m;
                state.dosen.calendarModal.viewYear = y;
                renderApp();
            }
            break;

        case 'dosen-calendar-pick-day':
            pickDosenCalendarDay(actionEl.dataset.iso || '');
            break;

        case 'dosen-calendar-save':
            await executeSaveDosenCalendar();
            break;

        case 'dosen-toggle-lock-all':
            if (actionEl.dataset.mode === 'lock') {
                state.modal = { type: 'dosen-confirm-lock-all' };
                renderApp();
            } else {
                await executeDosenLockAll(false);
            }
            break;

        case 'dosen-confirm-lock-all':
            state.modal = null;
            await executeDosenLockAll(true);
            break;

        case 'dosen-open-autogroup-confirm':
            if (window.innerWidth < 640) {
                state.dosen.mobileSubpage = 'confirm-autogroup';
            } else {
                state.modal = { type: 'dosen-confirm-autogroup' };
            }
            renderApp();
            break;

        case 'dosen-confirm-autogroup':
            await executeDosenAutoGroup();
            break;

        case 'dosen-reset-grouping':
            await executeDosenResetGrouping();
            break;

        case 'dosen-add-stakeholder':
            await executeDosenAddStakeholder();
            break;

        case 'dosen-user-page': {
            const nextPage = Number(actionEl.dataset.page || 1);
            if (nextPage >= 1 && nextPage !== state.dosen.userPage) {
                state.dosen.userPage = nextPage;
                await loadDosenUsersOnly();
            }
            break;
        }

        case 'dosen-delete-user':
            await executeDosenDeleteUser(Number(actionEl.dataset.userId));
            break;

        case 'dosen-team-page':
            state.dosen.teamPage = Number(actionEl.dataset.page || 1);
            renderApp();
            break;

        case 'dosen-open-team-detail': {
            const tid = Number(actionEl.dataset.teamId);
            state.dosen.selectedTeamId = tid;
            state.teamManage.selectedStudentId = '';
            state.teamManage.selectedRoleId = '';
            prefillGreenProjectForm(state.dosen.projectForm, state.dosen.teams, tid);
            if (window.innerWidth < 640) {
                state.dosen.mobileSubpage = 'team-detail';
            } else {
                state.modal = { type: 'green-team-detail', scope: 'dosen', teamId: tid };
            }
            renderApp();
            await loadAvailableStudents({ silent: true });
            break;
        }

        case 'dosen-close-team-detail':
            state.dosen.selectedTeamId = null;
            state.dosen.mobileSubpage = null;
            state.modal = null;
            renderApp();
            break;

        case 'dosen-open-project-edit': {
            const tid = Number(actionEl.dataset.teamId || state.dosen.selectedTeamId);
            prefillGreenProjectForm(state.dosen.projectForm, state.dosen.teams, tid);
            if (window.innerWidth < 640) {
                state.dosen.selectedTeamId = tid;
                state.dosen.mobileSubpage = 'project-edit';
            } else {
                state.modal = { type: 'green-project-edit', scope: 'dosen', teamId: tid };
            }
            renderApp();
            break;
        }

        case 'dosen-save-project':
            await executeSaveGreenProject('dosen');
            break;

        case 'dosen-open-assign-from-team': {
            const tid = Number(actionEl.dataset.teamId || state.dosen.selectedTeamId || state.dosen.teams[0]?.id);
            const teamObj = state.dosen.teams.find((t) => Number(t.id) === tid);
            state.dosen.assignModal = {
                open: true,
                assistantId: teamObj?.supervisor?.id || state.dosen.assistants[0]?.id || null,
                teamId: tid,
                saving: false,
            };
            if (window.innerWidth < 640) {
                state.dosen.selectedTeamId = tid;
                state.dosen.mobileSubpage = 'assign-asprak';
            } else {
                state.modal = { type: 'dosen-assign-asprak' };
            }
            renderApp();
            break;
        }

        case 'dosen-open-assign-modal':
            state.dosen.assignModal = {
                open: true,
                assistantId: state.dosen.assistants[0]?.id || null,
                teamId: state.dosen.teams[0]?.id || null,
                saving: false,
            };
            state.modal = { type: 'dosen-assign-asprak' };
            renderApp();
            break;

        case 'dosen-assign-save':
            await executeDosenAssignSupervisor();
            break;

        case 'dosen-unassign-supervisor':
            await executeDosenUnassignSupervisor(Number(actionEl.dataset.teamId));
            break;

        case 'dosen-bypass-add-member':
            addDosenBypassMemberFromQuery();
            break;

        case 'dosen-bypass-pick-suggestion':
            addDosenBypassMemberById(Number(actionEl.dataset.userId));
            break;

        case 'dosen-bypass-remove-member': {
            const idx = Number(actionEl.dataset.index);
            state.dosen.bypassForm.members.splice(idx, 1);
            renderApp();
            break;
        }

        case 'dosen-open-bypass-confirm': {
            const bf = state.dosen.bypassForm;
            if (!String(bf.team_name || '').trim() || bf.members.length === 0) {
                state.modal = {
                    type: 'green-alert',
                    title: 'Data Tim Khusus Belum Lengkap',
                    subtitle: 'Masukkan Nama Tim dan minimal 1 Anggota Terikat terlebih dahulu.',
                    buttonLabel: 'Oke',
                };
                renderApp();
                break;
            }
            if (window.innerWidth < 640) {
                state.dosen.mobileSubpage = 'confirm-bypass';
            } else {
                state.modal = { type: 'dosen-confirm-bypass' };
            }
            renderApp();
            break;
        }

        case 'dosen-confirm-bypass':
            await executeDosenCreateBypassTeam();
            break;

        case 'dosen-open-delete-team': {
            const tid = Number(actionEl.dataset.teamId);
            const tname = actionEl.dataset.teamName || '';
            if (window.innerWidth < 640) {
                state.dosen.deleteTeamTarget = { id: tid, name: tname };
                state.dosen.mobileSubpage = 'confirm-delete-team';
            } else {
                state.modal = { type: 'dosen-confirm-delete-team', teamId: tid, teamName: tname };
            }
            renderApp();
            break;
        }

        case 'dosen-confirm-delete-team':
            await executeDosenDeleteTeam(Number(actionEl.dataset.teamId));
            break;

        case 'dosen-open-archival':
            state.modal = { type: 'dosen-archival' };
            await loadDosenArchivableStudents();
            break;

        case 'archival-refresh':
            await loadDosenArchivableStudents();
            break;

        case 'archival-select-all-btn': {
            const list = Array.isArray(state.dosen.archival.list) ? state.dosen.archival.list : [];
            const allSelected = list.length > 0 && list.every((s) => state.dosen.archival.selectedIds.has(Number(s.user_id)));
            if (allSelected) {
                state.dosen.archival.selectedIds = new Set();
            } else {
                state.dosen.archival.selectedIds = new Set(list.map((s) => Number(s.user_id)));
            }
            renderApp();
            break;
        }

        case 'archival-submit': {
            const count = state.dosen.archival.selectedIds.size;
            if (count === 0) break;
            state.modal = { type: 'dosen-confirm-archive', count };
            renderApp();
            break;
        }

        case 'dosen-confirm-archive':
            state.modal = null;
            await executeDosenArchiveSelected();
            break;

        case 'dosen-open-skills-modal':
            state.dosen.skillsModal.roleId = state.dosen.skillsModal.roleId || state.dosen.roles[0]?.id || null;
            state.modal = { type: 'dosen-skills' };
            renderApp();
            break;

        case 'skills-pick-role':
            state.dosen.skillsModal.roleId = Number(actionEl.dataset.roleId);
            state.dosen.skillsPage.roleId = Number(actionEl.dataset.roleId);
            state.dosen.skillsPage.editingSkillId = null;
            renderApp();
            break;

        case 'skills-add-submit':
            await executeDosenAddSkill();
            break;

        case 'skills-start-edit': {
            const skillId = Number(actionEl.dataset.skillId);
            const activeRoleId = state.dosen.skillsPage.roleId || state.dosen.roles[0]?.id;
            const roleObj = state.dosen.roles.find((r) => Number(r.id) === Number(activeRoleId)) || state.dosen.roles[0];
            const skillObj = (roleObj?.skills || []).find((s) => Number(s.id) === skillId);
            if (!skillObj) break;
            state.dosen.skillsPage.editingSkillId = skillObj.id;
            state.dosen.skillsPage.editingSkillName = skillObj.name || '';
            state.dosen.skillsPage.editingRoleId = Number(skillObj.role_id || roleObj.id);
            renderApp();
            break;
        }

        case 'skills-cancel-edit':
            state.dosen.skillsPage.editingSkillId = null;
            state.dosen.skillsPage.editingSkillName = '';
            state.dosen.skillsPage.editingRoleId = null;
            renderApp();
            break;

        case 'skills-save-edit':
            await executeDosenUpdateSkill();
            break;

        case 'skills-open-delete':
            state.modal = {
                type: 'dosen-confirm-delete-skill',
                skillId: Number(actionEl.dataset.skillId),
                skillName: actionEl.dataset.skillName || '',
            };
            renderApp();
            break;

        case 'skills-confirm-delete':
            state.modal = null;
            await executeDosenDeleteSkill(Number(actionEl.dataset.skillId));
            break;

        case 'skills-delete-item':
            await executeDosenDeleteSkill(Number(actionEl.dataset.skillId));
            break;

        // --- Custom Team & Member Management Actions ---
        case 'team-open-create-custom': {
            const scope = actionEl.dataset.scope || (String(state.user?.user_role || '').toLowerCase() === 'assistant' ? 'asprak' : 'dosen');
            state.teamManage.customForm = {
                name: '',
                supervisor_id: '',
                selectedStudentId: '',
                selectedRoleId: '',
                members: [],
                saving: false,
            };
            state.modal = { type: 'create-custom-team', scope };
            renderApp();
            await loadAvailableStudents({ silent: true });
            break;
        }

        case 'custom-team-add-draft-member':
            addDraftCustomTeamMember();
            break;

        case 'custom-team-remove-draft-member': {
            const idx = Number(actionEl.dataset.index);
            state.teamManage.customForm.members.splice(idx, 1);
            renderApp();
            break;
        }

        case 'custom-team-submit':
            await executeCreateCustomTeam(actionEl.dataset.scope || 'dosen');
            break;

        case 'team-add-member':
            await executeAddTeamMember(Number(actionEl.dataset.teamId));
            break;

        case 'team-remove-member':
            await executeRemoveTeamMember(Number(actionEl.dataset.teamId), Number(actionEl.dataset.userId));
            break;

        case 'team-detail-done':
            await executeTeamDetailDone(
                Number(actionEl.dataset.teamId),
                actionEl.dataset.scope || (String(state.user?.user_role || '').toLowerCase() === 'assistant' ? 'asprak' : 'dosen')
            );
            break;

        // --- Audit Log Actions ---
        case 'audit-refresh':
            await loadAuditLogs(true);
            break;

        case 'audit-page': {
            const pg = Number(actionEl.dataset.page || 1);
            if (pg >= 1 && pg !== state.dosen.auditLogs.page) {
                state.dosen.auditLogs.page = pg;
                await loadAuditLogs(true);
            }
            break;
        }

        case 'audit-open-detail':
            state.modal = { type: 'audit-log-detail' };
            await loadAuditLogDetail(Number(actionEl.dataset.logId));
            break;

        case 'dosen-open-terms-modal': {
            const s = state.dosen.settings || {};
            state.dosen.termsModal = {
                open: true,
                terms: s.registration_terms || '',
                academicYear: s.academic_year || '2026/2027',
                saving: false,
            };
            state.modal = { type: 'dosen-terms' };
            renderApp();
            break;
        }

        case 'dosen-save-terms':
            await executeDosenSaveTerms();
            break;

        case 'dosen-open-complaint': {
            const cid = Number(actionEl.dataset.complaintId);
            state.modal = null;
            state.initialComplaintId = cid;
            state.activeTab = 'dosen-complaint-detail';
            syncUrlToTab('dosen-complaint-detail', false, cid);
            renderApp();
            await loadDosenComplaintById(cid);
            break;
        }

        case 'dosen-back-complaints':
            await navigateToTab('dosen-complaints');
            break;

        case 'dosen-review-complaint':
            await executeStaffReviewComplaint('dosen', Number(actionEl.dataset.complaintId));
            break;

        case 'staff-download-evidence': {
            const complaintId = Number(actionEl.dataset.complaintId);
            const filename = actionEl.dataset.filename || `bukti_pengaduan_${complaintId}`;
            try {
                await downloadComplaintEvidence(complaintId, filename);
            } catch (error) {
                state.modal = {
                    type: 'green-alert',
                    title: 'Gagal Mengunduh Berkas',
                    subtitle: formatApiError(error, 'Berkas bukti tidak dapat diunduh.'),
                    buttonLabel: 'Oke',
                };
                renderApp();
            }
            break;
        }

        case 'close-modal': {
            const nextTab = actionEl.dataset.nextTab;
            state.modal = null;
            state.teamManage.selectedStudentId = '';
            state.teamManage.selectedRoleId = '';
            renderApp();
            if (nextTab) {
                await navigateToTab(nextTab);
            }
            break;
        }
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        if (state.modal) {
            state.modal = null;
            state.teamManage.selectedStudentId = '';
            state.teamManage.selectedRoleId = '';
            renderApp();
        } else if (state.profileDropdownOpen || state.profiling.openRoleDropdown || state.complaint.dropdownOpen) {
            state.profileDropdownOpen = false;
            state.profiling.openRoleDropdown = null;
            state.complaint.dropdownOpen = false;
            renderApp();
        }
    }
});

window.addEventListener('popstate', () => {
    const tab = getTabFromPath(window.location.pathname);
    if (!state.user) {
        if (tab === 'access-blocked' || tab === 'landing') {
            state.activeTab = tab;
            renderApp();
        }
        return;
    }
    const targetTab = tab === 'home' ? resolveHomeTabForUser(state.user) : tab;
    if (targetTab !== state.activeTab) {
        navigateToTab(targetTab, false);
    }
});

async function loginViaDevToken(email, role) {
    state.dev.loading = true;
    state.dev.error = '';
    renderApp();
    try {
        const res = await devGenerateToken({ email, role });
        if (!res?.token) {
            throw new Error('Token tidak dikembalikan oleh server.');
        }
        resetSessionState();
        state.modal = null;
        state.activeTab = 'home';
        await hydrateAuthenticatedSession(res.token);
        state.profiling.step = 'profile';
        syncUrlToTab(state.activeTab, true);
        renderApp();
    } catch (error) {
        state.dev.error = formatApiError(error, 'Gagal login dengan akun uji lokal.');
    } finally {
        state.dev.loading = false;
        renderApp();
    }
}

async function executeSaveProfile() {
    state.modal = null;
    state.profiling.submitting = true;
    renderApp();

    const { config, form } = state.profiling;
    const payload = {
        name: String(form.name || '').trim(),
        nim: String(form.nim || '').trim(),
        role_1_id: Number(form.role_1_id),
        role_2_id: !config.is_bypass && form.role_2_id ? Number(form.role_2_id) : null,
        skill_ids: Array.from(form.skill_ids),
        portfolio_link: String(form.portfolio_link || '').trim() || null,
    };

    try {
        const res = await submitStudentProfile(payload);
        if (state.user && res?.data?.profile?.name) {
            state.user.name = res.data.profile.name;
        }
        await Promise.allSettled([loadProfiling(true), loadMyTeam(true)]);
        const evalRole = res?.data?.evaluation?.recommended_role;
        state.modal = {
            type: 'alert',
            title: 'Yeay! Profile Kamu Tersimpan',
            subtitle: evalRole
                ? `Rekomendasi awal sistem: ${roleDisplayTag(evalRole.code, evalRole.name)}. Cek tab Hasil Role untuk status tim PAD kamu!`
                : 'Data profil dan skillset kamu berhasil disimpan.',
            buttonLabel: 'Lihat Hasil Role',
            onCloseTab: 'hasil-role',
        };
    } catch (error) {
        state.modal = {
            type: 'alert',
            title: 'Gagal Menyimpan Profile',
            subtitle: formatApiError(error, 'Periksa kembali isian formulir kamu.'),
            buttonLabel: 'Siyapp',
        };
    } finally {
        state.profiling.submitting = false;
        renderApp();
    }
}

async function executeSendComplaint() {
    state.modal = null;
    state.complaint.submitting = true;
    renderApp();

    const formData = new FormData();
    formData.append('reported_id', String(state.complaint.form.reported_id));
    formData.append('description', buildCombinedComplaintDescription());
    formData.append('evidence_file', state.complaint.form.file);

    try {
        await submitComplaint(formData);
        state.complaint.form = {
            reported_id: null,
            reported_name: '',
            reported_nim: '',
            reason: '',
            file: null,
            description: '',
            confirmed: false,
        };
        const historyRes = await fetchComplaints();
        state.complaint.history = Array.isArray(historyRes?.data) ? historyRes.data : [];
        state.complaint.historyOpen = true;
        state.modal = {
            type: 'alert',
            title: 'Pengaduan Terkirim!',
            subtitle: 'Tiket pengaduan beserta bukti lampiran berhasil dikirim secara rahasia.',
            buttonLabel: 'Selesai',
        };
    } catch (error) {
        state.modal = {
            type: 'alert',
            title: 'Gagal Mengirim Pengaduan',
            subtitle: formatApiError(error, 'Terjadi kendala saat mengirim tiket pengaduan.'),
            buttonLabel: 'Siyapp',
        };
    } finally {
        state.complaint.submitting = false;
        renderApp();
    }
}

async function executeSaveAsprakProject() {
    const { team_id, project_name, project_owner_name, project_associate } = state.asprak.projectForm;
    const missing = [];
    if (!team_id) missing.push('Pilih kelompok bimbingan terlebih dahulu.');
    if (!String(project_name || '').trim()) missing.push('1. Nama Proyek wajib diisi.');
    if (!String(project_owner_name || '').trim()) missing.push('2. Project Owner (PO) wajib diisi.');
    if (!String(project_associate || '').trim()) missing.push('3. Nama Mitra Proyek wajib diisi.');

    if (missing.length > 0) {
        state.modal = {
            type: 'green-alert',
            title: 'Data Proyek Belum Lengkap',
            subtitle: 'Mohon lengkapi nama proyek, Project Owner, dan mitra proyek terlebih dahulu.',
            details: missing,
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    state.asprak.projectSubmitting = true;
    renderApp();

    try {
        await saveTeamProject(Number(team_id), {
            project_name: String(project_name).trim(),
            project_owner_name: String(project_owner_name || '').trim() || null,
            project_associate: String(project_associate || '').trim() || null,
        });

        await loadAsprakData(true);
        state.asprak.mobileSubpage = state.asprak.selectedTeamId ? 'detail' : null;

        state.modal = {
            type: 'green-alert',
            title: 'Detail Proyek Tersimpan!',
            subtitle: `Metadata proyek untuk Kelompok ${team_id} berhasil disimpan.`,
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Proyek',
            subtitle: formatApiError(error, 'Terjadi kendala saat menyimpan detail proyek.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.asprak.projectSubmitting = false;
        renderApp();
    }
}

async function executeMasterAdminAddLecturer() {
    const form = state.masterAdmin.form;
    const name = String(form.name || '').trim();
    const email = String(form.email || '').trim().toLowerCase();
    const nip = String(form.nip || '').trim();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        state.modal = {
            type: 'green-alert',
            title: 'Data Dosen Tidak Ditemukan',
            subtitle: 'Cek ulang data yang anda masukan',
            details: ['Pastikan Nama Dosen dan format Email Dosen valid.'],
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    state.masterAdmin.submitting = true;
    renderApp();

    try {
        await initiateLecturer({
            name,
            email,
            nip: nip || null,
            role: 'lecturer',
        });
        state.masterAdmin.form = { name: '', email: '', nip: '' };
        state.masterAdmin.mobileSubpage = null;
        state.modal = {
            type: 'green-alert',
            title: 'Dosen Admin Berhasil Ditambahkan',
            subtitle: `${name} (${email}) kini terdaftar sebagai Dosen Pengampu / Admin.`,
            buttonLabel: 'Oke',
        };
        await Promise.allSettled([loadMasterAdminData(true), loadDevUsersIfLocal()]);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Data Dosen Tidak Ditemukan',
            subtitle: 'Cek ulang data yang anda masukan',
            details: [formatApiError(error, 'Gagal menyimpan data dosen.')],
            buttonLabel: 'Oke',
        };
    } finally {
        state.masterAdmin.submitting = false;
        renderApp();
    }
}

async function executeMasterAdminRevoke(userId) {
    state.masterAdmin.deletingId = userId;
    renderApp();
    try {
        await deleteUser(userId);
        state.masterAdmin.mobileSubpage = null;
        state.masterAdmin.revokeTarget = null;
        state.modal = {
            type: 'green-alert',
            title: 'Hak Akses Dicabut',
            subtitle: 'Akun dosen berhasil dihapus dari daftar akses admin.',
            buttonLabel: 'Oke',
        };
        await Promise.allSettled([loadMasterAdminData(true), loadDevUsersIfLocal()]);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Mencabut Hak Akses',
            subtitle: formatApiError(error, 'Tidak dapat menghapus dosen admin ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.masterAdmin.deletingId = null;
        renderApp();
    }
}

async function executePractitionerSaveDetail() {
    const p = state.practitioner;
    const userId = p.selectedUserId;
    if (!userId || !p.detail) return;

    const isLocked = Boolean(p.detail.evaluation?.is_locked);
    p.saving = true;
    renderApp();

    try {
        if (p.overrideEnabled && !isLocked && p.overrideRole1Id) {
            await overrideStudentRole(userId, {
                final_role_id: Number(p.overrideRole1Id),
                role_2_id: p.overrideRole2Id ? Number(p.overrideRole2Id) : null,
                note: String(p.noteDraft || '').trim() || null,
            });
        } else {
            await verifyStudentEvaluation(userId, {
                note: String(p.noteDraft || '').trim() || null,
            });
        }

        await loadPractitionerData(true, true);
        await loadPractitionerStudentDetail(userId);

        state.modal = {
            type: 'green-alert',
            title: p.overrideEnabled && !isLocked ? 'Override & Profil Disimpan' : 'Verifikasi Profil Tersimpan',
            subtitle: 'Catatan evaluasi dan verifikasi posisi mahasiswa berhasil diperbarui.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Evaluasi',
            subtitle: formatApiError(error, 'Tidak dapat menyimpan penyesuaian mahasiswa.'),
            buttonLabel: 'Oke',
        };
    } finally {
        p.saving = false;
        renderApp();
    }
}

async function executePractitionerSaveNote() {
    const p = state.practitioner;
    const userId = p.selectedUserId;
    if (!userId || !p.detail) return;

    const note = String(p.noteDraft || '').trim();
    if (!note) {
        state.modal = {
            type: 'green-alert',
            title: 'Catatan Evaluasi Kosong',
            subtitle: 'Catatan evaluasi tidak boleh kosong. Silakan tuliskan catatan sebelum menyimpan.',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    p.saving = true;
    renderApp();
    try {
        await updateEvaluationNote(userId, note);
        await loadPractitionerData(true, true);
        await loadPractitionerStudentDetail(userId);
        state.modal = {
            type: 'green-alert',
            title: 'Catatan Evaluasi Tersimpan',
            subtitle: 'Catatan evaluasi mahasiswa berhasil disimpan dan dapat dilihat oleh Dosen Pengampu.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Catatan',
            subtitle: formatApiError(error, 'Tidak dapat menyimpan catatan evaluasi.'),
            buttonLabel: 'Oke',
        };
    } finally {
        p.saving = false;
        renderApp();
    }
}

async function executePractitionerResetRole() {
    const p = state.practitioner;
    const userId = p.selectedUserId;
    if (!userId) return;
    p.saving = true;
    renderApp();
    try {
        await resetStudentRole(userId);
        await loadPractitionerData(true, true);
        await loadPractitionerStudentDetail(userId);
        state.modal = {
            type: 'green-alert',
            title: 'Role Direset ke Saran Sistem',
            subtitle: 'Posisi final mahasiswa berhasil dikembalikan ke rekomendasi awal scoring engine.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Mereset Role',
            subtitle: formatApiError(error, 'Tidak dapat mereset posisi final mahasiswa.'),
            buttonLabel: 'Oke',
        };
    } finally {
        p.saving = false;
        renderApp();
    }
}

async function executeDosenSaveStudentDetail() {
    const d = state.dosen;
    const userId = d.selectedStudentId;
    if (!userId || !d.studentDetail) return;

    const isLocked = Boolean(d.studentDetail.evaluation?.is_locked);
    d.studentSaving = true;
    renderApp();

    try {
        if (d.overrideEnabled && !isLocked && d.overrideRole1Id) {
            await overrideStudentRole(userId, {
                final_role_id: Number(d.overrideRole1Id),
                role_2_id: d.overrideRole2Id ? Number(d.overrideRole2Id) : null,
                note: String(d.noteDraft || '').trim() || null,
            });
        } else {
            await verifyStudentEvaluation(userId, {
                note: String(d.noteDraft || '').trim() || null,
            });
        }

        await loadDosenData(true);
        await loadDosenStudentDetail(userId);

        state.modal = {
            type: 'green-alert',
            title: d.overrideEnabled && !isLocked ? 'Override & Profil Disimpan' : 'Verifikasi Profil Tersimpan',
            subtitle: 'Evaluasi peran mahasiswa berhasil diperbarui.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Evaluasi',
            subtitle: formatApiError(error, 'Tidak dapat menyimpan evaluasi mahasiswa.'),
            buttonLabel: 'Oke',
        };
    } finally {
        d.studentSaving = false;
        renderApp();
    }
}

async function executeDosenSaveNote() {
    const d = state.dosen;
    const userId = d.selectedStudentId;
    if (!userId || !d.studentDetail) return;

    const note = String(d.noteDraft || '').trim();
    if (!note) {
        state.modal = {
            type: 'green-alert',
            title: 'Catatan Evaluasi Kosong',
            subtitle: 'Catatan evaluasi tidak boleh kosong. Silakan tuliskan catatan sebelum menyimpan.',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    d.studentSaving = true;
    renderApp();
    try {
        await updateEvaluationNote(userId, note);
        await loadDosenData(true);
        await loadDosenStudentDetail(userId);
        state.modal = {
            type: 'green-alert',
            title: 'Catatan Evaluasi Tersimpan',
            subtitle: 'Catatan evaluasi mahasiswa berhasil disimpan.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Catatan',
            subtitle: formatApiError(error, 'Tidak dapat menyimpan catatan evaluasi.'),
            buttonLabel: 'Oke',
        };
    } finally {
        d.studentSaving = false;
        renderApp();
    }
}

async function executeDosenResetStudentRole() {
    const d = state.dosen;
    const userId = d.selectedStudentId;
    if (!userId) return;
    d.studentSaving = true;
    renderApp();
    try {
        await resetStudentRole(userId);
        await loadDosenData(true);
        await loadDosenStudentDetail(userId);
        state.modal = {
            type: 'green-alert',
            title: 'Role Direset ke Saran Sistem',
            subtitle: 'Posisi final mahasiswa berhasil dikembalikan ke rekomendasi awal sistem.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Mereset Role',
            subtitle: formatApiError(error, 'Tidak dapat mereset posisi final mahasiswa.'),
            buttonLabel: 'Oke',
        };
    } finally {
        d.studentSaving = false;
        renderApp();
    }
}

async function executeExportStudentsCsv(searchQuery = '') {
    try {
        const res = await fetchEvaluations({ per_page: 'all', search: searchQuery || undefined });
        const list = Array.isArray(res?.data) ? res.data : [];
        const headers = ['NIM', 'Nama Mahasiswa', 'Email', 'Role Utama', 'Role Sekunder', 'Score', 'Status'];
        const rows = list.map((r) => {
            const baseStatus = r.is_overridden
                ? 'Overriden'
                : (r.is_verified || r.is_locked ? 'Verified' : 'Pending');
            return [
                r.nim || '-',
                r.name || '-',
                r.email || '-',
                r.final_role ? roleFullTitle(r.final_role.code, r.final_role.name) : '-',
                r.role_2 ? roleFullTitle(r.role_2.code, r.role_2.name) : '-',
                `${Math.round(Number(r.recommended_score ?? r.score_role_1 ?? 0))}/100`,
                r.is_locked ? `${baseStatus} (Locked)` : baseStatus,
            ];
        });
        downloadCsvFile('daftar_mahasiswa_skillset_sipad.csv', headers, rows);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Export CSV',
            subtitle: formatApiError(error, 'Tidak dapat mengekspor data mahasiswa.'),
            buttonLabel: 'Oke',
        };
        renderApp();
    }
}

async function executeStaffReviewComplaint(scope, complaintId) {
    const bucket = scope === 'dosen' ? state.dosen : state.practitioner;
    bucket.reviewingId = complaintId;
    renderApp();

    try {
        const res = await reviewComplaint(complaintId);
        const updated = res?.data || null;
        if (updated) {
            bucket.detailComplaint = updated;
            bucket.complaints = (bucket.complaints || []).map((c) =>
                Number(c.id) === complaintId ? updated : c
            );
        }
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menandai Tinjauan',
            subtitle: formatApiError(error, 'Tidak dapat memperbarui status tinjauan pengaduan.'),
            buttonLabel: 'Oke',
        };
    } finally {
        bucket.reviewingId = null;
        renderApp();
    }
}

async function executeSaveGreenProject(scope) {
    const isDosen = scope === 'dosen';
    const form = isDosen ? state.dosen.projectForm : state.practitioner.projectForm;
    const { team_id, project_name, project_owner_name, project_associate } = form;

    const missing = [];
    if (!team_id) missing.push('Pilih kelompok terlebih dahulu.');
    if (!String(project_name || '').trim()) missing.push('1. Nama Proyek wajib diisi.');
    if (!String(project_owner_name || '').trim()) missing.push('2. Project Owner (PO) wajib diisi.');
    if (!String(project_associate || '').trim()) missing.push('3. Nama Mitra Proyek wajib diisi.');

    if (missing.length > 0) {
        state.modal = {
            type: 'green-alert',
            title: 'Data Proyek Belum Lengkap',
            subtitle: 'Mohon lengkapi nama proyek, Project Owner, dan mitra proyek terlebih dahulu.',
            details: missing,
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    if (isDosen) {
        state.dosen.projectSubmitting = true;
    } else {
        state.practitioner.projectSubmitting = true;
    }
    renderApp();

    try {
        await saveTeamProject(Number(team_id), {
            project_name: String(project_name).trim(),
            project_owner_name: String(project_owner_name || '').trim() || null,
            project_associate: String(project_associate || '').trim() || null,
        });
        if (isDosen) {
            await loadDosenData(true);
            state.dosen.mobileSubpage = state.dosen.selectedTeamId ? 'team-detail' : null;
        } else {
            await loadPractitionerData(true, true);
            state.practitioner.teamSubpage = state.practitioner.selectedTeamId ? 'detail' : null;
        }
        state.modal = {
            type: 'green-alert',
            title: 'Detail Proyek Tersimpan!',
            subtitle: `Metadata proyek untuk Kelompok ${team_id} berhasil diperbarui.`,
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Proyek',
            subtitle: formatApiError(error, 'Tidak dapat menyimpan detail proyek.'),
            buttonLabel: 'Oke',
        };
    } finally {
        if (isDosen) {
            state.dosen.projectSubmitting = false;
        } else {
            state.practitioner.projectSubmitting = false;
        }
        renderApp();
    }
}

function openDosenCalendarModal(kind) {
    const s = state.dosen.settings || {};
    const all = s.all_settings || {};
    let startIso = '';
    let endIso = '';
    let initialHadValue = false;

    if (kind === 'registration') {
        startIso = all.registration_start_date || '';
        endIso = all.registration_end_date || '';
        initialHadValue = Boolean(s.registration_timeline || startIso);
        if (!startIso && !endIso && String(s.registration_timeline || '').includes('Agustus 2026')) {
            startIso = '2026-08-01';
            endIso = '2026-08-28';
        }
    } else {
        startIso = all.team_release_date_iso || '';
        initialHadValue = Boolean(all.team_release_date || startIso);
        if (!startIso && String(all.team_release_date || '').includes('September 2026')) {
            startIso = '2026-09-06';
        }
    }

    const refDate = startIso ? new Date(startIso) : new Date();
    const viewYear = Number.isNaN(refDate.getTime()) ? new Date().getFullYear() : refDate.getFullYear();
    const viewMonth = Number.isNaN(refDate.getTime()) ? new Date().getMonth() : refDate.getMonth();

    state.dosen.calendarModal = {
        kind,
        initialHadValue,
        viewYear,
        viewMonth,
        startIso,
        endIso,
        saving: false,
    };
    if (window.innerWidth < 640) {
        state.dosen.mobileSubpage = 'calendar';
    } else {
        state.modal = { type: 'dosen-calendar' };
    }
    renderApp();
}

function pickDosenCalendarDay(iso) {
    const cm = state.dosen.calendarModal;
    if (!cm || !iso) return;

    if (cm.kind === 'release') {
        cm.startIso = iso;
        cm.endIso = '';
        renderApp();
        return;
    }

    if (!cm.startIso || (cm.startIso && cm.endIso)) {
        cm.startIso = iso;
        cm.endIso = '';
    } else if (iso < cm.startIso) {
        cm.endIso = cm.startIso;
        cm.startIso = iso;
    } else {
        cm.endIso = iso;
    }
    renderApp();
}

async function executeSaveDosenCalendar() {
    const cm = state.dosen.calendarModal;
    if (!cm || !cm.startIso) return;
    cm.saving = true;
    renderApp();

    try {
        let res;
        if (cm.kind === 'registration') {
            const end = cm.endIso || cm.startIso;
            const formatted = formatIndoDateRange(cm.startIso, end);
            res = await updateSettings({
                registration_timeline: formatted,
                settings: {
                    registration_start_date: cm.startIso,
                    registration_end_date: end,
                },
            });
        } else {
            const formatted = formatIsoToIndoDate(cm.startIso);
            res = await updateSettings({
                settings: {
                    team_release_date: formatted,
                    team_release_date_iso: cm.startIso,
                },
            });
        }
        state.dosen.settings = res?.data || state.dosen.settings;
        state.dosen.calendarModal = null;
        state.dosen.mobileSubpage = null;
        state.modal = null;
        renderApp();
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Jadwal',
            subtitle: formatApiError(error, 'Tidak dapat memperbarui jadwal.'),
            buttonLabel: 'Oke',
        };
        renderApp();
    }
}

async function executeDosenLockAll(shouldLock) {
    state.dosen.busyAction = 'lock';
    renderApp();
    try {
        const res = shouldLock ? await lockAllEvaluations() : await unlockAllEvaluations();
        await loadDosenData(true);
        state.modal = {
            type: 'green-alert',
            title: shouldLock ? 'Semua Data Mahasiswa Dikunci' : 'Kunci Data Mahasiswa Dibuka',
            subtitle: res?.message || 'Status kunci evaluasi mahasiswa diperbarui.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Memperbarui Status Kunci',
            subtitle: formatApiError(error, 'Tidak dapat mengubah status kunci mahasiswa.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.busyAction = '';
        renderApp();
    }
}

async function executeDosenAutoGroup() {
    state.dosen.busyAction = 'autogroup';
    renderApp();
    try {
        const res = await autoGroupTeams();
        state.dosen.mobileSubpage = null;
        await loadDosenData(true);
        state.modal = {
            type: 'green-alert',
            title: 'Pengacakan Tim Berhasil!',
            subtitle: res?.message || 'Tim PAD otomatis telah dibentuk.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Pengacakan Tim Belum Dapat Dijalankan',
            subtitle: formatApiError(error, 'Pastikan seluruh mahasiswa reguler sudah memiliki role final yang terkunci dan seimbang across 4 role.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.busyAction = '';
        renderApp();
    }
}

async function executeDosenResetGrouping() {
    state.dosen.busyAction = 'autogroup';
    renderApp();
    try {
        const res = await resetTeamGrouping();
        await loadDosenData(true);
        state.modal = {
            type: 'green-alert',
            title: 'Pembagian Tim Direset',
            subtitle: res?.message || 'Tim reguler yang belum dikunci berhasil direset.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Mereset Pembagian Tim',
            subtitle: formatApiError(error, 'Tim reguler yang sudah dikunci tidak dapat direset.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.busyAction = '';
        renderApp();
    }
}

async function executeDosenAddStakeholder() {
    const { email, role } = state.dosen.stakeholderForm;
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        state.modal = {
            type: 'green-alert',
            title: 'Email Tidak Valid',
            subtitle: 'Ketik alamat email stakeholder yang valid terlebih dahulu.',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    state.dosen.busyAction = 'add-stakeholder';
    renderApp();
    try {
        await storeWhitelistUser({ email: cleanEmail, role });
        state.dosen.stakeholderForm.email = '';
        await Promise.allSettled([loadDosenData(true), loadDevUsersIfLocal()]);
        state.modal = {
            type: 'green-alert',
            title: 'Stakeholder Ditambahkan',
            subtitle: `Email ${cleanEmail} berhasil didaftarkan ke sistem.`,
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menambah Stakeholder',
            subtitle: formatApiError(error, 'Tidak dapat mendaftarkan email ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.busyAction = '';
        renderApp();
    }
}

async function executeDosenDeleteUser(userId) {
    try {
        await deleteUser(userId);
        await Promise.allSettled([loadDosenData(true), loadDevUsersIfLocal()]);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menghapus Pengguna',
            subtitle: formatApiError(error, 'Pengguna yang perannya sudah dikunci tidak dapat dihapus.'),
            buttonLabel: 'Oke',
        };
        renderApp();
    }
}

async function executeDosenAssignSupervisor() {
    const am = state.dosen.assignModal;
    const teamId = am.teamId || state.dosen.teams[0]?.id;
    if (!am.assistantId || !teamId) return;

    am.saving = true;
    renderApp();
    try {
        await assignTeamSupervisor(Number(teamId), Number(am.assistantId));
        state.dosen.mobileSubpage = state.dosen.selectedTeamId ? 'team-detail' : null;
        await loadDosenData(true);
        state.modal = {
            type: 'green-alert',
            title: 'Asisten Praktikum Ditetapkan',
            subtitle: `Asprak berhasil ditugaskan untuk mendampingi Kelompok ${teamId}.`,
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menetapkan Asprak',
            subtitle: formatApiError(error, 'Tidak dapat menetapkan asisten praktikum ke kelompok ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        am.saving = false;
        renderApp();
    }
}

async function executeDosenUnassignSupervisor(teamId) {
    try {
        await assignTeamSupervisor(teamId, null);
        await loadDosenData(true);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Melepas Asprak',
            subtitle: formatApiError(error, 'Tidak dapat melepas asisten dari kelompok ini.'),
            buttonLabel: 'Oke',
        };
        renderApp();
    }
}

function addDosenBypassMemberById(userId) {
    const u = state.dosen.allStudents.find((s) => Number(s.id) === Number(userId));
    if (!u) return;
    if (state.dosen.bypassForm.members.some((m) => Number(m.user_id) === Number(u.id))) {
        state.dosen.bypassForm.memberQuery = '';
        renderApp();
        return;
    }
    state.dosen.bypassForm.members.push({
        user_id: u.id,
        name: u.name || u.email,
        email: u.email,
        nim: u.student_profile?.nim || '',
        roleLabel: '',
    });
    state.dosen.bypassForm.memberQuery = '';
    renderApp();
}

function addDosenBypassMemberFromQuery() {
    const raw = String(state.dosen.bypassForm.memberQuery || '').trim();
    if (!raw) return;

    const q = raw.toLowerCase();
    const matched = state.dosen.allStudents.find(
        (u) =>
            String(u.email || '').toLowerCase() === q ||
            String(u.student_profile?.nim || '').toLowerCase() === q ||
            String(u.name || '').toLowerCase() === q ||
            String(u.name || '').toLowerCase().includes(q)
    );

    if (matched) {
        addDosenBypassMemberById(matched.id);
        return;
    }

    state.modal = {
        type: 'green-alert',
        title: 'Mahasiswa Tidak Ditemukan',
        subtitle: 'Data mahasiswa tidak ditemukan pada daftar aktif. Pilih mahasiswa dari saran pencarian.',
        buttonLabel: 'Oke',
    };
    renderApp();
}

async function executeDosenCreateBypassTeam() {
    const bf = state.dosen.bypassForm;
    const membersPayload = bf.members.map((m) =>
        m.user_id ? { user_id: Number(m.user_id) } : { email: m.email }
    );

    state.dosen.busyAction = 'bypass';
    renderApp();
    try {
        await storeExclusiveTeam({
            team_name: String(bf.team_name).trim(),
            team_type: 'external',
            project_associate: bf.category || 'GEMASTIK - Software Development',
            members: membersPayload,
        });
        state.dosen.bypassForm.team_name = '';
        state.dosen.bypassForm.memberQuery = '';
        state.dosen.bypassForm.members = [];
        state.dosen.mobileSubpage = null;
        await loadDosenData(true);
        state.modal = {
            type: 'green-alert',
            title: 'Tim Khusus Berhasil Dikunci!',
            subtitle: 'Tim jalur GEMASTIK/LIDM telah didaftarkan dan dikecualikan dari Auto-Grouping.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Tim Khusus',
            subtitle: formatApiError(error, 'Periksa kembali data tim dan anggota yang dipilih.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.busyAction = '';
        renderApp();
    }
}

async function executeDosenDeleteTeam(teamId) {
    state.dosen.busyAction = 'delete-team';
    renderApp();
    try {
        await deleteTeam(teamId);
        state.dosen.mobileSubpage = null;
        state.dosen.deleteTeamTarget = null;
        state.dosen.selectedTeamId = null;
        state.asprak.mobileSubpage = null;
        state.asprak.selectedTeamId = null;
        if (String(state.user?.user_role || '').toLowerCase() === 'assistant') {
            await loadAsprakData(true);
        } else {
            await loadDosenData(true);
        }
        state.modal = {
            type: 'green-alert',
            title: 'Tim Dihapus',
            subtitle: 'Tim berhasil dihapus dan anggotanya dikembalikan ke daftar belum bertim.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menghapus Tim',
            subtitle: formatApiError(error, 'Tidak dapat menghapus tim ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.busyAction = '';
        renderApp();
    }
}

async function loadDosenArchivableStudents() {
    const ar = state.dosen.archival;
    ar.loading = true;
    ar.selectedIds = new Set();
    renderApp();
    try {
        const res = await fetchArchivableStudents({
            angkatan: ar.year || undefined,
            search: ar.search || undefined,
        });
        ar.list = Array.isArray(res?.data) ? res.data : [];
    } catch (error) {
        ar.list = [];
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Memuat Data Arsip',
            subtitle: formatApiError(error, 'Tidak dapat mengambil daftar mahasiswa aktif.'),
            buttonLabel: 'Oke',
        };
    } finally {
        ar.loading = false;
        renderApp();
    }
}

async function executeDosenArchiveSelected() {
    const ar = state.dosen.archival;
    const ids = Array.from(ar.selectedIds);
    if (ids.length === 0) return;

    ar.saving = true;
    renderApp();
    try {
        const res = await archiveStudents(ids);
        await loadDosenData(true);
        await loadDosenArchivableStudents();
        state.modal = {
            type: 'green-alert',
            title: 'Pengarsipan Berhasil',
            subtitle: res?.message || `${ids.length} akun mahasiswa berhasil diarsipkan.`,
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Mengarsipkan Mahasiswa',
            subtitle: formatApiError(error, 'Terjadi kesalahan saat mengarsipkan akun mahasiswa.'),
            buttonLabel: 'Oke',
        };
    } finally {
        ar.saving = false;
        renderApp();
    }
}

async function executeDosenAddSkill() {
    const isPage = state.activeTab === 'dosen-skills';
    const holder = isPage ? state.dosen.skillsPage : state.dosen.skillsModal;
    const name = String(holder.newSkillName || '').trim();
    const roleId = holder.roleId || state.dosen.roles[0]?.id;
    if (!roleId) return;
    if (!name) {
        state.modal = {
            type: 'green-alert',
            title: 'Nama Skillset Kosong',
            subtitle: 'Nama skillset wajib diisi terlebih dahulu sebelum menyimpan.',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    holder.saving = true;
    renderApp();
    try {
        await createSkill({ role_id: Number(roleId), name });
        holder.newSkillName = '';
        await loadDosenData(true);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menambah Skillset',
            subtitle: formatApiError(error, 'Tidak dapat menambahkan item skillset.'),
            buttonLabel: 'Oke',
        };
    } finally {
        holder.saving = false;
        renderApp();
    }
}

async function executeDosenUpdateSkill() {
    const sp = state.dosen.skillsPage;
    const skillId = sp.editingSkillId;
    const name = String(sp.editingSkillName || '').trim();
    const roleId = sp.editingRoleId;
    if (!skillId) return;
    if (!name) {
        state.modal = {
            type: 'green-alert',
            title: 'Nama Skillset Kosong',
            subtitle: 'Nama skillset tidak boleh kosong.',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    sp.saving = true;
    renderApp();
    try {
        await updateSkill(skillId, {
            name,
            role_id: roleId ? Number(roleId) : undefined,
        });
        sp.editingSkillId = null;
        sp.editingSkillName = '';
        sp.editingRoleId = null;
        await loadDosenData(true);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Memperbarui Skillset',
            subtitle: formatApiError(error, 'Tidak dapat memperbarui item skillset.'),
            buttonLabel: 'Oke',
        };
    } finally {
        sp.saving = false;
        renderApp();
    }
}

async function executeDosenDeleteSkill(skillId) {
    if (!skillId) return;
    state.dosen.skillsModal.saving = true;
    state.dosen.skillsPage.saving = true;
    renderApp();
    try {
        await deleteSkill(skillId);
        await loadDosenData(true);
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menghapus Skillset',
            subtitle: formatApiError(error, 'Tidak dapat menghapus item skillset ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.dosen.skillsModal.saving = false;
        state.dosen.skillsPage.saving = false;
        renderApp();
    }
}

async function loadAvailableStudents({ silent = false } = {}) {
    if (!silent) {
        state.teamManage.loadingAvailable = true;
        renderApp();
    }
    try {
        const res = await fetchAvailableStudents();
        state.teamManage.availableStudents = Array.isArray(res?.data) ? res.data : [];
    } catch {
        state.teamManage.availableStudents = [];
    } finally {
        state.teamManage.loadingAvailable = false;
        renderApp();
    }
}

function upsertTeamInState(updatedTeam) {
    if (!updatedTeam || !updatedTeam.id) return;
    const tid = Number(updatedTeam.id);
    if (Array.isArray(state.dosen.teams)) {
        const idx = state.dosen.teams.findIndex((t) => Number(t.id) === tid);
        if (idx >= 0) {
            state.dosen.teams[idx] = updatedTeam;
        }
    }
    if (Array.isArray(state.asprak.teams)) {
        const idx = state.asprak.teams.findIndex((t) => Number(t.id) === tid);
        if (idx >= 0) {
            state.asprak.teams[idx] = updatedTeam;
        }
    }
}

function isValidPendingTeamMember(teamId, scope) {
    const selectedStudentId = String(state.teamManage.selectedStudentId || '').trim();
    const selectedRoleId = String(state.teamManage.selectedRoleId || '').trim();
    if (!teamId || !selectedStudentId || !selectedRoleId) {
        return false;
    }

    const isAsprak = scope === 'asprak' || String(state.user?.user_role || '').toLowerCase() === 'assistant';
    const teams = isAsprak ? state.asprak.teams : state.dosen.teams;
    const roles = isAsprak ? state.asprak.roles : state.dosen.roles;

    const team = (teams || []).find((t) => Number(t.id) === Number(teamId));
    if (!team) return false;

    const members = Array.isArray(team.members) ? team.members : [];
    if (members.length >= 5) return false;

    const studentExists = (state.teamManage.availableStudents || []).some(
        (s) => Number(s.user_id) === Number(selectedStudentId)
    );
    if (!studentExists) return false;

    const pickedRole = (roles || []).find((r) => Number(r.id) === Number(selectedRoleId));
    if (!pickedRole) return false;

    const pickedCode = String(pickedRole.code || '').toUpperCase();
    const hasPm = members.some((m) => m.role && normalizeRoleCode(m.role.code || m.role.name) === 'PM');

    if (members.length === 4 && pickedCode === 'PM') {
        return false;
    }
    if (team.team_type === 'internal' && hasPm && pickedCode === 'PM') {
        return false;
    }

    return true;
}

function closeTeamDetailView() {
    state.modal = null;
    state.dosen.selectedTeamId = null;
    state.dosen.mobileSubpage = null;
    state.asprak.selectedTeamId = null;
    state.asprak.mobileSubpage = null;
    state.teamManage.selectedStudentId = '';
    state.teamManage.selectedRoleId = '';
}

async function executeTeamDetailDone(teamId, scope = 'dosen') {
    if (state.teamManage.busy) return;

    if (!isValidPendingTeamMember(teamId, scope)) {
        closeTeamDetailView();
        renderApp();
        return;
    }

    state.teamManage.busy = true;
    renderApp();
    try {
        const res = await addTeamMember(teamId, {
            user_id: Number(state.teamManage.selectedStudentId),
            role_id: Number(state.teamManage.selectedRoleId),
        });
        if (res?.data) {
            upsertTeamInState(res.data);
        }
        closeTeamDetailView();
        renderApp();

        if (String(state.user?.user_role || '').toLowerCase() === 'assistant') {
            await Promise.allSettled([loadAsprakData(true, true), loadAvailableStudents({ silent: true })]);
        } else {
            await Promise.allSettled([loadDosenData(true, true), loadAvailableStudents({ silent: true })]);
        }
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menambah Anggota',
            subtitle: formatApiError(error, 'Tidak dapat menambahkan anggota ke kelompok ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.teamManage.busy = false;
        renderApp();
    }
}

function addDraftCustomTeamMember() {
    const cf = state.teamManage.customForm;
    const studentId = Number(cf.selectedStudentId);
    if (!studentId || cf.members.length >= 5) return;

    const student = state.teamManage.availableStudents.find((s) => Number(s.user_id) === studentId);
    if (!student) return;
    if (cf.members.some((m) => Number(m.user_id) === studentId)) return;

    const isAsprak = String(state.user?.user_role || '').toLowerCase() === 'assistant';
    const roles = isAsprak ? (state.asprak.roles || []) : (state.dosen.roles || []);
    const pickedRole = cf.selectedRoleId ? roles.find((r) => Number(r.id) === Number(cf.selectedRoleId)) : null;
    const effectiveCode = String(pickedRole?.code || student.effective_role_code || '').toUpperCase();

    const hasPm = cf.members.some((m) => String(m.role_code || '').toUpperCase() === 'PM');
    if (cf.members.length === 4 && (!effectiveCode || effectiveCode === '-' || effectiveCode === 'PM')) {
        state.modal = {
            type: 'green-alert',
            title: 'Role Anggota Ke-5 Tidak Valid',
            subtitle: 'Anggota ke-5 pada tim harus memiliki role selain Project Manager (PM). Pilih role UIUX/FE/BE.',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    if (effectiveCode === 'PM' && hasPm) {
        state.modal = {
            type: 'green-alert',
            title: 'PM Sudah Ada',
            subtitle: 'Tim hanya boleh memiliki maksimal 1 Project Manager (PM).',
            buttonLabel: 'Oke',
        };
        renderApp();
        return;
    }

    cf.members.push({
        user_id: student.user_id,
        name: student.name || student.email,
        nim: student.nim || '-',
        role_id: pickedRole ? Number(pickedRole.id) : null,
        role_code: effectiveCode && effectiveCode !== '-' ? effectiveCode : null,
    });
    cf.selectedStudentId = '';
    cf.selectedRoleId = '';
    renderApp();
}

async function executeCreateCustomTeam(scope = 'dosen') {
    const cf = state.teamManage.customForm;
    cf.saving = true;
    renderApp();
    try {
        const payload = {
            name: String(cf.name || '').trim() || null,
            supervisor_id: cf.supervisor_id ? Number(cf.supervisor_id) : null,
            members: cf.members.map((m) => (m.role_id ? { user_id: m.user_id, role_id: m.role_id } : { user_id: m.user_id })),
        };
        const res = await createCustomTeam(payload);
        if (scope === 'asprak') {
            await loadAsprakData(true, true);
        } else {
            await loadDosenData(true, true);
        }
        await loadAvailableStudents({ silent: true });
        state.modal = {
            type: 'green-alert',
            title: 'Tim Custom Dibuat!',
            subtitle: res?.message || 'Tim custom berhasil dibuat.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Membuat Tim Custom',
            subtitle: formatApiError(error, 'Periksa kembali data tim dan anggota yang dipilih.'),
            buttonLabel: 'Oke',
        };
    } finally {
        cf.saving = false;
        renderApp();
    }
}

async function executeAddTeamMember(teamId) {
    if (!teamId || !state.teamManage.selectedStudentId || state.teamManage.busy) return;
    state.teamManage.busy = true;
    renderApp();
    try {
        const payload = {
            user_id: Number(state.teamManage.selectedStudentId),
        };
        if (state.teamManage.selectedRoleId) {
            payload.role_id = Number(state.teamManage.selectedRoleId);
        }
        const res = await addTeamMember(teamId, payload);
        state.teamManage.selectedStudentId = '';
        state.teamManage.selectedRoleId = '';
        if (res?.data) {
            upsertTeamInState(res.data);
        }

        if (String(state.user?.user_role || '').toLowerCase() === 'assistant') {
            await Promise.allSettled([loadAsprakData(true, true), loadAvailableStudents({ silent: true })]);
        } else {
            await Promise.allSettled([loadDosenData(true, true), loadAvailableStudents({ silent: true })]);
        }
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menambah Anggota',
            subtitle: formatApiError(error, 'Tidak dapat menambahkan anggota ke kelompok ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.teamManage.busy = false;
        renderApp();
    }
}

async function executeRemoveTeamMember(teamId, userId) {
    if (!teamId || !userId || state.teamManage.busy) return;
    state.teamManage.busy = true;
    renderApp();
    try {
        const res = await removeTeamMember(teamId, userId);
        if (res?.data) {
            upsertTeamInState(res.data);
        }
        if (String(state.user?.user_role || '').toLowerCase() === 'assistant') {
            await Promise.allSettled([loadAsprakData(true, true), loadAvailableStudents({ silent: true })]);
        } else {
            await Promise.allSettled([loadDosenData(true, true), loadAvailableStudents({ silent: true })]);
        }
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menghapus Anggota',
            subtitle: formatApiError(error, 'Tidak dapat mengeluarkan anggota dari kelompok ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        state.teamManage.busy = false;
        renderApp();
    }
}

async function loadAuditLogs(force = false) {
    const al = state.dosen.auditLogs;
    if (al.loading || (al.loaded && !force)) return;
    al.loading = true;
    al.error = '';
    renderApp();
    try {
        const res = await fetchAuditLogs({
            search: al.search || undefined,
            actor_role: al.actorRole || undefined,
            module: al.module || undefined,
            page: al.page || 1,
            per_page: 15,
        });
        al.items = Array.isArray(res?.data) ? res.data : [];
        al.meta = res?.meta || al.meta;
        al.loaded = true;
    } catch (error) {
        al.error = formatApiError(error, 'Gagal memuat audit log.');
    } finally {
        al.loading = false;
        renderApp();
    }
}

async function loadAuditLogDetail(logId) {
    const al = state.dosen.auditLogs;
    al.detailLoading = true;
    al.detail = null;
    renderApp();
    try {
        const res = await fetchAuditLogDetail(logId);
        al.detail = res?.data || null;
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Akses Audit Log Ditolak',
            subtitle: formatApiError(error, 'Tidak dapat membuka detail audit log ini.'),
            buttonLabel: 'Oke',
        };
    } finally {
        al.detailLoading = false;
        renderApp();
    }
}

async function executeDosenSaveTerms() {
    const tm = state.dosen.termsModal;
    tm.saving = true;
    renderApp();
    try {
        const res = await updateSettings({
            registration_terms: String(tm.terms || '').trim(),
            academic_year: String(tm.academicYear || '').trim(),
        });
        state.dosen.settings = res?.data || state.dosen.settings;
        state.modal = {
            type: 'green-alert',
            title: 'Pengaturan Disimpan',
            subtitle: 'Syarat pendaftaran dan tahun ajaran aktif berhasil diperbarui.',
            buttonLabel: 'Oke',
        };
    } catch (error) {
        state.modal = {
            type: 'green-alert',
            title: 'Gagal Menyimpan Pengaturan',
            subtitle: formatApiError(error, 'Tidak dapat memperbarui syarat pendaftaran.'),
            buttonLabel: 'Oke',
        };
    } finally {
        tm.saving = false;
        renderApp();
    }
}

boot();

import {
    renderGreenComplaintDetail,
    renderGreenComplaintsList,
    renderGreenStudentDirectory,
    renderGreenTeamResults,
} from './greenShared.js';

export {
    renderGreenComplaintDetail,
    renderGreenComplaintsList,
    renderGreenProjectFormCard,
} from './greenShared.js';

export function renderPractitionerView(state) {
    const p = state.practitioner;

    if (state.activeTab === 'practitioner-complaints') {
        return renderGreenComplaintsList(p.complaints, p.loading && !p.loaded, 'practitioner-open-complaint');
    }

    if (state.activeTab === 'practitioner-complaint-detail') {
        return renderGreenComplaintDetail(p.detailComplaint, p.detailComplaintLoading, {
            backAction: 'practitioner-back-complaints',
            reviewAction: 'practitioner-review-complaint',
            reviewingId: p.reviewingId,
        });
    }

    if (state.activeTab === 'practitioner-project') {
        return renderGreenTeamResults({
            scope: 'practitioner',
            canAssignAsprak: false,
            loading: p.loading,
            loaded: p.loaded,
            teams: p.teams,
            teamPage: p.teamPage,
            selectedTeamId: p.selectedTeamId,
            mobileSubpage: p.teamSubpage,
            projectForm: p.projectForm,
            projectSubmitting: p.projectSubmitting,
            complaints: p.complaints,
        });
    }

    const practName = state.user?.name || 'Praktisi';
    return renderGreenStudentDirectory({
        scope: 'practitioner',
        pageTitle: 'Selamat Datang',
        identityText: `${practName} (Praktisi)`,
        loading: p.loading,
        loaded: p.loaded,
        error: p.error,
        students: p.students,
        meta: p.meta,
        search: p.search,
        roles: p.roles,
        selectedUserId: p.selectedUserId,
        detailLoading: p.detailLoading,
        detail: p.detail,
        overrideEnabled: p.overrideEnabled,
        overrideRole1Id: p.overrideRole1Id,
        overrideRole2Id: p.overrideRole2Id,
        openRoleDropdown: p.openRoleDropdown,
        noteDraft: p.noteDraft,
        saving: p.saving,
    });
}

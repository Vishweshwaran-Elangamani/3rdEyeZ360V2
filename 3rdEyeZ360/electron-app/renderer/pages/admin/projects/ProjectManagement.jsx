import React from "react";
import { ProjectIcon, formatProjectSummary } from "./projectConstants";
import { useProjectManagement } from "./useProjectManagement";
import { ProjectMembersPane } from "./ProjectMembersPane";
import { ProjectActionModals } from "./ProjectModal";
import "../../../styles/admin/ProjectManagement.css";

export default function ProjectManagement() {
  const pm = useProjectManagement();

  return (
    <div className="adm-proj">
      <div className="adm-proj__header">
        <div>
          <h2 className="adm-proj__title">Project Management</h2>
          <p className="adm-proj__subtitle">
            Organize projects and control Candidate, Examiner, Interviewer, and Temporary Candidate
            membership.
          </p>
        </div>
        <button
          type="button"
          onClick={pm.openCreate}
          className="adm-proj__pill-btn adm-proj__new-btn"
        >
          <ProjectIcon type="plus" />
          New Project
        </button>
      </div>

      <div className="adm-proj__split">
        <aside className="adm-proj__card adm-proj__sidebar">
          <div className="adm-proj__sidebar-head">
            <div>
              <div className="adm-proj__field-label">Projects</div>
              <div className="adm-proj__total-label">{pm.projects.length} total</div>
            </div>
          </div>

          <div className="adm-proj__list">
            {pm.loading ? (
              <div className="adm-proj__loading">Loading projects...</div>
            ) : (
              pm.projects.map((project) => {
                const isActive = pm.selected?.project_id === project.project_id;
                return (
                  <button
                    key={project.project_id}
                    type="button"
                    onClick={() => pm.setSelected(project)}
                    className={`adm-proj__list-item ${
                      isActive ? "adm-proj__list-item--active" : ""
                    }`}
                  >
                    <div className="adm-proj__list-row">
                      <div className="adm-proj__folder-icon">
                        <ProjectIcon type="folder" />
                      </div>
                      <div className="adm-proj__list-meta">
                        <div className="adm-proj__list-name">{project.project_name}</div>
                        <div className="adm-proj__list-summary">
                          {formatProjectSummary(project)}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })
            )}

            {!pm.loading && !pm.projects.length ? (
              <div className="adm-proj__empty-list">
                <div className="adm-proj__empty-icon">
                  <ProjectIcon type="folder" />
                </div>
                No projects yet
              </div>
            ) : null}
          </div>
        </aside>

        <ProjectMembersPane
          selected={pm.selected}
          role={pm.role}
          activeRole={pm.activeRole}
          onSelectRole={(nextRole) => {
            pm.setRole(nextRole);
            pm.setSearch("");
            pm.setMemberFilter("mapped");
            pm.setSelectedIds([]);
          }}
          search={pm.search}
          onSearchChange={pm.setSearch}
          memberFilter={pm.memberFilter}
          onMemberFilterChange={(nextFilter) => {
            pm.setMemberFilter(nextFilter);
            pm.setSelectedIds([]);
          }}
          mappedIds={pm.mappedIds}
          mappedCount={pm.mappedCount}
          unmappedCount={pm.unmappedCount}
          filtered={pm.filtered}
          selectedIds={pm.selectedIds}
          setSelectedIds={pm.setSelectedIds}
          mappedSelected={pm.mappedSelected}
          availableSelected={pm.availableSelected}
          allVisibleSelected={pm.allVisibleSelected}
          membershipOverview={pm.membershipOverview}
          onRename={pm.openRename}
          onRequestDelete={(project) => pm.setModal({ type: "delete", project })}
          onShowMap={pm.showMap}
          onShowUnmap={pm.showUnmap}
        />
      </div>

      <ProjectActionModals
        modal={pm.modal}
        onClose={() => pm.setModal(null)}
        busy={pm.busy}
        selected={pm.selected}
        activeRole={pm.activeRole}
        projectName={pm.projectName}
        setProjectName={pm.setProjectName}
        mappingList={pm.mappingList}
        operationNames={pm.operationNames}
        membershipOverview={pm.membershipOverview}
        onCreate={pm.handleCreate}
        onRename={pm.handleRename}
        onDelete={pm.handleDelete}
        onMap={pm.handleMap}
        onUnmap={pm.handleUnmap}
      />
    </div>
  );
}

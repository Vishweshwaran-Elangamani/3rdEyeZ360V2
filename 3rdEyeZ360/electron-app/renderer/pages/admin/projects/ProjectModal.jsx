import React from "react";
import { ProjectIcon, formatProjectName, getUserId } from "./projectConstants";

function ProjectDialog({
  open,
  title,
  description,
  icon = "folder",
  tone = "primary",
  children,
  confirmText,
  cancelText = "Cancel",
  onConfirm,
  onClose,
  busy,
  confirmDisabled,
}) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="adm-proj__modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose?.();
      }}
    >
      <div className={`adm-proj__modal adm-proj__modal--${tone}`}>
        <div className="adm-proj__modal-head">
          <div className="adm-proj__modal-icon">
            <ProjectIcon type={icon} />
          </div>
          <div className="adm-proj__modal-copy">
            <h3 className="adm-proj__modal-title">{title}</h3>
            {description ? <p className="adm-proj__modal-desc">{description}</p> : null}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close"
            className="adm-proj__modal-close"
          >
            <ProjectIcon type="close" />
          </button>
        </div>

        {children ? <div className="adm-proj__modal-body">{children}</div> : null}

        <div className="adm-proj__modal-footer">
          {onConfirm ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={onClose}
                className="adm-proj__modal-cancel"
              >
                {cancelText}
              </button>
              <button
                type="button"
                disabled={busy || confirmDisabled}
                onClick={onConfirm}
                className={`adm-proj__modal-confirm ${
                  tone === "danger" ? "adm-proj__modal-confirm--danger" : ""
                }`}
              >
                {busy ? "Processing..." : confirmText}
              </button>
            </>
          ) : (
            <button type="button" onClick={onClose} className="adm-proj__modal-done">
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProjectActionModals({
  modal,
  onClose,
  busy,
  selected,
  activeRole,
  projectName,
  setProjectName,
  mappingList,
  operationNames,
  membershipOverview,
  onCreate,
  onRename,
  onDelete,
  onMap,
  onUnmap,
}) {
  return (
    <>
      <ProjectDialog
        open={modal?.type === "create"}
        title="Create project"
        description="Project names are stored in uppercase and may contain up to 20 characters."
        icon="plus"
        confirmText="Create Project"
        onConfirm={onCreate}
        onClose={onClose}
        busy={busy}
        confirmDisabled={!projectName.trim()}
      >
        <div className="adm-proj__field-label">Project name</div>
        <input
          autoFocus
          value={projectName}
          maxLength={20}
          onChange={(event) => setProjectName(formatProjectName(event.target.value))}
          placeholder="PROJECT NAME"
          className="adm-proj__name-input"
        />
        <div className="adm-proj__char-count">{projectName.length}/20</div>
      </ProjectDialog>

      <ProjectDialog
        open={modal?.type === "rename"}
        title="Rename project"
        description={`Update ${modal?.project?.project_name || "this project"}. Existing member mappings remain connected.`}
        icon="edit"
        confirmText="Save Changes"
        onConfirm={onRename}
        onClose={onClose}
        busy={busy}
        confirmDisabled={!projectName.trim() || projectName === modal?.project?.project_name}
      >
        <div className="adm-proj__field-label">New project name</div>
        <input
          autoFocus
          value={projectName}
          maxLength={20}
          onChange={(event) => setProjectName(formatProjectName(event.target.value))}
          className="adm-proj__name-input"
        />
        <div className="adm-proj__char-count">{projectName.length}/20</div>
      </ProjectDialog>

      <ProjectDialog
        open={modal?.type === "delete"}
        title={`Delete ${modal?.project?.project_name || "project"}?`}
        description="This action removes the active project and unmaps all Candidates, Examiners, Interviewers, and Temporary Candidates currently connected to the project."
        icon="trash"
        tone="danger"
        confirmText="Delete Project"
        onConfirm={onDelete}
        onClose={onClose}
        busy={busy}
      >
        <div className="adm-proj__danger-note">
          <strong className="adm-proj__danger-strong">
            This cannot be undone from this screen.
          </strong>
          User accounts and their other project memberships will not be deleted.
        </div>
      </ProjectDialog>

      <ProjectDialog
        open={modal?.type === "map"}
        title={`Map ${modal?.ids?.length || 0} ${modal?.ids?.length === 1 ? activeRole.singular : activeRole.plural}`}
        description={`Review current memberships before mapping to ${selected?.project_name}. Existing mappings are preserved.`}
        icon="users"
        confirmText={`Map to ${selected?.project_name || "Project"}`}
        onConfirm={onMap}
        onClose={onClose}
        busy={busy}
      >
        <div className="adm-proj__review-list">
          {mappingList.map((user) => {
            const userId = getUserId(user);
            const currentProjects = (membershipOverview[userId] || [])
              .filter((membership) => !membership.is_current)
              .map((membership) => membership.project_name);
            return (
              <div key={userId} className="adm-proj__review-item">
                <strong>{user.name || user.email}</strong>
                <div className="adm-proj__review-sub">
                  Currently mapped to:{" "}
                  {currentProjects.length ? currentProjects.join(", ") : "No other projects"}
                </div>
              </div>
            );
          })}
        </div>
      </ProjectDialog>

      <ProjectDialog
        open={modal?.type === "unmap"}
        title={`Unmap ${modal?.ids?.length || 0} ${modal?.ids?.length === 1 ? activeRole.singular : activeRole.plural}?`}
        description={`The selected users will be removed only from ${selected?.project_name}. Their accounts and other project memberships remain unchanged.`}
        icon="warning"
        tone="danger"
        confirmText="Unmap Members"
        onConfirm={onUnmap}
        onClose={onClose}
        busy={busy}
      >
        <div className="adm-proj__unmap-list">
          {operationNames.map((name) => (
            <div key={name} className="adm-proj__unmap-item">
              <span className="adm-proj__danger-text">
                <ProjectIcon type="close" size={14} />
              </span>
              {name}
            </div>
          ))}
        </div>
      </ProjectDialog>

      <ProjectDialog
        open={modal?.type === "result"}
        title={modal?.title}
        description={modal?.description}
        icon={modal?.tone === "danger" ? "warning" : "check"}
        tone={modal?.tone}
        onClose={onClose}
      />
    </>
  );
}

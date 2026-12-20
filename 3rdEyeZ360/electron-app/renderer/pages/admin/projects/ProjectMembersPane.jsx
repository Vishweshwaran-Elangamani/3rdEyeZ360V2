import React from "react";
import {
  ProjectIcon,
  ROLE_CONFIG,
  formatProjectSummary,
  getUserId,
} from "./projectConstants";

export function ProjectMembersPane({
  selected,
  role,
  activeRole,
  onSelectRole,
  search,
  onSearchChange,
  memberFilter,
  onMemberFilterChange,
  mappedIds,
  mappedCount,
  unmappedCount,
  filtered,
  selectedIds,
  setSelectedIds,
  mappedSelected,
  availableSelected,
  allVisibleSelected,
  membershipOverview,
  onRename,
  onRequestDelete,
  onShowMap,
  onShowUnmap,
}) {
  if (!selected) {
    return (
      <section className="adm-proj__card adm-proj__detail-card">
        <div className="adm-proj__empty-detail">
          <div>
            <div className="adm-proj__empty-detail-icon">
              <ProjectIcon type="users" size={26} />
            </div>
            <h3 className="adm-proj__empty-detail-title">Select a project</h3>
            <div>Choose a project from the left to manage members.</div>
          </div>
        </div>
      </section>
    );
  }

  const filterOptions = [
    { key: "mapped", label: "Mapped", count: mappedCount },
    { key: "unmapped", label: "Unmapped", count: unmappedCount },
  ];

  return (
    <section className="adm-proj__card adm-proj__detail-card">
      <div className="adm-proj__detail-inner">
        <div className="adm-proj__detail-head">
          <div>
            <div className="adm-proj__detail-title-row">
              <h3 className="adm-proj__detail-title">{selected.project_name}</h3>
              <span className="adm-proj__active-pill">ACTIVE</span>
            </div>
            <div className="adm-proj__detail-summary">{formatProjectSummary(selected)}</div>
          </div>

          <div className="adm-proj__action-group">
            <button
              type="button"
              onClick={() => onRename(selected)}
              className="adm-proj__pill-btn adm-proj__icon-btn"
            >
              <ProjectIcon type="edit" size={15} />
              Rename
            </button>
            <button
              type="button"
              onClick={() => onRequestDelete(selected)}
              className="adm-proj__pill-btn adm-proj__icon-btn adm-proj__delete-btn"
            >
              <ProjectIcon type="trash" size={15} />
              Delete
            </button>
          </div>
        </div>

        <div className="adm-proj__controls-bar">
          <div className="adm-proj__role-tabs">
            {ROLE_CONFIG.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectRole(item.key)}
                className={`adm-proj__pill-btn ${
                  role === item.key ? "adm-proj__pill-btn--active" : ""
                }`}
              >
                {item.label}{" "}
                <span className="adm-proj__role-count">{selected[item.countKey] || 0}</span>
              </button>
            ))}
          </div>

          <div className="adm-proj__search-wrap">
            <span className="adm-proj__search-icon">
              <ProjectIcon type="search" size={16} />
            </span>
            <input
              value={search}
              onChange={(event) => onSearchChange(event.target.value)}
              placeholder={`Search ${activeRole.plural} by name or email`}
              className="adm-proj__search-input"
            />
          </div>
        </div>

        <div className="adm-proj__filter-row">
          <div className="adm-proj__segment">
            {filterOptions.map((option) => {
              const isActive = memberFilter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => onMemberFilterChange(option.key)}
                  className={`adm-proj__segment-btn ${
                    isActive ? "adm-proj__segment-btn--active" : ""
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="adm-proj__segment-count">{option.count}</span>
                </button>
              );
            })}
          </div>
          <div className="adm-proj__filter-summary">
            {memberFilter === "mapped"
              ? `Showing ${mappedCount} mapped ${mappedCount === 1 ? activeRole.singular : activeRole.plural}`
              : `Showing ${unmappedCount} unmapped ${unmappedCount === 1 ? activeRole.singular : activeRole.plural}`}
          </div>
        </div>

        {selectedIds.length > 0 ? (
          <div className="adm-proj__bulk-bar">
            <div className="adm-proj__bulk-count">
              {selectedIds.length} selected{" "}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="adm-proj__clear-btn"
              >
                Clear
              </button>
            </div>
            <div className="adm-proj__action-group">
              {memberFilter === "unmapped" ? (
                <button
                  type="button"
                  disabled={!availableSelected.length}
                  onClick={onShowMap}
                  className="adm-proj__pill-btn adm-proj__pill-btn--active"
                >
                  Map selected ({availableSelected.length})
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!mappedSelected.length}
                  onClick={onShowUnmap}
                  className="adm-proj__pill-btn adm-proj__danger-text"
                >
                  Unmap selected ({mappedSelected.length})
                </button>
              )}
            </div>
          </div>
        ) : null}

        <div className="adm-proj__table-shell">
          <div className="adm-proj__table-head">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={(event) =>
                setSelectedIds(
                  event.target.checked
                    ? Array.from(new Set([...selectedIds, ...filtered.map(getUserId)]))
                    : selectedIds.filter((id) => !filtered.some((user) => getUserId(user) === id)),
                )
              }
              aria-label="Select visible users"
            />
            <div className="adm-proj__field-label">Name</div>
            <div className="adm-proj__field-label">Email</div>
            <div className="adm-proj__field-label">Other Projects</div>
            <div className="adm-proj__field-label">Status</div>
          </div>

          <div className="adm-proj__table-body">
            {filtered.map((user) => {
              const id = getUserId(user);
              const mapped = mappedIds.has(id);
              const checked = selectedIds.includes(id);
              const otherProjects = (membershipOverview[id] || [])
                .filter((membership) => !membership.is_current)
                .map((membership) => membership.project_name);
              const otherLabel = otherProjects.length ? otherProjects.join(", ") : "—";

              return (
                <label
                  key={id}
                  className={`adm-proj__member-row ${checked ? "adm-proj__member-row--checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) =>
                      setSelectedIds((current) =>
                        event.target.checked
                          ? [...current, id]
                          : current.filter((value) => value !== id),
                      )
                    }
                  />
                  <div className="adm-proj__member-user">
                    <div
                      className={`adm-proj__member-avatar ${
                        mapped ? "adm-proj__member-avatar--mapped" : ""
                      }`}
                    >
                      {String(user.name || user.email || "U")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <strong className="adm-proj__member-name">{user.name || "Unnamed user"}</strong>
                  </div>
                  <div className="adm-proj__member-email">{user.email}</div>
                  <div title={otherProjects.join(", ")} className="adm-proj__member-other">
                    {otherLabel}
                  </div>
                  <span
                    className={`adm-proj__member-badge ${
                      mapped ? "adm-proj__member-badge--mapped" : ""
                    }`}
                  >
                    {mapped ? "Mapped" : "Available"}
                  </span>
                </label>
              );
            })}

            {!filtered.length ? (
              <div className="adm-proj__table-empty">
                No {memberFilter} {activeRole.plural} match the current search.
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

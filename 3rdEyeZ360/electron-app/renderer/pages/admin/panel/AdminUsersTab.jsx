import React from "react";
import { safeText } from "../utils/adminUtils";
import { GhostButton, GradientButton, UserCard, UserListRow, ViewToggle } from "../ui";
import { userLabelForTab } from "./useAdminPanelData";

export function AdminUsersTab({
  tab,
  users,
  filtered,
  pagedUsers,
  rowMessage,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  userView,
  onChangeUserView,
  onOpenBulkUpload,
  onOpenCreateModal,
  onToggleUserStatus,
  onResendPasswordEmail,
  sendingEmailFor,
}) {
  const activeCount = users.filter((u) => u.status === "Active").length;
  const disabledCount = users.length - activeCount;

  const statusChips = [
    { key: "all", label: "All", count: users.length, tone: "accent" },
    { key: "active", label: "Active", count: activeCount, tone: "success" },
    { key: "disabled", label: "Disabled", count: disabledCount, tone: "danger" },
  ];

  return (
    <div>
      <div className="adm-panel__page-head">
        <div>
          <h2 className="adm-panel__page-title">
            {tab}
            <span className="adm-panel__count-badge">
              {filtered.length}
              {filtered.length !== users.length ? ` of ${users.length}` : ""}
            </span>
          </h2>
          <p className="adm-panel__page-sub">Create, search and manage {tab.toLowerCase()}.</p>
        </div>

        <div className="adm-panel__page-actions">
          <GhostButton onClick={onOpenBulkUpload} className="adm-panel__bulk-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Bulk Upload Users
          </GhostButton>
          <GradientButton onClick={onOpenCreateModal} className="adm-panel__create-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create {userLabelForTab(tab)}
          </GradientButton>
        </div>
      </div>

      {rowMessage ? (
        <div className="adm-panel__toast" role="status">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {safeText(rowMessage)}
        </div>
      ) : null}

      <div className="adm-panel__toolbar">
        <div className="adm-panel__search-wrap">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="adm-panel__search-icon">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder={`Search ${tab.toLowerCase()} by name or email...`}
            className="adm-panel__search-input"
          />
        </div>

        <div className="adm-panel__chips">
          {statusChips.map((chip) => {
            const isActive = statusFilter === chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                onClick={() => onStatusFilterChange(chip.key)}
                className={`adm-panel__chip adm-panel__chip--${chip.tone} ${
                  isActive ? "adm-panel__chip--active" : ""
                }`}
              >
                {chip.label}
                <span className="adm-panel__chip-count">{chip.count}</span>
              </button>
            );
          })}
        </div>

        <ViewToggle value={userView} onChange={onChangeUserView} />
      </div>

      {filtered.length === 0 ? (
        <div className="adm-panel__card adm-panel__empty-box">
          {users.length === 0
            ? `No ${tab.toLowerCase()} yet.`
            : "No results match your search or filter."}
        </div>
      ) : userView === "list" ? (
        <div className="adm-panel__card adm-panel__card--visible">
          <div className="adm-panel__list-scroll">
            <div className="adm-panel__users-thead">
              <span>User</span>
              <span>Joined</span>
              <span>Status</span>
              <span className="adm-panel__align-right">Actions</span>
            </div>
            {pagedUsers.map((u) => (
              <UserListRow
                key={u.user_id || u.userid}
                u={u}
                onToggleStatus={onToggleUserStatus}
                onResendEmail={onResendPasswordEmail}
                sendingEmailFor={sendingEmailFor}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="adm-panel__users-grid">
          {pagedUsers.map((u) => (
            <UserCard
              key={u.user_id || u.userid}
              u={u}
              onToggleStatus={onToggleUserStatus}
              onResendEmail={onResendPasswordEmail}
              sendingEmailFor={sendingEmailFor}
            />
          ))}
        </div>
      )}
    </div>
  );
}

import React from "react";
import { TABS } from "../utils/adminUtils";
import { LogoutButton, ThemeToggle } from "../ui";

const TAB_ICONS = {
  Dashboard: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  ),
  Candidates: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Examiners: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  "Project Management": (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M3 7h7l2 2h9v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M3 7V5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v2" />
    </svg>
  ),
  Exams: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <path d="M9 10h6M9 14h4" />
    </svg>
  ),
  "Audit Logs": (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  ),
};

export function AdminHeaderBar({
  user,
  theme,
  onToggleTheme,
  tab,
  onSelectTab,
  headerCollapsed,
}) {
  return (
    <>
      <header
        className={`admin-header adm-panel__header ${
          headerCollapsed ? "adm-panel__header--collapsed" : ""
        }`}
      >
        <div className="adm-panel__brand">
          <span className="adm-panel__brand-title">3rdEyeZ360</span>
          <span className="adm-panel__brand-sub">Admin Panel</span>
        </div>

        <div className="adm-panel__header-actions">
          {user?.name ? (
            <div className="adm-panel__user-pill">
              <div className="brand-gradient adm-panel__avatar">
                {String(user.name).charAt(0).toUpperCase()}
              </div>
              <span className="admin-user-name adm-panel__user-name">{user.name}</span>
            </div>
          ) : null}
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          <LogoutButton />
        </div>
      </header>

      <div
        className={`admin-tabs admin-tab-strip adm-panel__tabs ${
          headerCollapsed ? "adm-panel__tabs--collapsed" : ""
        }`}
      >
        {TABS.map((tabName) => {
          const isActive = tab === tabName;
          return (
            <button
              key={tabName}
              type="button"
              onClick={() => onSelectTab(tabName)}
              className={`admin-tab-button adm-panel__tab-btn ${
                isActive ? "adm-panel__tab-btn--active" : ""
              }`}
            >
              {TAB_ICONS[tabName] || TAB_ICONS.Candidates}
              {tabName}
            </button>
          );
        })}
      </div>
    </>
  );
}

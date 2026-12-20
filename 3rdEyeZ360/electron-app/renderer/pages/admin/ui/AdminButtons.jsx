import React, { useState } from "react";
import useAuthStore from "../../../store/authStore";
import { logoutAdminSession } from "../../../services/api/adminApi";
import "../../../styles/admin/AdminUI.css";

export function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={`adm-toggle ${isDark ? "adm-toggle--dark" : "adm-toggle--light"}`}
    >
      <span className="adm-toggle__star adm-toggle__star--alpha" aria-hidden="true" />
      <span className="adm-toggle__star adm-toggle__star--beta" aria-hidden="true" />
      <span className="adm-toggle__star adm-toggle__star--gamma" aria-hidden="true" />
      <span className="adm-toggle__knob" aria-hidden="true">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="adm-toggle__icon adm-toggle__icon--moon">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="adm-toggle__icon adm-toggle__icon--sun">
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="2" x2="12" y2="4" />
          <line x1="12" y1="20" x2="12" y2="22" />
          <line x1="4.93" y1="4.93" x2="6.34" y2="6.34" />
          <line x1="17.66" y1="17.66" x2="19.07" y2="19.07" />
          <line x1="2" y1="12" x2="4" y2="12" />
          <line x1="20" y1="12" x2="22" y2="12" />
          <line x1="4.93" y1="19.07" x2="6.34" y2="17.66" />
          <line x1="17.66" y1="6.34" x2="19.07" y2="4.93" />
        </svg>
      </span>
    </button>
  );
}

export function LogoutButton() {
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const { refreshToken } = useAuthStore.getState();
      if (refreshToken) {
        try {
          await logoutAdminSession(refreshToken);
        } catch (error) {
          console.warn("Logout API failed, clearing local session anyway:", error);
        }
      }
    } finally {
      localStorage.removeItem("app-screen");
      localStorage.removeItem("auth-storage");
      localStorage.removeItem("exam-storage");
      useAuthStore.getState().clearAuth();
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={loading}
      aria-label="Sign out"
      title="Sign out"
      className="adm-logout-btn"
    >
      {loading ? (
        <span className="adm-logout-btn__spinner" aria-hidden="true" />
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="adm-logout-btn__glyph">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      )}
    </button>
  );
}

export function GhostButton({ children, onClick, disabled, className = "", style }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`adm-btn adm-btn--ghost ${className}`.trim()}
      style={style}
    >
      {children}
    </button>
  );
}

export function GradientButton({
  children,
  onClick,
  disabled,
  gradient,
  glow,
  className = "",
  style,
}) {
  const dynamicVars = {};
  if (gradient) dynamicVars["--btn-bg"] = gradient;
  if (glow) dynamicVars["--btn-glow"] = glow;
  const mergedStyle =
    style || Object.keys(dynamicVars).length > 0 ? { ...dynamicVars, ...style } : undefined;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`cta-shine adm-btn adm-btn--gradient ${className}`.trim()}
      style={mergedStyle}
    >
      <span className="adm-btn__content">{children}</span>
    </button>
  );
}

const VIEW_OPTIONS = [
  {
    key: "grid",
    label: "Grid",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    key: "list",
    label: "List",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <line x1="8" y1="6" x2="21" y2="6" />
        <line x1="8" y1="12" x2="21" y2="12" />
        <line x1="8" y1="18" x2="21" y2="18" />
        <circle cx="4" cy="6" r="1" fill="currentColor" />
        <circle cx="4" cy="12" r="1" fill="currentColor" />
        <circle cx="4" cy="18" r="1" fill="currentColor" />
      </svg>
    ),
  },
];

export function ViewToggle({ value, onChange }) {
  return (
    <div aria-label="View options" className="adm-view-toggle">
      {VIEW_OPTIONS.map((option) => (
        <button
          key={option.key}
          type="button"
          onClick={() => onChange(option.key)}
          aria-pressed={value === option.key}
          title={`${option.label} view`}
          className={`adm-view-toggle__btn ${
            value === option.key ? "adm-view-toggle__btn--active" : ""
          }`}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Pagination({
  page,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [25, 50, 100],
  sticky = false,
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = totalItems ? (safePage - 1) * pageSize + 1 : 0;
  const end = Math.min(safePage * pageSize, totalItems);
  const pageNumbers = Array.from(new Set([1, safePage - 1, safePage, safePage + 1, totalPages]))
    .filter((n) => n >= 1 && n <= totalPages)
    .sort((a, b) => a - b);

  return (
    <div
      className={`adm-pagination ${sticky ? "admin-sticky-pagination adm-pagination--sticky" : ""}`.trim()}
    >
      <div className="adm-pagination__info">
        Showing{" "}
        <strong className="adm-pagination__strong">
          {start}-{end}
        </strong>{" "}
        of <strong className="adm-pagination__strong">{totalItems}</strong>
      </div>

      <div className="adm-pagination__controls">
        <label className="adm-pagination__rows-label">Rows</label>
        <select
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
          className="adm-pagination__select"
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size} className="adm-pagination__option">
              {size}
            </option>
          ))}
        </select>

        <GhostButton
          disabled={safePage === 1}
          onClick={() => onPageChange(safePage - 1)}
          className="adm-pagination__nav-btn"
        >
          Previous
        </GhostButton>

        {pageNumbers.map((num, idx) => (
          <React.Fragment key={num}>
            {idx > 0 && num - pageNumbers[idx - 1] > 1 ? (
              <span className="adm-pagination__ellipsis">…</span>
            ) : null}
            <button
              type="button"
              onClick={() => onPageChange(num)}
              aria-current={safePage === num ? "page" : undefined}
              className={`adm-pagination__page-btn ${
                safePage === num ? "adm-pagination__page-btn--active" : ""
              }`}
            >
              {num}
            </button>
          </React.Fragment>
        ))}

        <GhostButton
          disabled={safePage === totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className="adm-pagination__nav-btn"
        >
          Next
        </GhostButton>
      </div>
    </div>
  );
}

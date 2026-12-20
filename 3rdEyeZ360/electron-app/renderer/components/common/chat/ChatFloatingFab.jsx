import React from "react";

export function ChatFloatingFab({ themeAttr, unreadCount, onToggle }) {
  return (
    <button
      type="button"
      data-theme={themeAttr}
      onClick={onToggle}
      title="Open chat"
      className="chat-win__fab"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="chat-win__fab-icon"
      >
        <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z" />
        <line x1="8" y1="9" x2="16" y2="9" />
        <line x1="8" y1="13" x2="13" y2="13" />
      </svg>
      {unreadCount > 0 ? (
        <span className="chat-win__fab-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
      ) : null}
    </button>
  );
}

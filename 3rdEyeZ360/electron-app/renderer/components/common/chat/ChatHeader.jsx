import React from "react";

const CONVERSATION_OPTIONS = [
  { type: "PRIVATE", label: "Private" },
  { type: "GENERAL", label: "Common" },
];

export function ChatHeader({
  connected,
  heading,
  canSwitchConversation,
  effectiveType,
  effectiveCandidateId,
  unreadByType,
  loading,
  embedded,
  onSelectConversation,
  onReload,
  onClose,
}) {
  return (
    <div className="chat-win__header">
      <span
        title={connected ? "Connected" : "Reconnecting"}
        aria-label={connected ? "Connected" : "Reconnecting"}
        className={`chat-win__conn-dot ${
          connected ? "chat-win__conn-dot--live" : "chat-win__conn-dot--idle"
        }`}
      />

      <div className="chat-win__heading">{heading}</div>

      {canSwitchConversation ? (
        <div className="chat-win__switcher">
          {CONVERSATION_OPTIONS.map((option) => {
            const isActive = effectiveType === option.type;
            const privateUnavailable = option.type === "PRIVATE" && !effectiveCandidateId;
            const unreadCount = Number(unreadByType[option.type] || 0);

            return (
              <button
                key={option.type}
                type="button"
                disabled={privateUnavailable}
                onClick={() => {
                  if (!privateUnavailable) onSelectConversation(option.type);
                }}
                className={`chat-win__switch-btn ${
                  isActive ? "chat-win__switch-btn--active" : ""
                }`}
              >
                <span>{option.label}</span>
                {unreadCount > 0 ? (
                  <span
                    aria-label={`${unreadCount} unread ${option.label.toLowerCase()} messages`}
                    className="chat-win__unread-pill"
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      <button
        type="button"
        onClick={onReload}
        title="Reload messages"
        className={`chat-win__icon-btn ${loading ? "chat-win__icon-btn--busy" : ""}`}
      >
        ↻
      </button>

      {!embedded ? (
        <button
          type="button"
          onClick={onClose}
          title="Close chat"
          className="chat-win__icon-btn chat-win__icon-btn--close"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

import React from "react";

function formatTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function ChatMessageItem({
  message,
  id,
  ownMessage,
  isMenuOpen,
  isDeleting,
  onRegisterNode,
  onScrollToMessage,
  onOpenAttachment,
  onToggleMenu,
  onReply,
  onEdit,
  onRequestDelete,
}) {
  const hasAttachments =
    !message.isdeleted && Array.isArray(message.attachments) && message.attachments.length > 0;

  return (
    <div
      ref={(node) => onRegisterNode(message.messageid, node)}
      className={`chat-win__msg ${ownMessage ? "chat-win__msg--own" : "chat-win__msg--other"}`}
    >
      {!ownMessage ? (
        <div className="chat-win__sender">{message.sendername || message.senderrole}</div>
      ) : null}

      <div
        className={`chat-win__bubble ${
          ownMessage ? "chat-win__bubble--own" : "chat-win__bubble--other"
        }`}
      >
        {message.replyto ? (
          <button
            type="button"
            onClick={() => onScrollToMessage(message.replyto.messageid)}
            className={`chat-win__reply-quote ${
              ownMessage ? "chat-win__reply-quote--own" : "chat-win__reply-quote--other"
            }`}
          >
            <div className="chat-win__reply-sender">{message.replyto.sendername}</div>
            <div className="chat-win__reply-preview">{message.replyto.messagepreview}</div>
          </button>
        ) : null}

        <div className="chat-win__msg-text">
          {message.isdeleted ? (
            <span className="chat-win__deleted-text">This message was deleted.</span>
          ) : (
            message.message
          )}
        </div>

        {hasAttachments ? (
          <div
            className={`chat-win__attachments ${
              message.message ? "chat-win__attachments--spaced" : ""
            }`}
          >
            {message.attachments.map((attachment) => (
              <button
                key={attachment.attachmentid}
                type="button"
                onClick={() => onOpenAttachment(attachment)}
                className={`chat-win__attachment-btn ${
                  ownMessage ? "chat-win__attachment-btn--own" : "chat-win__attachment-btn--other"
                }`}
              >
                <span className="chat-win__attachment-icon" aria-hidden="true">
                  {String(attachment.contenttype || "").startsWith("image/") ? "▧" : "▤"}
                </span>
                <span className="chat-win__attachment-meta">
                  <span className="chat-win__attachment-name">{attachment.filename}</span>
                  <span className="chat-win__attachment-size">
                    {(Number(attachment.size || 0) / 1024).toFixed(1)} KB
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div
        className={`chat-win__meta-row ${
          ownMessage ? "chat-win__meta-row--own" : "chat-win__meta-row--other"
        }`}
      >
        <span className="chat-win__timestamp">
          {formatTime(message.createdat)}
          {message.editedat && !message.isdeleted ? " · Edited" : ""}
        </span>

        {!message.isdeleted ? (
          <div className="chat-win__action-wrap">
            <button
              type="button"
              title="Message actions"
              aria-label="Message actions"
              onClick={() => onToggleMenu(id)}
              className="chat-win__menu-trigger"
            >
              ⋮
            </button>

            {isMenuOpen ? (
              <div
                className={`chat-win__action-menu ${
                  ownMessage ? "chat-win__action-menu--own" : "chat-win__action-menu--other"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onReply(message)}
                  className="chat-win__menu-item"
                >
                  Reply
                </button>

                {ownMessage ? (
                  <button
                    type="button"
                    onClick={() => onEdit(message)}
                    className="chat-win__menu-item"
                  >
                    Edit
                  </button>
                ) : null}

                {ownMessage ? (
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => onRequestDelete(message)}
                    className="chat-win__menu-item chat-win__menu-item--danger"
                  >
                    {isDeleting ? "Deleting..." : "Delete"}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

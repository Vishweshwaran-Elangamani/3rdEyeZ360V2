import React, { useRef } from "react";

export function ChatComposer({
  input,
  onInputChange,
  editingMessage,
  replyTarget,
  selectedFiles,
  uploading,
  uploadProgress,
  sending,
  editing,
  connected,
  onStopEditing,
  onClearReply,
  onAddFiles,
  onRemoveFile,
  onSubmit,
}) {
  const fileInputRef = useRef(null);
  const attachDisabled = Boolean(editingMessage) || uploading || selectedFiles.length >= 5;
  const sendDisabled =
    (!input.trim() && selectedFiles.length === 0) || sending || editing || uploading || !connected;

  return (
    <>
      {editingMessage ? (
        <div className="chat-win__context-bar">
          <div className="chat-win__context-copy">
            <div className="chat-win__context-title">Editing message</div>
            <div className="chat-win__context-preview">{editingMessage.message}</div>
          </div>
          <button
            type="button"
            onClick={onStopEditing}
            title="Cancel edit"
            className="chat-win__context-close"
          >
            ×
          </button>
        </div>
      ) : replyTarget ? (
        <div className="chat-win__context-bar">
          <div className="chat-win__context-copy">
            <div className="chat-win__context-title">Replying to {replyTarget.sendername}</div>
            <div className="chat-win__context-preview">{replyTarget.messagepreview}</div>
          </div>
          <button
            type="button"
            onClick={onClearReply}
            title="Cancel reply"
            className="chat-win__context-close"
          >
            ×
          </button>
        </div>
      ) : null}

      {!editingMessage && selectedFiles.length > 0 ? (
        <div className="chat-win__files-bar">
          {selectedFiles.map((file, index) => (
            <div key={`${file.name}-${file.lastModified}-${index}`} className="chat-win__file-chip">
              <span className="chat-win__file-icon" aria-hidden="true">
                ▤
              </span>
              <span className="chat-win__file-name">{file.name}</span>
              <span className="chat-win__file-size">{(file.size / 1024).toFixed(1)} KB</span>
              <button
                type="button"
                onClick={() => onRemoveFile(index)}
                disabled={uploading}
                aria-label={`Remove ${file.name}`}
                className="chat-win__file-remove"
              >
                ×
              </button>
            </div>
          ))}

          {uploading ? (
            <div className="chat-win__upload-track">
              <div
                className="chat-win__upload-fill"
                style={{ "--upload-progress": `${uploadProgress}%` }}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      <div
        className={`chat-win__composer ${
          replyTarget ? "chat-win__composer--no-top-border" : ""
        }`.trim()}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.csv,.docx,.xlsx"
          onChange={(event) => {
            onAddFiles(event.target.files);
            event.target.value = "";
          }}
          className="chat-win__hidden-input"
        />

        <button
          type="button"
          title="Add attachments"
          disabled={attachDisabled}
          onClick={() => fileInputRef.current?.click()}
          className="chat-win__attach-btn"
        >
          +
        </button>

        <textarea
          value={input}
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void onSubmit();
            }
          }}
          rows={1}
          maxLength={1000}
          placeholder={
            editingMessage
              ? "Edit your message..."
              : replyTarget
                ? "Write a reply..."
                : "Type a message..."
          }
          className="chat-win__textarea"
        />

        <button
          type="button"
          onClick={() => void onSubmit()}
          disabled={sendDisabled}
          className="chat-win__send-btn"
        >
          {sending || editing || uploading ? "…" : editingMessage ? "✓" : "➤"}
        </button>
      </div>
    </>
  );
}

import React, { useCallback, useEffect, useRef, useState } from "react";
import useAuthStore from "../../../store/authStore";
import useSocket from "../../../hooks/useSocket";
import useExamChat from "../../../hooks/useExamChat";
import { ChatHeader } from "./ChatHeader";
import { ChatMessageItem } from "./ChatMessageItem";
import { ChatComposer } from "./ChatComposer";
import { ChatDeleteModal } from "./ChatDeleteModal";
import { ChatFloatingFab } from "./ChatFloatingFab";
import { useChatNotifications } from "./useChatNotifications";
import "../../../styles/common/ChatWindow.css";

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      return value;
    }
  }
  return null;
}

export default function ChatWindow({
  examId,
  assessmentId = null,
  candidateId = null,
  selectedUserId = null,
  selectedUserName = null,
  currentUser: currentUserProp = null,
  token: tokenProp = null,
  conversationType = "PRIVATE",
  allowConversationSwitch = true,
  title = null,
  embedded = true,
  theme = null,
  initialUnreadCounts = null,
}) {
  const storeUser = useAuthStore((state) => state.user);
  const storeToken = useAuthStore((state) => state.accessToken);
  const currentUser = currentUserProp || storeUser || {};
  const accessToken = tokenProp || storeToken;
  const socket = useSocket(accessToken);

  const isInterviewSession =
    String(examId || "")
      .toUpperCase()
      .startsWith("INTEX-") ||
    String(assessmentId || "")
      .toUpperCase()
      .startsWith("INTASM-") ||
    currentUser?.role === "TemporaryCandidate" ||
    currentUser?.role === "Interviewer";

  const canSwitchConversation = Boolean(allowConversationSwitch) && !isInterviewSession;

  const effectiveCandidateId = pick(
    candidateId,
    selectedUserId,
    currentUser?.role === "Candidate" || currentUser?.role === "TemporaryCandidate"
      ? currentUser?.userid || currentUser?.user_id
      : null,
  );
  const initialConversationType = isInterviewSession
    ? "PRIVATE"
    : String(conversationType || "PRIVATE").toUpperCase();

  const [conversationOverride, setConversationOverride] = useState({
    base: initialConversationType,
    value: null,
  });
  const activeConversationType =
    conversationOverride.base === initialConversationType && conversationOverride.value
      ? conversationOverride.value
      : initialConversationType;
  const effectiveType = isInterviewSession ? "PRIVATE" : activeConversationType;
  const currentUserId = pick(currentUser?.userid, currentUser?.user_id);

  const [input, setInput] = useState("");
  const [open, setOpen] = useState(Boolean(embedded));
  const [seenCount, setSeenCount] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionMenuId, setActionMenuId] = useState(null);

  const bottomRef = useRef(null);
  const messageRefs = useRef({});

  const { unreadByType, clearUnreadForType } = useChatNotifications({
    socket,
    examId,
    assessmentId,
    effectiveCandidateId,
    effectiveType,
    currentUserId,
    canSwitchConversation,
    isInterviewSession,
    initialUnreadCounts,
  });

  const {
    messages,
    loading,
    sending,
    editing,
    deletingMessageId,
    selectedFiles,
    uploading,
    uploadProgress,
    error,
    replyTarget,
    editingMessage,
    beginReply,
    clearReplyTarget,
    beginEdit,
    cancelEdit,
    editMessage,
    deleteMessage,
    addFiles,
    removeFile,
    clearFiles,
    uploadAttachments,
    openAttachment,
    clearError,
    reload,
    sendMessage,
  } = useExamChat({
    socket,
    accessToken,
    examId,
    assessmentId,
    candidateId: effectiveCandidateId,
    conversationType: effectiveType,
    enabled:
      Boolean(open && examId) && (effectiveType === "GENERAL" || Boolean(effectiveCandidateId)),
  });

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, open]);

  const handleSelectConversation = (nextType) => {
    setActionMenuId(null);
    setDeleteTarget(null);
    setInput("");
    clearReplyTarget();
    cancelEdit();
    clearFiles();
    clearError();
    setConversationOverride({ base: initialConversationType, value: nextType });
    clearUnreadForType(nextType);
  };

  const handleBeginEdit = (message) => {
    setActionMenuId(null);
    beginEdit(message);
    setInput(message.message || "");
  };

  const handleStopEditing = () => {
    cancelEdit();
    setInput("");
  };

  const handleSubmit = async () => {
    const text = input.trim();

    if (editingMessage) {
      if (!text) return;
      if (await editMessage(text)) setInput("");
      return;
    }

    if (!text && selectedFiles.length === 0) return;

    try {
      const attachments = selectedFiles.length ? await uploadAttachments(selectedFiles) : [];
      if (await sendMessage(text, attachments)) {
        setInput("");
        clearFiles();
      }
    } catch (uploadError) {
      console.warn("Chat attachment upload failed:", uploadError);
    }
  };

  const registerMessageNode = useCallback((messageId, node) => {
    if (messageId) messageRefs.current[messageId] = node;
  }, []);

  const scrollToMessage = (messageId) => {
    const node = messageRefs.current[messageId];
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    const glowColor =
      window.getComputedStyle(node).getPropertyValue("--t-accent-soft").trim() ||
      "rgba(124, 140, 255, 0.2)";
    node.animate(
      [
        { boxShadow: `0 0 0 0 ${glowColor}` },
        { boxShadow: `0 0 0 4px ${glowColor}` },
        { boxShadow: `0 0 0 0 ${glowColor}` },
      ],
      { duration: 900 },
    );
  };

  const heading =
    title ||
    (effectiveType === "GENERAL"
      ? "Common chat"
      : currentUser?.role === "TemporaryCandidate"
        ? "Chat with interviewer"
        : currentUser?.role === "Candidate"
          ? "Chat with examiner"
          : `Chat with ${selectedUserName || effectiveCandidateId || "candidate"}`);

  const themeAttr =
    theme?.name === "light" ? "light" : theme?.name === "dark" ? "dark" : undefined;
  const unreadFloating = open ? 0 : Math.max(0, messages.length - seenCount);

  const emptyText = isInterviewSession
    ? currentUser?.role === "TemporaryCandidate"
      ? "No messages yet. Use this private chat to message your interviewer."
      : "No messages yet. Use this private chat to message the candidate."
    : "No messages yet. Use this chat for assessment-related communication.";

  const panel = (
    <div
      data-theme={themeAttr}
      className={`chat-win ${embedded ? "chat-win--embedded" : "chat-win--floating"}`}
    >
      <ChatHeader
        connected={Boolean(socket?.connected)}
        heading={heading}
        canSwitchConversation={canSwitchConversation}
        effectiveType={effectiveType}
        effectiveCandidateId={effectiveCandidateId}
        unreadByType={unreadByType}
        loading={loading}
        embedded={embedded}
        onSelectConversation={handleSelectConversation}
        onReload={reload}
        onClose={() => {
          setSeenCount(messages.length);
          setOpen(false);
        }}
      />

      {error ? (
        <button type="button" onClick={clearError} className="chat-win__error">
          {error}
        </button>
      ) : null}

      <div className="chat-win__messages">
        {loading && messages.length === 0 ? (
          <div className="chat-win__loading">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="chat-win__empty">{emptyText}</div>
        ) : (
          messages.map((message, index) => {
            const ownMessage = Boolean(
              currentUserId && String(message.senderid) === String(currentUserId),
            );
            const id = message.messageid || message.clientmessageid || `${index}`;

            return (
              <ChatMessageItem
                key={id}
                message={message}
                id={id}
                ownMessage={ownMessage}
                isMenuOpen={actionMenuId === id}
                isDeleting={deletingMessageId === message.messageid}
                onRegisterNode={registerMessageNode}
                onScrollToMessage={scrollToMessage}
                onOpenAttachment={openAttachment}
                onToggleMenu={(msgId) =>
                  setActionMenuId((current) => (current === msgId ? null : msgId))
                }
                onReply={(msg) => {
                  setActionMenuId(null);
                  beginReply(msg);
                }}
                onEdit={handleBeginEdit}
                onRequestDelete={(msg) => {
                  setActionMenuId(null);
                  setDeleteTarget(msg);
                }}
              />
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <ChatComposer
        input={input}
        onInputChange={setInput}
        editingMessage={editingMessage}
        replyTarget={replyTarget}
        selectedFiles={selectedFiles}
        uploading={uploading}
        uploadProgress={uploadProgress}
        sending={sending}
        editing={editing}
        connected={Boolean(socket?.connected)}
        onStopEditing={handleStopEditing}
        onClearReply={clearReplyTarget}
        onAddFiles={addFiles}
        onRemoveFile={removeFile}
        onSubmit={handleSubmit}
      />

      <ChatDeleteModal
        deleteTarget={deleteTarget}
        isDeleting={Boolean(deleteTarget && deletingMessageId === deleteTarget.messageid)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          const deleted = await deleteMessage(deleteTarget.messageid);
          if (deleted) setDeleteTarget(null);
        }}
      />
    </div>
  );

  if (embedded) return panel;

  return (
    <>
      <ChatFloatingFab
        themeAttr={themeAttr}
        unreadCount={unreadFloating}
        onToggle={() => {
          setSeenCount(messages.length);
          setOpen((value) => !value);
        }}
      />
      {open ? <div className="chat-win__floating-shell">{panel}</div> : null}
    </>
  );
}

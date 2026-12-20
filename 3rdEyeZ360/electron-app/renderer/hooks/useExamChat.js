import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  appendUnique,
  buildChatHistoryPath,
  emitSocketWithAck,
  fetchChatHistoryApi,
  normalizeMessage,
} from "../utils/chatUtils";
import { useChatAttachments } from "./useChatAttachments";

export default function useExamChat({
  socket,
  accessToken,
  examId,
  assessmentId = null,
  candidateId = null,
  conversationType = "PRIVATE",
  enabled = true,
  historyLimit = 50,
}) {
  const normalizedType = String(conversationType || "PRIVATE").toUpperCase();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [replyTarget, setReplyTarget] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [editing, setEditing] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState(null);
  const mountedRef = useRef(true);
  const latestConversationRef = useRef({ examId, candidateId, normalizedType });

  useEffect(() => {
    latestConversationRef.current = { examId, candidateId, normalizedType };
  }, [examId, candidateId, normalizedType]);

  const attachmentsApi = useChatAttachments({
    examId,
    normalizedType,
    candidateId,
    assessmentId,
    accessToken,
    setError,
  });

  const roomPayload = useMemo(
    () => ({
      examid: examId,
      assessmentid: assessmentId || undefined,
      candidateid: normalizedType === "PRIVATE" ? candidateId || undefined : undefined,
      conversationtype: normalizedType,
    }),
    [examId, assessmentId, candidateId, normalizedType],
  );

  const historyPath = useMemo(
    () => buildChatHistoryPath({ examId, candidateId, assessmentId, normalizedType, historyLimit }),
    [examId, candidateId, assessmentId, normalizedType, historyLimit],
  );

  const loadHistory = useCallback(async () => {
    if (!enabled || !accessToken || !historyPath) {
      setMessages([]);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const normalizedRows = await fetchChatHistoryApi(historyPath, accessToken);
      if (mountedRef.current) setMessages(normalizedRows);
    } catch (requestError) {
      if (mountedRef.current) {
        setError(
          requestError?.response?.data?.detail ||
            requestError?.message ||
            "Unable to load chat history.",
        );
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [enabled, accessToken, historyPath]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      setMessages([]);
      setReplyTarget(null);
      setEditingMessage(null);
      setError("");
      void loadHistory();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadHistory]);

  useEffect(() => {
    if (!enabled || !socket || !examId) return undefined;
    if (normalizedType === "PRIVATE" && !candidateId) return undefined;

    let disposed = false;
    let retryTimer = null;

    const sameConversation = (message) => {
      const current = latestConversationRef.current;
      if (!message || String(message.examid) !== String(current.examId)) return false;
      if (message.conversationtype !== current.normalizedType) return false;
      if (
        current.normalizedType === "PRIVATE" &&
        String(message.candidateid) !== String(current.candidateId)
      ) {
        return false;
      }
      return true;
    };

    const joinRoom = (attempt = 0) => {
      if (disposed || !socket.connected) return;
      socket.timeout(5000).emit("chat_join", roomPayload, (timeoutError, result) => {
        if (disposed) return;
        if (!timeoutError && result?.success !== false) {
          if (mountedRef.current) setError("");
          return;
        }
        if (attempt < 4) {
          window.clearTimeout(retryTimer);
          retryTimer = window.setTimeout(() => joinRoom(attempt + 1), 500 * (attempt + 1));
          return;
        }
        if (mountedRef.current) {
          setError(result?.error || timeoutError?.message || "Unable to join the chat room.");
        }
      });
    };

    const onMessageCreated = (incoming) => {
      const message = normalizeMessage(incoming);
      if (sameConversation(message)) setMessages((prev) => appendUnique(prev, message));
    };

    const onMessageEdited = (incoming) => {
      const message = normalizeMessage(incoming);
      if (!message?.messageid || !sameConversation(message)) return;
      setMessages((prev) =>
        prev.map((item) =>
          String(item.messageid) === String(message.messageid) ? { ...item, ...message } : item,
        ),
      );
    };

    const onMessageDeleted = (incoming) => {
      const message = normalizeMessage(incoming);
      if (!message?.messageid || !sameConversation(message)) return;
      setMessages((prev) =>
        prev.map((item) =>
          String(item.messageid) === String(message.messageid) ? { ...item, ...message } : item,
        ),
      );
      setEditingMessage((curr) =>
        String(curr?.messageid) === String(message.messageid) ? null : curr,
      );
    };

    const onChatError = (payload) => {
      if (mountedRef.current) setError(payload?.error || "Chat connection failed.");
    };

    socket.on("connect", joinRoom);
    socket.on("chat_message_created", onMessageCreated);
    socket.on("chat_message_edited", onMessageEdited);
    socket.on("chat_message_deleted", onMessageDeleted);
    socket.on("chat_error", onChatError);

    if (socket.connected) joinRoom();

    return () => {
      disposed = true;
      window.clearTimeout(retryTimer);
      socket.off("connect", joinRoom);
      socket.off("chat_message_created", onMessageCreated);
      socket.off("chat_message_edited", onMessageEdited);
      socket.off("chat_message_deleted", onMessageDeleted);
      socket.off("chat_error", onChatError);
    };
  }, [enabled, socket, examId, candidateId, normalizedType, roomPayload]);

  const beginReply = useCallback((message) => {
    const normalized = normalizeMessage(message);
    if (!normalized?.messageid) return;
    setReplyTarget({
      messageid: normalized.messageid,
      sendername: normalized.sendername || "Unknown",
      senderrole: normalized.senderrole || "Candidate",
      messagepreview: String(normalized.message || "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 240),
    });
  }, []);

  const clearReplyTarget = useCallback(() => setReplyTarget(null), []);

  const beginEdit = useCallback((message) => {
    const normalized = normalizeMessage(message);
    if (!normalized?.messageid) return;
    setReplyTarget(null);
    setEditingMessage(normalized);
  }, []);

  const cancelEdit = useCallback(() => setEditingMessage(null), []);

  const editMessage = useCallback(
    async (value) => {
      const cleaned = String(value || "").trim();
      if (!editingMessage?.messageid || !cleaned || editing) return false;
      if (!socket?.connected) {
        setError("Chat is disconnected. Please try again after it reconnects.");
        return false;
      }
      setEditing(true);
      setError("");
      try {
        const result = await emitSocketWithAck(
          socket,
          "chat_edit_message",
          { messageid: editingMessage.messageid, message: cleaned },
          "Message edit timed out.",
        );
        if (result?.success === false) throw new Error(result.error || "Unable to edit message.");
        if (mountedRef.current) setEditingMessage(null);
        return true;
      } catch (editError) {
        if (mountedRef.current) setError(editError?.message || "Unable to edit message.");
        return false;
      } finally {
        if (mountedRef.current) setEditing(false);
      }
    },
    [socket, editingMessage, editing],
  );

  const deleteMessage = useCallback(
    async (messageId) => {
      if (!messageId || deletingMessageId) return false;
      if (!socket?.connected) {
        setError("Chat is disconnected. Please try again after it reconnects.");
        return false;
      }
      setDeletingMessageId(messageId);
      setError("");
      try {
        const result = await emitSocketWithAck(
          socket,
          "chat_delete_message",
          { messageid: messageId },
          "Message delete timed out.",
        );
        if (result?.success === false) throw new Error(result.error || "Unable to delete message.");
        return true;
      } catch (deleteError) {
        if (mountedRef.current) setError(deleteError?.message || "Unable to delete message.");
        return false;
      } finally {
        if (mountedRef.current) setDeletingMessageId(null);
      }
    },
    [socket, deletingMessageId],
  );

  const sendMessage = useCallback(
    async (value, attachments = []) => {
      const cleaned = String(value || "").trim();
      if ((!cleaned && attachments.length === 0) || sending) return false;
      if (!socket?.connected) {
        setError("Chat is disconnected. Please try again after it reconnects.");
        return false;
      }
      if (!examId || (normalizedType === "PRIVATE" && !candidateId)) {
        setError("Conversation information is unavailable.");
        return false;
      }

      setSending(true);
      setError("");
      const clientMessageId =
        globalThis.crypto?.randomUUID?.() ||
        `CHAT-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const payload = {
        examid: examId,
        assessmentid: assessmentId || undefined,
        candidateid: normalizedType === "PRIVATE" ? candidateId : undefined,
        conversationtype: normalizedType,
        message: cleaned,
        clientmessageid: clientMessageId,
        replyto: replyTarget || undefined,
        attachments,
      };

      try {
        const result = await emitSocketWithAck(
          socket,
          "chat_send_message",
          payload,
          "Chat send timed out.",
        );
        if (result?.success === false) throw new Error(result.error || "Unable to send message.");
        if (mountedRef.current) setReplyTarget(null);
        return true;
      } catch (sendError) {
        if (mountedRef.current) setError(sendError?.message || "Unable to send message.");
        return false;
      } finally {
        if (mountedRef.current) setSending(false);
      }
    },
    [socket, examId, assessmentId, candidateId, normalizedType, sending, replyTarget],
  );

  return {
    messages,
    loading,
    sending,
    editing,
    deletingMessageId,
    error,
    replyTarget,
    editingMessage,
    beginReply,
    clearReplyTarget,
    beginEdit,
    cancelEdit,
    editMessage,
    deleteMessage,
    clearError: () => setError(""),
    reload: loadHistory,
    sendMessage,
    ...attachmentsApi,
  };
}

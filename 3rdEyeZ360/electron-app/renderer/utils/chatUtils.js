import apiClient from "../services/api/apiClient";

export function messageKey(message) {
  return (
    message?.messageid ||
    message?.message_id ||
    message?.clientmessageid ||
    message?.client_message_id ||
    `${message?.senderid || message?.sender_id || "unknown"}:${message?.createdat || message?.created_at || "unknown"}:${message?.message || ""}`
  );
}

export function normalizeReply(reply) {
  if (!reply) return null;
  return {
    messageid: reply.messageid || reply.message_id || null,
    sendername: reply.sendername || reply.sender_name || "Unknown",
    senderrole: reply.senderrole || reply.sender_role || "Candidate",
    messagepreview: String(reply.messagepreview || reply.message_preview || "Message unavailable"),
  };
}

export function normalizeMessage(message) {
  if (!message) return null;
  return {
    ...message,
    messageid: message.messageid || message.message_id || null,
    clientmessageid: message.clientmessageid || message.client_message_id || null,
    conversationid: message.conversationid || message.conversation_id || null,
    conversationtype: String(
      message.conversationtype || message.conversation_type || "",
    ).toUpperCase(),
    examid: message.examid || message.exam_id || null,
    assessmentid: message.assessmentid || message.assessment_id || null,
    candidateid: message.candidateid || message.candidate_id || null,
    examinerid: message.examinerid || message.examiner_id || null,
    senderid: message.senderid || message.sender_id || null,
    sendername:
      message.sendername ||
      message.sender_name ||
      message.senderemail ||
      message.sender_email ||
      "Unknown",
    senderrole: message.senderrole || message.sender_role || "Unknown",
    message: String(message.message || ""),
    replyto: normalizeReply(message.replyto || message.reply_to),
    createdat: message.createdat || message.created_at || null,
    editedat: message.editedat || message.edited_at || null,
    editedby: message.editedby || message.edited_by || null,
    isdeleted: Boolean(message.isdeleted || message.is_deleted),
    deletedat: message.deletedat || message.deleted_at || null,
    deletedby: message.deletedby || message.deleted_by || null,
    attachments: Array.isArray(message.attachments) ? message.attachments : [],
  };
}

export function appendUnique(messages, incoming) {
  const normalized = normalizeMessage(incoming);
  if (!normalized) return messages;
  const key = messageKey(normalized);
  const index = messages.findIndex((message) => messageKey(message) === key);
  if (index < 0) return [...messages, normalized];
  const next = [...messages];
  next[index] = { ...next[index], ...normalized };
  return next;
}

export function buildChatHistoryPath({
  examId,
  candidateId,
  assessmentId,
  normalizedType,
  historyLimit,
}) {
  if (!examId) return null;
  if (normalizedType === "GENERAL") {
    return `/api/chat/exams/${encodeURIComponent(examId)}/general?limit=${historyLimit}`;
  }
  if (!candidateId) return null;
  const query = new window.URLSearchParams({ limit: String(historyLimit) });
  if (assessmentId) query.set("assessment_id", String(assessmentId));
  return `/api/chat/exams/${encodeURIComponent(examId)}/candidates/${encodeURIComponent(candidateId)}?${query.toString()}`;
}

export async function fetchChatHistoryApi(path, accessToken) {
  const { data } = await apiClient.get(path, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
  });
  const rows = Array.isArray(data) ? data : Array.isArray(data?.messages) ? data.messages : [];
  return rows.map(normalizeMessage).filter(Boolean);
}

export async function uploadChatAttachmentsApi(formData, accessToken, onProgress) {
  const { data } = await apiClient.post("/api/chat/attachments", formData, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    onUploadProgress: (event) => {
      if (event.total) onProgress(Math.round((event.loaded * 100) / event.total));
    },
  });
  return Array.isArray(data?.attachments) ? data.attachments : [];
}

export async function downloadChatAttachmentApi(downloadUrl, accessToken) {
  const { data } = await apiClient.get(downloadUrl, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    responseType: "blob",
  });
  return data;
}

export function emitSocketWithAck(socket, eventName, payload, timeoutMessage) {
  return new Promise((resolve) => {
    socket.timeout(10000).emit(eventName, payload, (timeoutError, response) =>
      resolve(
        timeoutError
          ? { success: false, error: timeoutMessage }
          : response || { success: false, error: "No response." },
      ),
    );
  });
}

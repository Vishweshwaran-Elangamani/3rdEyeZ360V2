import { useEffect, useState } from "react";

export function useChatNotifications({
  socket,
  examId,
  assessmentId,
  effectiveCandidateId,
  effectiveType,
  currentUserId,
  canSwitchConversation,
  isInterviewSession,
  initialUnreadCounts,
}) {
  const [unreadByType, setUnreadByType] = useState(() => ({
    PRIVATE: Number(initialUnreadCounts?.PRIVATE || 0),
    GENERAL: isInterviewSession ? 0 : Number(initialUnreadCounts?.GENERAL || 0),
  }));

  useEffect(() => {
    if (!socket || !examId) return undefined;

    const roomPayloads = [
      ...(canSwitchConversation || effectiveType === "GENERAL"
        ? [{ examid: examId, conversationtype: "GENERAL" }]
        : []),
      ...(effectiveCandidateId
        ? [
            {
              examid: examId,
              assessmentid: assessmentId || undefined,
              candidateid: effectiveCandidateId,
              conversationtype: "PRIVATE",
            },
          ]
        : []),
    ];

    if (roomPayloads.length === 0) return undefined;

    const joinNotificationRooms = () => {
      roomPayloads.forEach((payload) => socket.emit("chat_join", payload));
    };

    const onIncomingForNotification = (incoming) => {
      const messageExamId = incoming?.examid || incoming?.exam_id;
      const type = String(
        incoming?.conversationtype || incoming?.conversation_type || "",
      ).toUpperCase();
      const incomingCandidateId = incoming?.candidateid || incoming?.candidate_id || null;
      const senderId = incoming?.senderid || incoming?.sender_id || null;

      if (String(messageExamId) !== String(examId)) return;
      if (!["PRIVATE", "GENERAL"].includes(type)) return;
      if (!canSwitchConversation && type === "GENERAL") return;
      if (senderId && currentUserId && String(senderId) === String(currentUserId)) return;
      if (
        type === "PRIVATE" &&
        String(incomingCandidateId || "") !== String(effectiveCandidateId || "")
      ) {
        return;
      }
      if (type === effectiveType) return;

      setUnreadByType((current) => ({
        ...current,
        [type]: Number(current[type] || 0) + 1,
      }));
    };

    if (socket.connected) joinNotificationRooms();
    socket.on("connect", joinNotificationRooms);
    socket.on("chat_message_created", onIncomingForNotification);

    return () => {
      socket.off("connect", joinNotificationRooms);
      socket.off("chat_message_created", onIncomingForNotification);
    };
  }, [
    socket,
    examId,
    assessmentId,
    effectiveCandidateId,
    effectiveType,
    currentUserId,
    canSwitchConversation,
  ]);

  const clearUnreadForType = (type) => {
    setUnreadByType((current) => ({ ...current, [type]: 0 }));
  };

  return { unreadByType, clearUnreadForType };
}

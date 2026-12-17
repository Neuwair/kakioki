"use client";
import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import type {
  UseChatActionsProps,
  UseChatActionsReturn
} from "@/types/types-chat";
import { useCallback, useEffect, useRef, useState } from "react";

export function useChatActions({
  selectedFriend,
  blockState,
  chatError,
  blockFriend,
  unblockFriend,
  removeFriend,
  nukeMessages,
  setSendError,
  onRemoved
}: UseChatActionsProps): UseChatActionsReturn {
  const [isUpdatingBlock, setIsUpdatingBlock] = useState(false);
  const [isRemovingFriend, setIsRemovingFriend] = useState(false);
  const [isNukingMessages, setIsNukingMessages] = useState(false);
  const [isNukeDialogOpen, setIsNukeDialogOpen] = useState(false);
  const [chatAlert, setChatAlert] = useState<string | null>(null);
  const [chatAlertAnimation, setChatAlertAnimation] = useState<
    "bounce-in" | "bounce-out" | null
  >(null);

  const previousChatErrorRef = useRef<string | null>(null);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      if (chatError) {
        setChatAlert(chatError);
        if (chatError === "Conversation messages cleared") {
          setChatAlertAnimation("bounce-in");
        } else {
          setChatAlertAnimation(null);
        }
      } else if (
        previousChatErrorRef.current === "Conversation messages cleared"
      ) {
        setChatAlertAnimation("bounce-out");
        window.setTimeout(() => {
          setChatAlert(null);
          setChatAlertAnimation(null);
        }, KAKIOKI_CONFIG.ui.chatAnimationDurationMs);
      } else {
        setChatAlert(null);
        setChatAlertAnimation(null);
      }

      previousChatErrorRef.current = chatError;
    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [chatError]);

  const handleToggleBlock = useCallback(async () => {
    if (!selectedFriend) {
      return;
    }
    setIsUpdatingBlock(true);
    try {
      const success = blockState.blockedBySelf
        ? await unblockFriend()
        : await blockFriend();
      if (!success) {
        setSendError("Unable to update block status");
      } else {
        setSendError(null);
      }
    } finally {
      setIsUpdatingBlock(false);
    }
  }, [
    blockFriend,
    blockState.blockedBySelf,
    selectedFriend,
    unblockFriend,
    setSendError
  ]);

  const handleRemoveFriend = useCallback(async () => {
    if (!selectedFriend) {
      return;
    }
    setIsRemovingFriend(true);
    try {
      const success = await removeFriend();
      if (success) {
        onRemoved();
      } else {
        setSendError("Unable to remove friend");
      }
    } finally {
      setIsRemovingFriend(false);
    }
  }, [onRemoved, removeFriend, selectedFriend, setSendError]);

  const handleNukeMessages = useCallback(() => {
    if (!selectedFriend) {
      return;
    }
    setIsNukeDialogOpen(true);
  }, [selectedFriend]);

  const executeNukeMessages = useCallback(async () => {
    if (!selectedFriend || !nukeMessages) {
      return;
    }
    setIsNukeDialogOpen(false);
    setIsNukingMessages(true);
    try {
      const success = await nukeMessages();
      if (!success) {
        setSendError("Unable to clear conversation messages");
      } else {
        setSendError(null);
      }
    } finally {
      setIsNukingMessages(false);
    }
  }, [nukeMessages, selectedFriend, setSendError]);

  const closeNukeDialog = useCallback(() => {
    setIsNukeDialogOpen(false);
  }, []);

  return {
    isUpdatingBlock,
    isRemovingFriend,
    isNukingMessages,
    isNukeDialogOpen,
    chatAlert,
    chatAlertAnimation,
    handleToggleBlock,
    handleRemoveFriend,
    handleNukeMessages,
    executeNukeMessages,
    closeNukeDialog
  };
}

"use client";

import { KAKIOKI_CONFIG } from "@/config/kakioki-config";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import { EmojiPicker } from "@/modules/chat/components/chat-emoji-picker";
import { SettingsSubmitActions } from "@/modules/settings/interface/settings-buttons";
import { TimedAlertMessage } from "@/modules/settings/components/settings-alert-globe";
import { useTimedAlert } from "@/modules/settings/hooks/use-global-alert";
import { updateProfile } from "@/modules/settings/lib/profile-update";
import type { User } from "@/types/types-media";
import { faFaceSmile } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

export function ProfileBioEditor({
  user,
  isLoading,
  refreshCurrentUser
}: {
  user: User | null;
  isLoading: boolean;
  refreshCurrentUser: () => Promise<void>;
}) {
  const initialBio = user?.bio || "";
  const [bio, setBio] = useState(initialBio);
  const [originalBio, setOriginalBio] = useState(initialBio);
  const [isEditingBio, setIsEditingBio] = useState(false);
  const [isSavingBio, setIsSavingBio] = useState(false);
  const [isEmojiPickerOpen, setIsEmojiPickerOpen] = useState(false);
  const [bioCursorPosition, setBioCursorPosition] = useState<number | null>(
    null
  );
  const bioAlert = useTimedAlert();

  const bioEditRef = useRef<HTMLDivElement>(null);
  const bioTextareaRef = useRef<HTMLTextAreaElement>(null);
  const bioEmojiButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isLoading) return;

    const currentBio = user?.bio || KAKIOKI_CONFIG.account.defaultBio;
    const timeoutId = window.setTimeout(() => {
      setBio(currentBio);
      setOriginalBio(currentBio);
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [isLoading, user?.bio]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const emojiPicker = document.querySelector(".kakioki-emoji-picker");

      if (emojiPicker?.contains(target)) return;

      setIsEmojiPickerOpen(false);
      if (bioEditRef.current && !bioEditRef.current.contains(target)) {
        setBio(originalBio);
        setIsEditingBio(false);
      }
    };

    if (isEditingBio) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isEditingBio, originalBio]);

  useLayoutEffect(() => {
    if (!isEditingBio || !bioTextareaRef.current) return;

    bioTextareaRef.current.focus();
    const length = bioTextareaRef.current.value.length;
    bioTextareaRef.current.selectionStart = length;
    bioTextareaRef.current.selectionEnd = length;
    setBioCursorPosition(length);
  }, [isEditingBio]);

  const saveBio = async () => {
    setIsSavingBio(true);
    try {
      const { ok } = await updateProfile({ biography: bio });
      if (ok) {
        setIsEditingBio(false);
        setOriginalBio(bio);
        await refreshCurrentUser();
      } else {
        bioAlert.showError("Failed to save biography");
      }
    } catch {
      bioAlert.showError("Network error");
    } finally {
      setIsSavingBio(false);
    }
  };

  const cancelBioEdit = () => {
    setBio(originalBio);
    setIsEditingBio(false);
  };

  const handleBioKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveBio();
    } else if (event.key === "Escape") {
      event.preventDefault();
      cancelBioEdit();
    }
  };

  return (
    <div className="flex min-w-0 flex-2 flex-col justify-center">
      <div className="h-full min-w-0">
        {isEditingBio ? (
          <div className="flex flex-col gap-4" ref={bioEditRef}>
            <div className="flex flex-row-reverse items-center gap-4">
              <textarea
                ref={bioTextareaRef}
                value={bio}
                onChange={(event) => {
                  setBio(event.target.value);
                  setBioCursorPosition(event.target.selectionStart);
                }}
                onSelect={(event) => {
                  setBioCursorPosition(
                    (event.target as HTMLTextAreaElement).selectionStart
                  );
                }}
                onKeyDown={handleBioKeyDown}
                maxLength={100}
                className="input global-font cursor-text resize-none"
                placeholder="Enter your biography"
              />
              <div className="hidden flex-row md:flex">
                <button
                  ref={bioEmojiButtonRef}
                  type="button"
                  onClick={() => setIsEmojiPickerOpen((previous) => !previous)}
                  aria-label={
                    isEmojiPickerOpen
                      ? "Close emoji picker"
                      : "Open emoji picker"
                  }
                  className="btn"
                >
                  <FontAwesomeIcon aria-hidden="true" icon={faFaceSmile} />
                </button>
              </div>
            </div>
            <TimedAlertMessage alert={bioAlert} />
            <SettingsSubmitActions
              onCancel={cancelBioEdit}
              onSave={saveBio}
              isSaving={isSavingBio}
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              const currentBio = user?.bio || KAKIOKI_CONFIG.account.defaultBio;
              setBio(currentBio);
              setOriginalBio(currentBio);
              setIsEditingBio(true);
            }}
            className="glass btn"
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            aria-label="Edit biography"
          >
            {isLoading ? "" : bio || KAKIOKI_CONFIG.account.defaultBio}
          </button>
        )}
      </div>
      <EmojiPicker
        isOpen={isEmojiPickerOpen}
        triggerRef={bioEmojiButtonRef}
        placement="below"
        desktopOnly
        onEmojiSelect={(emoji) => {
          setBio((previousBio) => {
            const insertAt =
              bioTextareaRef.current?.selectionStart ??
              bioCursorPosition ??
              previousBio.length;
            const newBio =
              previousBio.slice(0, insertAt) +
              emoji.native +
              previousBio.slice(insertAt);
            const nextCursorPosition = insertAt + emoji.native.length;

            window.requestAnimationFrame(() => {
              if (bioTextareaRef.current) {
                bioTextareaRef.current.focus();
                bioTextareaRef.current.selectionStart = nextCursorPosition;
                bioTextareaRef.current.selectionEnd = nextCursorPosition;
              }
            });
            setBioCursorPosition(nextCursorPosition);
            return newBio;
          });
        }}
        onClickOutside={() => setIsEmojiPickerOpen(false)}
      />
    </div>
  );
}

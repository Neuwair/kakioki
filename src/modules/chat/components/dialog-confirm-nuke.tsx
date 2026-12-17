"use client";
import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";
import type { NukeConfirmDialogProps } from "@/types/types-chat";
import React from "react";

export const NukeConfirmDialog: React.FC<NukeConfirmDialogProps> = ({
  isOpen,
  onCancel,
  onConfirm
}) => {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nuke-dialog-title"
        aria-describedby="nuke-dialog-description"
        className="glass"
      >
        <div className="flex flex-col">
          <h3
            id="nuke-dialog-title"
            className="font-title flex items-center justify-center"
          >
            Nuke messages
          </h3>

          <p id="nuke-dialog-description" className="font-sub-title p-4">
            This will permanently delete the entire conversation history for
            both users. Be careful, this action cannot be undone.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <button
            type="button"
            onClick={onConfirm}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            className="btn-accept btn"
          >
            Nuke message history
          </button>

          <button
            type="button"
            onClick={onCancel}
            onPointerDown={handleBouncePressPointerDown}
            onKeyDown={handleBouncePressKeyDown}
            className="btn-cancel btn"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

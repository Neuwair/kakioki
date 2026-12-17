"use client";

import {
  handleBouncePressKeyDown,
  handleBouncePressPointerDown
} from "@/lib/client/ui/bounce-press";

export function SettingsSubmitActions({
  onCancel,
  onSave,
  isSaving
}: {
  onCancel: () => void;
  onSave?: () => void;
  isSaving: boolean;
}) {
  return (
    <div className="flex flex-col-reverse gap-2">
      <button
        type="button"
        onClick={onCancel}
        onPointerDown={handleBouncePressPointerDown}
        onKeyDown={handleBouncePressKeyDown}
        className="btn-cancel btn"
      >
        Cancel
      </button>
      <button
        type={onSave ? "button" : "submit"}
        onClick={onSave}
        onPointerDown={handleBouncePressPointerDown}
        onKeyDown={handleBouncePressKeyDown}
        disabled={isSaving}
        className="btn-accept btn"
      >
        {isSaving ? (
          <span className="flex items-center justify-center gap-2">
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent"
              aria-hidden="true"
            />
            Saving...
          </span>
        ) : (
          "Save"
        )}
      </button>
    </div>
  );
}

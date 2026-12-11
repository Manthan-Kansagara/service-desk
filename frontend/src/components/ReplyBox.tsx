import { useId, useState, type FormEvent, type KeyboardEvent } from "react";

import type { UserResponse } from "../api/types";
import { cx, focusRing } from "../lib/requestOptions";
import { Avatar } from "./Avatar";
import { LoaderIcon, SendIcon } from "./icons";

export interface ReplyBoxProps {
  currentUser: UserResponse;
  onSubmit: (body: string) => Promise<void>;
  submitting?: boolean;
  error?: string | null;
  disabled?: boolean;
  maxLength?: number;
}

export function ReplyBox({
  currentUser,
  onSubmit,
  submitting = false,
  error = null,
  disabled = false,
  maxLength = 2000,
}: ReplyBoxProps) {
  const [draft, setDraft] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const fieldId = useId();
  const hintId = useId();

  const trimmed = draft.trim();
  const canSend = trimmed.length > 0 && !submitting && !disabled;
  const visibleError = validationError ?? error;

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (submitting || disabled) return;
    if (!trimmed || trimmed.length > maxLength) {
      setValidationError(`Comment must be between 1 and ${maxLength} characters.`);
      return;
    }

    setValidationError(null);
    try {
      await onSubmit(trimmed);
      setDraft("");
    } catch {
      // Keep the draft intact so the user can retry without retyping.
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      void submit();
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      {visibleError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {visibleError}
        </div>
      )}

      <div className="flex gap-3">
        <Avatar
          name={currentUser.full_name}
          size="md"
          decorative
          className="hidden sm:inline-flex"
        />
        <div className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white shadow-sm transition-colors focus-within:border-indigo-600 focus-within:ring-2 focus-within:ring-indigo-600/20">
          <label htmlFor={fieldId} className="sr-only">
            Add a comment
          </label>
          <textarea
            id={fieldId}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              if (validationError) setValidationError(null);
            }}
            onKeyDown={onKeyDown}
            rows={3}
            maxLength={maxLength}
            disabled={disabled || submitting}
            placeholder="Write a reply..."
            aria-describedby={hintId}
            className="block w-full resize-y rounded-t-lg bg-transparent px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed"
          />
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-2 py-2 pl-3.5">
            <p id={hintId} className="text-xs text-slate-500">
              <span className="hidden sm:inline">
                <kbd className="font-sans">Ctrl</kbd> + <kbd className="font-sans">Enter</kbd> to
                send
              </span>
            </p>
            <button
              type="submit"
              disabled={!canSend}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none",
                focusRing,
              )}
            >
              {submitting ? (
                <LoaderIcon size={14} className="animate-spin" />
              ) : (
                <SendIcon size={14} />
              )}
              {submitting ? "Posting..." : "Post Comment"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

import { useId, useState, type FormEvent, type KeyboardEvent } from "react";

import type { UserResponse } from "../api/types";
import { cx, focusRing } from "../lib/requestOptions";
import { AmbientStars } from "./AmbientStars";
import { Avatar } from "./Avatar";
import { LoaderIcon, SendIcon } from "./icons";

export interface ReplyBoxProps {
  currentUser: UserResponse;
  onSubmit: (body: string, isInternal: boolean) => Promise<void>;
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
  const [isInternal, setIsInternal] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const fieldId = useId();
  const hintId = useId();
  const internalToggleId = useId();

  const isAdmin = currentUser.role === "admin";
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
      await onSubmit(trimmed, isAdmin ? isInternal : false);
      setDraft("");
      setIsInternal(false);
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
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300"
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
        <div
          className={cx(
            "relative min-w-0 flex-1 overflow-hidden rounded-xl border bg-white/95 shadow-sm backdrop-blur-md transition-all focus-within:ring-2 dark:bg-slate-900/85",
            isInternal
              ? "border-amber-300 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/40 focus-within:border-amber-500 focus-within:ring-amber-500/20 focus-within:shadow-[0_8px_24px_-6px_rgba(245,158,11,0.2)] dark:border-amber-700/80 dark:from-amber-950/35 dark:via-slate-900/85 dark:to-amber-950/25"
              : "border-slate-300 bg-gradient-to-br from-white via-sky-50/35 to-amber-50/30 focus-within:border-sky-500 focus-within:ring-sky-500/20 focus-within:shadow-[0_8px_24px_-6px_rgba(14,165,233,0.18)] dark:border-slate-700 dark:from-slate-900/85 dark:via-slate-900/85 dark:to-indigo-950/35 dark:focus-within:border-indigo-400 dark:focus-within:ring-indigo-400/20 dark:focus-within:shadow-[0_8px_24px_-6px_rgba(99,102,241,0.2)]",
          )}
        >
          <div
            aria-hidden="true"
            className={cx(
              "pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent to-transparent",
              isInternal ? "via-amber-400/80" : "via-sky-400/60 dark:via-indigo-400/60",
            )}
          />
          <AmbientStars variant="card" />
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
            placeholder={
              isInternal ? "Write an internal note (visible to admins only)..." : "Write a reply..."
            }
            aria-describedby={hintId}
            className="relative z-10 block w-full resize-y rounded-t-xl bg-transparent px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100/90 px-2 py-2 pl-3.5 dark:border-slate-800/90">
            <div className="flex flex-wrap items-center gap-4">
              {isAdmin && (
                <label
                  htmlFor={internalToggleId}
                  className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 select-none dark:text-slate-300"
                >
                  <input
                    id={internalToggleId}
                    type="checkbox"
                    checked={isInternal}
                    disabled={disabled || submitting}
                    onChange={(e) => setIsInternal(e.target.checked)}
                    className="size-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 dark:border-slate-600 dark:bg-slate-800"
                  />
                  <span>Internal note (admins only)</span>
                </label>
              )}
              <p id={hintId} className="text-xs text-slate-500 dark:text-slate-400">
                <span className="hidden sm:inline">
                  <kbd className="font-sans">Ctrl</kbd> + <kbd className="font-sans">Enter</kbd> to
                  send
                </span>
              </p>
            </div>
            <button
              type="submit"
              disabled={!canSend}
              className={cx(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-500",
                isInternal
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-indigo-600 hover:bg-indigo-700",
                focusRing,
              )}
            >
              {submitting ? (
                <LoaderIcon size={14} className="animate-spin" />
              ) : (
                <SendIcon size={14} />
              )}
              {submitting ? "Posting..." : isInternal ? "Add Internal Note" : "Post Comment"}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

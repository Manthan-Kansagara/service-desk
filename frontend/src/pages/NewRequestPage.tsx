import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import type {
  AISuggestResponse,
  DeflectResponse,
  RequestCategory,
  RequestPriority,
} from "../api/types";
import { AmbientStars } from "../components/AmbientStars";
import { useToast } from "../components/ToastProvider";
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  LoaderIcon,
  RefreshIcon,
  SparklesIcon,
} from "../components/icons";
import {
  useAISuggestMutation,
  useCreateRequestMutation,
  useDeflectMutation,
} from "../hooks/useRequests";
import {
  CATEGORY_LABEL,
  CATEGORY_OPTIONS,
  PRIORITY_LABEL,
  PRIORITY_OPTIONS,
  cx,
  focusRing,
} from "../lib/requestOptions";

type AiPanelState = "idle" | "loading" | "success" | "unavailable";
type SuggestionField = "category" | "priority" | "summary" | "all";

interface FieldErrors {
  title?: string;
  description?: string;
}

const inputBase =
  "block w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:border-slate-600 dark:focus:border-indigo-400 dark:focus:ring-indigo-400/20";

function SuggestionRow({
  label,
  value,
  onApply,
}: {
  label: string;
  value: string;
  onApply: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="mt-1 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
          {value}
        </p>
      </div>
      <button
        type="button"
        onClick={onApply}
        className={cx(
          "shrink-0 rounded text-xs font-semibold text-indigo-700 underline underline-offset-4 hover:text-indigo-950 dark:text-indigo-400 dark:hover:text-indigo-300",
          focusRing,
        )}
      >
        Apply
      </button>
    </div>
  );
}

function AiAssistPanel({
  aiState,
  suggestion,
  notice,
  appliedNote,
  onSuggest,
  onApply,
}: {
  aiState: AiPanelState;
  suggestion: AISuggestResponse | null;
  notice: string | null;
  appliedNote: string | null;
  onSuggest: () => void;
  onApply: (field: SuggestionField) => void;
}) {
  return (
    <aside
      aria-live="polite"
      className="relative min-h-[380px] overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-white via-sky-50/40 to-amber-50/35 p-5 shadow-sm backdrop-blur-md dark:border-slate-800 dark:from-slate-900/90 dark:via-slate-900/85 dark:to-indigo-950/40 dark:shadow-black/30 sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-sky-400/60 to-transparent dark:via-indigo-400/60"
      />
      <AmbientStars variant="card" />
      <div className="relative z-10 flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 shadow-xs ring-1 ring-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-400 dark:ring-indigo-800/70">
          <SparklesIcon size={20} />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">AI assist</h2>
          <p className="mt-1 text-sm leading-5 text-slate-600 dark:text-slate-400">
            Turn a rough description into a clearer request in seconds.
          </p>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="relative z-10 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-300"
        >
          {notice}
        </div>
      )}

      {aiState === "idle" && (
        <div className="relative z-10 flex min-h-[250px] flex-col items-center justify-center pt-4 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-slate-50 text-indigo-600 shadow-sm ring-1 ring-indigo-100 dark:bg-slate-800 dark:text-indigo-400 dark:ring-indigo-900/60">
            <SparklesIcon size={20} />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Get a head start
          </p>
          <p className="mt-1 max-w-[250px] text-xs leading-5 text-slate-500 dark:text-slate-400">
            We&apos;ll suggest a category, priority, and short summary from your description.
          </p>
          <button
            type="button"
            onClick={onSuggest}
            className={cx(
              "mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
              focusRing,
            )}
          >
            Suggest category &amp; summary
          </button>
        </div>
      )}

      {aiState === "loading" && (
        <div
          className="relative z-10 mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/50"
          aria-label="AI suggestions loading"
          aria-busy="true"
        >
          <div className="h-3 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-5 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-3 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-5 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-9 w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        </div>
      )}

      {aiState === "success" && suggestion && (
        <div className="relative z-10 mt-6 rounded-xl border border-emerald-200 bg-white p-4 dark:border-emerald-800/70 dark:bg-slate-950/50">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-400">
            <CheckIcon size={16} strokeWidth={2.2} />
            Suggestions ready
          </div>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            <SuggestionRow
              label="Category"
              value={CATEGORY_LABEL[suggestion.category]}
              onApply={() => onApply("category")}
            />
            <SuggestionRow
              label="Priority"
              value={PRIORITY_LABEL[suggestion.priority]}
              onApply={() => onApply("priority")}
            />
            <SuggestionRow
              label="Summary"
              value={suggestion.summary}
              onApply={() => onApply("summary")}
            />
          </div>
          <button
            type="button"
            onClick={() => onApply("all")}
            className={cx(
              "mt-4 inline-flex h-10 w-full items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500",
              focusRing,
            )}
          >
            Apply all suggestions
          </button>
          {appliedNote && (
            <p className="mt-2.5 text-center text-xs font-medium text-emerald-700 dark:text-emerald-400">
              {appliedNote}
            </p>
          )}
        </div>
      )}

      {aiState === "unavailable" && (
        <div className="relative z-10 flex min-h-[250px] flex-col items-center justify-center pt-4 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400">
            <AlertIcon size={20} />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
            Suggestion unavailable, please fill in manually
          </p>
          <button
            type="button"
            onClick={onSuggest}
            className={cx(
              "mt-5 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
              focusRing,
            )}
          >
            <RefreshIcon size={14} />
            Retry
          </button>
        </div>
      )}
    </aside>
  );
}

export function NewRequestPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const createMutation = useCreateRequestMutation();
  const aiSuggestMutation = useAISuggestMutation();
  const deflectMutation = useDeflectMutation();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<RequestCategory>("software");
  const [priority, setPriority] = useState<RequestPriority>("medium");
  const [suggestion, setSuggestion] = useState<AISuggestResponse | null>(null);
  const [aiState, setAiState] = useState<AiPanelState>("idle");
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [appliedNote, setAppliedNote] = useState<string | null>(null);
  const [deflection, setDeflection] = useState<DeflectResponse | null>(null);
  const [deflectionLoading, setDeflectionLoading] = useState(false);
  const [deflectionDismissed, setDeflectionDismissed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleCheckKnowledgeBase = async () => {
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (trimmedDescription.length < 3) {
      setAiNotice("Enter at least 3 characters in the description to search the knowledge base.");
      return;
    }
    setDeflectionDismissed(false);
    setDeflectionLoading(true);
    try {
      const res = await deflectMutation.mutateAsync({
        title: trimmedTitle,
        description: trimmedDescription,
      });
      setDeflection(res);
    } catch {
      setDeflection(null);
    } finally {
      setDeflectionLoading(false);
    }
  };

  const handleSuggest = async () => {
    setSubmitError(null);
    setAiNotice(null);
    setAppliedNote(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    if (trimmedTitle.length < 3 || !trimmedDescription) {
      setAiNotice("Enter a title (at least 3 characters) and description before asking AI.");
      return;
    }

    setAiState("loading");
    try {
      const result = await aiSuggestMutation.mutateAsync({
        title: trimmedTitle,
        description: trimmedDescription,
      });
      setSuggestion(result);
      setAiState("success");
    } catch (err) {
      setSuggestion(null);
      setAiState("unavailable");
      if (err instanceof ApiError && err.status === 429) {
        setAiNotice(err.message);
      }
    }
  };

  const handleApplySuggestion = (field: SuggestionField) => {
    if (!suggestion) return;
    if (field === "category" || field === "all") {
      setCategory(suggestion.category);
    }
    if (field === "priority" || field === "all") {
      setPriority(suggestion.priority);
    }
    if (field === "summary" || field === "all") {
      setDescription(suggestion.summary);
      setFieldErrors((prev) => ({ ...prev, description: undefined }));
    }
    setAppliedNote(
      field === "all"
        ? "All suggestions applied. Review or edit anything before submitting."
        : "Applied to form. Review or edit anything before submitting.",
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const nextErrors: FieldErrors = {};

    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      nextErrors.title = "Title must be between 3 and 120 characters.";
    }
    if (!trimmedDescription || trimmedDescription.length > 5000) {
      nextErrors.description = "Description must be between 1 and 5000 characters.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      const created = await createMutation.mutateAsync({
        title: trimmedTitle,
        description: trimmedDescription,
        category,
        priority,
      });
      showToast("success", "Request submitted.");
      navigate(`/requests/${created.id}`, { replace: true });
    } catch (err) {
      setSubmitError(
        err instanceof ApiError ? err.message : "Failed to create request. Please try again.",
      );
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-indigo-600 dark:text-indigo-400">
            Workspace
          </p>
          <h1 className="text-balance text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            New Request
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Describe your issue so our team can triage and resolve it.
          </p>
        </div>
        <Link
          to="/requests"
          className={cx(
            "inline-flex h-9 items-center justify-center self-start rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 sm:self-auto",
            focusRing,
          )}
        >
          Cancel
        </Link>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.75fr)]">
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex flex-col gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/30 sm:p-6"
          noValidate
        >
          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/70 dark:bg-red-950/60 dark:text-red-300"
            >
              {submitError}
            </div>
          )}

          <div>
            <div className="mb-2 flex items-center justify-between gap-4">
              <label
                htmlFor="request-title"
                className="text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                Title
              </label>
              <span className="text-xs tabular-nums text-slate-400 dark:text-slate-500">
                {title.length} / 120
              </span>
            </div>
            <input
              id="request-title"
              name="title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) setFieldErrors((prev) => ({ ...prev, title: undefined }));
              }}
              maxLength={120}
              placeholder="e.g., VPN disconnects every 10 minutes"
              aria-describedby={fieldErrors.title ? "request-title-error" : undefined}
              aria-invalid={Boolean(fieldErrors.title)}
              className={cx(
                inputBase,
                "h-10",
                fieldErrors.title &&
                  "border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-700",
              )}
              required
            />
            {fieldErrors.title && (
              <p
                id="request-title-error"
                role="alert"
                className="mt-1.5 text-xs text-red-700 dark:text-red-400"
              >
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between gap-4">
              <label
                htmlFor="request-description"
                className="text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                Description
              </label>
              <span className="text-xs tabular-nums text-slate-400 dark:text-slate-500">
                {description.length} / 5000
              </span>
            </div>
            <textarea
              id="request-description"
              name="description"
              rows={5}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              maxLength={5000}
              placeholder="Include steps to reproduce, device details, or error messages..."
              aria-describedby={fieldErrors.description ? "request-description-error" : undefined}
              aria-invalid={Boolean(fieldErrors.description)}
              className={cx(
                inputBase,
                "min-h-[150px] resize-y py-2.5 leading-relaxed",
                fieldErrors.description &&
                  "border-red-400 focus:border-red-500 focus:ring-red-500/15 dark:border-red-700",
              )}
              required
            />
            {fieldErrors.description && (
              <p
                id="request-description-error"
                role="alert"
                className="mt-1.5 text-xs text-red-700 dark:text-red-400"
              >
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="request-category"
                className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200"
              >
                Category
              </label>
              <div className="relative">
                <select
                  id="request-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as RequestCategory)}
                  className={cx(inputBase, "h-10 appearance-none pr-8")}
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon
                  size={14}
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
                />
              </div>
            </div>

            <fieldset>
              <legend className="mb-2 block text-sm font-semibold text-slate-800 dark:text-slate-200">
                Priority
              </legend>
              <div
                className="flex h-10 overflow-hidden rounded-lg border border-slate-300 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-950/70"
                role="radiogroup"
                aria-label="Priority"
              >
                {PRIORITY_OPTIONS.map((opt) => {
                  const selected = priority === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={cx(
                        "relative flex min-w-0 flex-1 cursor-pointer items-center justify-center rounded-md text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-indigo-600 dark:focus-within:ring-indigo-400",
                        selected
                          ? "bg-white text-indigo-800 shadow-sm dark:bg-slate-800 dark:text-indigo-300"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100",
                      )}
                    >
                      <input
                        type="radio"
                        name="priority"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setPriority(opt.value)}
                        className="sr-only"
                      />
                      <span>{opt.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={createMutation.isPending}
              className={cx(
                "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-indigo-600 dark:hover:bg-indigo-500 sm:w-auto",
                focusRing,
              )}
            >
              {createMutation.isPending ? (
                <>
                  <LoaderIcon size={16} className="animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Request"
              )}
            </button>
          </div>
        </form>

        <div className="flex flex-col gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Instant Knowledge Base Check
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  See if our internal docs already solve this before opening a ticket.
                </p>
              </div>
              <button
                type="button"
                disabled={deflectionLoading}
                onClick={() => void handleCheckKnowledgeBase()}
                className={cx(
                  "inline-flex h-8 items-center justify-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700",
                  focusRing,
                )}
              >
                {deflectionLoading ? "Searching KB..." : "Search KB for fix"}
              </button>
            </div>

            {deflection && !deflectionDismissed && deflection.deflected && deflection.answer && (
              <div className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50/70 p-4 dark:border-indigo-800/70 dark:bg-indigo-950/40">
                <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                  Suggested Solution
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                  {deflection.answer}
                </p>
                {deflection.citations.length > 0 && (
                  <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {deflection.citations.map((c, idx) => (
                      <li key={idx}>
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {c.document_title}
                          {c.page_number !== null ? ` (p.${c.page_number})` : ""}
                        </span>
                        : {c.snippet}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      showToast("success", "Glad the knowledge base solved your issue!");
                      navigate("/requests", { replace: true });
                    }}
                    className={cx(
                      "inline-flex h-8 items-center rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700",
                      focusRing,
                    )}
                  >
                    This solved my issue
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeflectionDismissed(true)}
                    className={cx(
                      "inline-flex h-8 items-center rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200",
                      focusRing,
                    )}
                  >
                    File ticket anyway
                  </button>
                </div>
              </div>
            )}

            {deflection && !deflection.deflected && deflection.rag_available && (
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                No direct KB match found — please submit your request.
              </p>
            )}
          </div>

          <AiAssistPanel
            aiState={aiState}
            suggestion={suggestion}
            notice={aiNotice}
            appliedNote={appliedNote}
            onSuggest={() => void handleSuggest()}
            onApply={handleApplySuggestion}
          />
        </div>
      </div>
    </div>
  );
}

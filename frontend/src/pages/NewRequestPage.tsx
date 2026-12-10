import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError } from "../api/client";
import type { RequestCategory, RequestPriority } from "../api/types";
import { useToast } from "../components/ToastProvider";
import { useCreateRequestMutation } from "../hooks/useRequests";
import { CATEGORY_OPTIONS, PRIORITY_OPTIONS } from "../lib/requestOptions";

export function NewRequestPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const createMutation = useCreateRequestMutation();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<RequestCategory>("software");
  const [priority, setPriority] = useState<RequestPriority>("medium");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();

    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      setErrorMessage("Title must be between 3 and 120 characters.");
      return;
    }
    if (!trimmedDescription || trimmedDescription.length > 5000) {
      setErrorMessage("Description must be between 1 and 5000 characters.");
      return;
    }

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
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to create request. Please try again.");
      }
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">New Request</h1>
          <p className="text-sm text-slate-600">
            Describe your issue so our team can triage and resolve it.
          </p>
        </div>
        <Link
          to="/requests"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          Cancel
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        noValidate
      >
        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        <div>
          <label htmlFor="request-title" className="block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            id="request-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="e.g., VPN disconnects every 10 minutes"
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            required
          />
        </div>

        <div>
          <label htmlFor="request-description" className="block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="request-description"
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
            placeholder="Include steps to reproduce, device details, or error messages..."
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="request-category" className="block text-sm font-medium text-slate-700">
              Category
            </label>
            <select
              id="request-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as RequestCategory)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="request-priority" className="block text-sm font-medium text-slate-700">
              Priority
            </label>
            <select
              id="request-priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as RequestPriority)}
              className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {createMutation.isPending ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </form>
    </div>
  );
}

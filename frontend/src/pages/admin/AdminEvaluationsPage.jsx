// src/pages/admin/AdminEvaluationsPage.jsx
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ClipboardCheck, RefreshCw, Search, X } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  getEvaluationSummary,
  getAdminInteractions,
  submitInteractionEvaluation,
} from "../../api/adminApi";
import "../../components/dashboard/Dashboard.css";

function formatDateTime(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function formatSkill(skill) {
  if (!skill) return "—";
  if (typeof skill === "object") {
    return skill.title || skill.id || "—";
  }
  return String(skill);
}

export default function AdminEvaluationsPage() {
  const [summary, setSummary] = useState(null);
  const [interactionsData, setInteractionsData] = useState({
    interactions: [],
    total: 0,
    evaluated_count: 0,
    pending_count: 0,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [activeInteraction, setActiveInteraction] = useState(null);
  const [modalError, setModalError] = useState("");
  const [evalForm, setEvalForm] = useState({
    correct_skill_selected: true,
    activity_matches_emotion: true,
    response_educationally_aligned: true,
    notes: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [sum, list] = await Promise.all([
        getEvaluationSummary(),
        getAdminInteractions({
          page,
          limit: 15,
          status: statusFilter === "all" ? undefined : statusFilter,
          search: search.trim() || undefined,
        }),
      ]);
      setSummary(sum);
      setInteractionsData(list);
    } catch (err) {
      setError(err?.response?.data?.error || "Could not load evaluation data.");
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, search]);

  const openEvaluateModal = (row) => {
    setModalError("");
    setActiveInteraction(row);
    setEvalForm({
      correct_skill_selected: row.evaluation?.correct_skill_selected ?? true,
      activity_matches_emotion: row.evaluation?.activity_matches_emotion ?? true,
      response_educationally_aligned: row.evaluation?.response_educationally_aligned ?? true,
      notes: row.evaluation?.notes || "",
    });
  };

  const handleSubmitEvaluation = async (e) => {
    e.preventDefault();
    if (!activeInteraction) return;
    setSubmitting(true);
    setModalError("");
    setNotice("");
    try {
      await submitInteractionEvaluation(activeInteraction.id, evalForm);
      setNotice("Evaluation saved successfully.");
      setActiveInteraction(null);
      await loadData();
    } catch (err) {
      setModalError(err?.response?.data?.error || "Could not save evaluation.");
    } finally {
      setSubmitting(false);
    }
  };

  const reviewedCount = summary?.reviewed_interactions ?? 0;
  const chartData =
    reviewedCount > 0
      ? [
          { metric: "Skill Selection", rate: summary?.correct_skill_selection_rate ?? 0 },
          { metric: "Emotion Match", rate: summary?.activity_emotion_match_rate ?? 0 },
          { metric: "Educational Align", rate: summary?.educational_alignment_rate ?? 0 },
        ]
      : [];

  const totalPages = Math.max(1, Math.ceil((interactionsData.total || 0) / 15));

  return (
    <div className="dashboard-page p-4 md:p-6 space-y-5">
      <header className="dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dashboard-eyebrow">Quality Assurance</p>
          <h1 className="text-2xl font-bold text-[var(--app-text)]">Learning Evaluations</h1>
          <p className="dashboard-subtitle">
            Review AI-selected empathy skills, emotion matching, and educational alignment.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3.5 py-2 text-sm font-medium text-[var(--app-text)] hover:bg-[var(--app-surface-soft)] disabled:opacity-50"
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </header>

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="dashboard-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[var(--app-text)]">Evaluation Summary</h2>
            <ClipboardCheck size={18} className="text-indigo-600" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[var(--app-surface-soft)] p-3">
              <span className="text-xs text-[var(--app-text-muted)] block">Completed</span>
              <span className="text-xl font-bold text-[var(--app-text)]">{reviewedCount}</span>
            </div>
            <div className="rounded-xl bg-[var(--app-surface-soft)] p-3">
              <span className="text-xs text-[var(--app-text-muted)] block">Pending Review</span>
              <span className="text-xl font-bold text-[var(--app-text)]">
                {interactionsData.pending_count ?? 0}
              </span>
            </div>
          </div>
          {reviewedCount > 0 && (
            <div className="space-y-1.5 text-xs text-[var(--app-text-muted)] pt-1">
              <div className="flex justify-between">
                <span>Correct Skill Selection</span>
                <strong className="text-[var(--app-text)]">{summary.correct_skill_selection_rate}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Activity-Emotion Match</span>
                <strong className="text-[var(--app-text)]">{summary.activity_emotion_match_rate}%</strong>
              </div>
              <div className="flex justify-between">
                <span>Educational Alignment</span>
                <strong className="text-[var(--app-text)]">{summary.educational_alignment_rate}%</strong>
              </div>
            </div>
          )}
        </div>

        <div className="dashboard-card p-5 lg:col-span-2">
          <h2 className="text-sm font-bold text-[var(--app-text)] mb-3">Alignment Breakdown</h2>
          {chartData.length === 0 ? (
            <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-[var(--app-border)] text-sm text-[var(--app-text-muted)]">
              No evaluation records yet. Select a pending interaction below to submit the first evaluation.
            </div>
          ) : (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip formatter={(v) => [`${v}%`, "Alignment"]} />
                  <Bar dataKey="rate" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      <div className="dashboard-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--app-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student ID, skill, emotion, or question..."
            className="w-full rounded-xl border border-[var(--app-border)] bg-transparent py-2 pl-9 pr-3 text-sm text-[var(--app-text)] focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by evaluation status"
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3 py-2 text-sm text-[var(--app-text)]"
        >
          <option value="all">All Interactions</option>
          <option value="pending">Pending Evaluation</option>
          <option value="evaluated">Evaluated</option>
        </select>
      </div>

      <div className="dashboard-card overflow-hidden">
        {loading && interactionsData.interactions.length === 0 ? (
          <div className="p-6 text-sm text-[var(--app-text-muted)]">Loading interactions...</div>
        ) : interactionsData.interactions.length === 0 ? (
          <div className="p-6 text-sm text-[var(--app-text-muted)]">
            No learning interactions match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--app-border)] bg-[var(--app-surface-soft)] text-xs uppercase text-[var(--app-text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Student</th>
                  <th className="px-4 py-3 font-semibold">Question</th>
                  <th className="px-4 py-3 font-semibold">Emotion / Skill</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {interactionsData.interactions.map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--app-surface-soft)]/60">
                    <td className="px-4 py-3 font-medium text-[var(--app-text)]">
                      {row.student_id || "—"}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate text-[var(--app-text-muted)]">
                      {row.question || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700 mr-1">
                        {row.detected_emotion || "unknown"}
                      </span>
                      <span className="text-[var(--app-text-muted)]">{formatSkill(row.selected_skill)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          row.evaluated
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {row.evaluated ? "Evaluated" : "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--app-text-muted)]">
                      {formatDateTime(row.timestamp)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openEvaluateModal(row)}
                        className="rounded-lg border border-[var(--app-border)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text)] hover:bg-[var(--app-surface-soft)]"
                      >
                        {row.evaluated ? "Inspect" : "Evaluate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {interactionsData.total > 15 && (
          <div className="flex items-center justify-between border-t border-[var(--app-border)] px-4 py-3 text-xs text-[var(--app-text-muted)]">
            <span>
              Page {page} of {totalPages} ({interactionsData.total} records)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[var(--app-border)] px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[var(--app-border)] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {activeInteraction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !submitting && setActiveInteraction(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">Evaluate Interaction</h2>
                <p className="text-xs text-[var(--app-text-muted)]">
                  Student: {activeInteraction.student_id || "—"} · Skill:{" "}
                  {formatSkill(activeInteraction.selected_skill)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveInteraction(null)}
                className="rounded-lg p-1 text-[var(--app-text-muted)] hover:bg-[var(--app-surface-soft)]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-3 rounded-xl bg-[var(--app-surface-soft)] p-3 text-sm text-[var(--app-text)]">
              <p className="text-xs font-semibold text-[var(--app-text-muted)] mb-1">Student Prompt</p>
              <p>{activeInteraction.question || "—"}</p>
            </div>

            <form onSubmit={handleSubmitEvaluation} className="mt-4 space-y-3">
              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800" role="alert">
                  {modalError}
                </div>
              )}
              {[
                { key: "correct_skill_selected", label: "Correct empathy skill selected" },
                { key: "activity_matches_emotion", label: "Activity matches detected emotion" },
                { key: "response_educationally_aligned", label: "Response is educationally aligned" },
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2.5 text-sm text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(evalForm[key])}
                    onChange={(e) => setEvalForm((f) => ({ ...f, [key]: e.target.checked }))}
                    className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span>{label}</span>
                </label>
              ))}

              <div>
                <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                  Reviewer Notes (optional)
                </label>
                <textarea
                  rows={3}
                  value={evalForm.notes}
                  onChange={(e) => setEvalForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)]"
                  placeholder="Add qualitative feedback..."
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveInteraction(null)}
                  className="rounded-xl border border-[var(--app-border)] px-4 py-2 text-sm font-medium text-[var(--app-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Submit Evaluation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

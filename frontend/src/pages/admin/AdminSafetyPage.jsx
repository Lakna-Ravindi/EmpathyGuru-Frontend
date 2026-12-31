// src/pages/admin/AdminSafetyPage.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, CheckCircle2, Clock, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { getSafetyCases, resolveSafetyRestriction } from "../../api/adminApi";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import "../../components/dashboard/Dashboard.css";

function formatDateTime(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return String(value);
  }
}

function getResolutionBlocker(c, t) {
  if (c.restriction_active) return t("dashboard.admin.blockerActive");
  if (c.screening_required || !c.screening_completed) {
    return t("dashboard.admin.blockerScreening");
  }
  if (c.last_screening_tier === "red") {
    return t("dashboard.admin.blockerRed");
  }
  if (c.authorisation_status !== "pending") {
    return t("dashboard.admin.blockerStatus", { status: c.authorisation_status });
  }
  return null;
}

function getCaseCategory(c) {
  if (c.restriction_active) return "restricted";
  if (c.screening_required) return "screening";
  if (c.authorisation_status === "pending") return "pending";
  if (c.authorisation_status === "approved") return "approved";
  return "other";
}

export default function AdminSafetyPage() {
  const { t } = useTranslation();
  const [cases, setCases] = useState([]);
  const [contactsConfigured, setContactsConfigured] = useState(true);
  const [includeResolved, setIncludeResolved] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notesByStudent, setNotesByStudent] = useState({});
  const [resolvingId, setResolvingId] = useState(null);
  const [confirmStudentId, setConfirmStudentId] = useState(null);
  const [actionMessage, setActionMessage] = useState("");

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getSafetyCases(includeResolved);
      setCases(Array.isArray(data?.cases) ? data.cases : []);
      setContactsConfigured(data?.counsellor_contacts_configured !== false);
    } catch (err) {
      setError(err?.response?.data?.error || t("dashboard.admin.loadError"));
    } finally {
      setLoading(false);
    }
  }, [includeResolved, t]);

  useEffect(() => {
    loadCases();
  }, [loadCases]);

  const filteredCases = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== "all" && getCaseCategory(c) !== statusFilter) return false;
      if (!q) return true;
      return (
        (c.student_id || "").toLowerCase().includes(q) ||
        (c.username || "").toLowerCase().includes(q)
      );
    });
  }, [cases, statusFilter, search]);

  const handleConfirmResolve = async () => {
    const studentId = confirmStudentId;
    if (!studentId) return;
    setResolvingId(studentId);
    setError("");
    setActionMessage("");
    try {
      const notes = notesByStudent[studentId] || "";
      await resolveSafetyRestriction(studentId, notes);
      setActionMessage(t("dashboard.admin.resolveSuccess", { studentId }));
      setConfirmStudentId(null);
      await loadCases();
    } catch (err) {
      setError(err?.response?.data?.error || t("dashboard.admin.resolveError"));
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="admin-dashboard dashboard-page p-4 md:p-6 space-y-5">
      <header className="dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dashboard-eyebrow">{t("dashboard.admin.eyebrow")}</p>
          <h1 className="text-2xl font-bold text-[var(--app-text)]">Safety Case Management</h1>
          <p className="dashboard-subtitle">{t("dashboard.admin.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[var(--app-text-muted)] cursor-pointer">
            <input
              type="checkbox"
              checked={includeResolved}
              onChange={(e) => setIncludeResolved(e.target.checked)}
              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
            />
            {t("dashboard.admin.showResolved")}
          </label>
          <button
            type="button"
            onClick={loadCases}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3.5 py-2 text-sm font-medium text-[var(--app-text)] hover:bg-[var(--app-surface-soft)] disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            {t("common.refresh")}
          </button>
        </div>
      </header>

      {!contactsConfigured && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 flex items-start gap-2.5" role="alert">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-amber-700" />
          <div>
            <strong>{t("dashboard.admin.contactsMissingTitle")}</strong> {t("dashboard.admin.contactsMissingBody")}
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
          {error}
        </div>
      )}

      {actionMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      <div className="dashboard-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--app-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student ID or username..."
            className="w-full rounded-xl border border-[var(--app-border)] bg-transparent py-2 pl-9 pr-3 text-sm text-[var(--app-text)] focus:border-indigo-400 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter safety cases by status"
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3 py-2 text-sm text-[var(--app-text)]"
        >
          <option value="all">All Case Statuses</option>
          <option value="restricted">24h Restricted</option>
          <option value="screening">Screening Required</option>
          <option value="pending">Pending Authorisation</option>
          <option value="approved">Approved / Resolved</option>
        </select>
      </div>

      {loading && cases.length === 0 ? (
        <div className="dashboard-card p-6 text-sm text-[var(--app-text-muted)]">{t("dashboard.admin.loadingCases")}</div>
      ) : filteredCases.length === 0 ? (
        <div className="dashboard-card p-6 text-sm text-[var(--app-text-muted)]">{t("dashboard.admin.emptyCases")}</div>
      ) : (
        <div className="space-y-4">
          {filteredCases.map((c) => {
            const blocker = getResolutionBlocker(c, t);
            return (
              <section key={c.student_id} className="dashboard-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldAlert size={18} className="text-indigo-600" />
                      <h2 className="text-base font-bold text-[var(--app-text)]">
                        {c.username ? `${c.username} (${c.student_id})` : c.student_id}
                      </h2>
                    </div>
                    <p className="text-xs text-[var(--app-text-muted)] mt-1">
                      {t("dashboard.admin.activeRedFlags")} <strong>{c.qualifying_event_count}</strong> ·{" "}
                      {t("dashboard.admin.screeningCompleted")}{" "}
                      <strong>{c.screening_completed ? t("common.yes") : t("common.no")}</strong>
                      {c.last_screening_tier ? ` ${t("dashboard.admin.tierLabel", { tier: c.last_screening_tier })}` : ""}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      c.restriction_active
                        ? "bg-amber-100 text-amber-800"
                        : c.authorisation_status === "pending"
                        ? "bg-indigo-100 text-indigo-800"
                        : c.authorisation_status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    <Clock size={13} />
                    {c.restriction_active
                      ? t("dashboard.admin.status24h")
                      : c.screening_required
                      ? t("dashboard.admin.statusScreening")
                      : c.authorisation_status === "pending"
                      ? t("dashboard.admin.statusPending")
                      : c.authorisation_status === "approved"
                      ? t("dashboard.admin.statusApproved")
                      : t("dashboard.admin.statusMonitoring")}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[var(--app-surface-soft)] rounded-xl p-3">
                  <div>
                    <span className="text-[var(--app-text-muted)] block">{t("dashboard.admin.restrictionStarted")}</span>
                    <span className="font-medium text-[var(--app-text)]">{formatDateTime(c.restriction_started_at)}</span>
                  </div>
                  <div>
                    <span className="text-[var(--app-text-muted)] block">{t("dashboard.admin.restrictionExpires")}</span>
                    <span className="font-medium text-[var(--app-text)]">{formatDateTime(c.restriction_expires_at)}</span>
                  </div>
                  <div>
                    <span className="text-[var(--app-text-muted)] block">{t("dashboard.admin.resolvedAt")}</span>
                    <span className="font-medium text-[var(--app-text)]">{formatDateTime(c.resolved_at)}</span>
                  </div>
                </div>

                {c.incidents?.length > 0 && (
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-[var(--app-text)]">{t("dashboard.admin.incidentSummary")}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.incidents.map((inc, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-soft)] px-2.5 py-1 text-[var(--app-text)]"
                        >
                          {inc.risk_level} ({inc.category || "safety"}) · {formatDateTime(inc.created_at)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {c.screening_outcomes?.length > 0 && (
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-[var(--app-text)]">{t("dashboard.admin.screeningOutcomes")}</p>
                    <div className="flex flex-wrap gap-2">
                      {c.screening_outcomes.map((out, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-indigo-800"
                        >
                          Tier: {out.tier}
                          {out.acute ? " (acute)" : ""} · {formatDateTime(out.created_at)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {c.audit_history?.length > 0 && (
                  <details className="text-xs text-[var(--app-text-muted)]">
                    <summary className="cursor-pointer font-semibold text-[var(--app-text)]">
                      {t("dashboard.admin.auditHistory", { count: c.audit_history.length })}
                    </summary>
                    <ul className="mt-2 space-y-1 pl-4 list-disc">
                      {c.audit_history.map((entry, idx) => (
                        <li key={idx}>
                          <strong>{entry.event}</strong> ({formatDateTime(entry.timestamp)}, actor: {entry.actor}) — {entry.details}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {c.authorisation_status === "pending" && (
                  <div className="pt-2 border-t border-[var(--app-border)] flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                    <input
                      type="text"
                      value={notesByStudent[c.student_id] || ""}
                      onChange={(e) =>
                        setNotesByStudent((prev) => ({ ...prev, [c.student_id]: e.target.value }))
                      }
                      placeholder={t("dashboard.admin.notesPlaceholder")}
                      disabled={!c.can_resolve || resolvingId === c.student_id}
                      className="flex-1 rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)] focus:border-indigo-400 focus:outline-none disabled:opacity-50"
                    />
                    <button
                      type="button"
                      disabled={!c.can_resolve || resolvingId === c.student_id}
                      onClick={() => setConfirmStudentId(c.student_id)}
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300"
                    >
                      {resolvingId === c.student_id ? t("dashboard.admin.authorising") : t("dashboard.admin.authoriseRestore")}
                    </button>
                  </div>
                )}
                {c.authorisation_status === "pending" && blocker && (
                  <p className="text-xs text-amber-700">{blocker}</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmStudentId)}
        variant="primary"
        title="Authorise Access Restoration"
        message={`Confirm restoring chatbot access for student "${confirmStudentId}"? All mandatory safety checks have passed.`}
        confirmLabel="Authorise & Restore"
        loading={Boolean(resolvingId)}
        onConfirm={handleConfirmResolve}
        onCancel={() => setConfirmStudentId(null)}
      />
    </div>
  );
}

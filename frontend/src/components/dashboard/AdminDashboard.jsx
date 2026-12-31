// src/components/dashboard/AdminDashboard.jsx
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  UserCheck,
  UserCog,
  ShieldAlert,
  Clock,
  ClipboardCheck,
  RefreshCw,
  ArrowRight,
  BookOpen,
  MessageSquare,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { getAdminOverview } from "../../api/adminApi";
import { useAuthStore } from "../../store/authStore";
import "./Dashboard.css";

function StatCard({ icon: Icon, label, value, tone = "indigo", to }) {
  const toneMap = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    purple: "bg-purple-50 text-purple-600",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-600",
    sky: "bg-sky-50 text-sky-600",
  };

  const content = (
    <div className="dashboard-card p-4 flex items-center gap-3.5 transition-transform hover:-translate-y-0.5">
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${toneMap[tone] || toneMap.indigo}`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-[var(--app-text-muted)] truncate">{label}</p>
        <p className="text-2xl font-bold text-[var(--app-text)] mt-0.5">{value ?? 0}</p>
      </div>
    </div>
  );

  return to ? <Link to={to} className="block">{content}</Link> : content;
}

export default function AdminDashboard() {
  const user = useAuthStore((state) => state.user);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminOverview();
      setOverview(data);
    } catch (err) {
      setError(err?.response?.data?.error || "Could not load admin dashboard overview.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const users = overview?.users || {};
  const safety = overview?.safety || {};
  const evaluations = overview?.evaluations || {};
  const learning = overview?.learning || {};

  const evalChartData =
    evaluations.reviewed_interactions > 0
      ? [
          {
            metric: "Skill Selection",
            rate: evaluations.correct_skill_selection_rate ?? 0,
          },
          {
            metric: "Emotion Match",
            rate: evaluations.activity_emotion_match_rate ?? 0,
          },
          {
            metric: "Educational Align",
            rate: evaluations.educational_alignment_rate ?? 0,
          },
        ]
      : [];

  return (
    <div className="admin-dashboard dashboard-page p-4 md:p-6 space-y-6">
      <header className="dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dashboard-eyebrow">Platform Administration</p>
          <h1 className="text-2xl font-bold text-[var(--app-text)]">
            Welcome back, {user?.name || user?.username || "Administrator"}
          </h1>
          <p className="dashboard-subtitle">
            Monitor student safety, user accounts, learning progress, and evaluation quality.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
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

      {loading && !overview ? (
        <div className="dashboard-card p-6 text-sm text-[var(--app-text-muted)]">
          Loading platform statistics...
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard
              icon={Users}
              label="Total Registered Students"
              value={users.total_students}
              tone="indigo"
              to="/admin/users"
            />
            <StatCard
              icon={UserCheck}
              label="Active Students"
              value={users.active_students}
              tone="emerald"
              to="/admin/users"
            />
            <StatCard
              icon={UserCog}
              label="Total Administrators"
              value={users.total_admins}
              tone="purple"
              to="/admin/admins"
            />
            <StatCard
              icon={ShieldAlert}
              label="Restricted Students"
              value={users.restricted_students}
              tone="rose"
              to="/admin/safety"
            />
            <StatCard
              icon={Clock}
              label="Pending Safety Cases"
              value={safety.pending_cases}
              tone="amber"
              to="/admin/safety"
            />
            <StatCard
              icon={ClipboardCheck}
              label="Completed Evaluations"
              value={evaluations.reviewed_interactions}
              tone="sky"
              to="/admin/evaluations"
            />
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="dashboard-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[var(--app-text)]">Learning Activity & Progress</h2>
                  <p className="text-xs text-[var(--app-text-muted)]">
                    Live database metrics across student learning records
                  </p>
                </div>
                <BookOpen size={18} className="text-indigo-600" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[var(--app-surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--app-text-muted)] block">Total Interactions</span>
                  <span className="text-xl font-bold text-[var(--app-text)]">
                    {learning.total_interactions ?? 0}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--app-surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--app-text-muted)] block">Conversations</span>
                  <span className="text-xl font-bold text-[var(--app-text)]">
                    {learning.total_conversations ?? 0}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--app-surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--app-text-muted)] block">Completed Skills</span>
                  <span className="text-xl font-bold text-[var(--app-text)]">
                    {learning.completed_skills_count ?? 0}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--app-surface-soft)] p-3.5">
                  <span className="text-xs text-[var(--app-text-muted)] block">Avg. Skill Completion</span>
                  <span className="text-xl font-bold text-[var(--app-text)]">
                    {learning.average_completion_percentage ?? 0}%
                  </span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <Link
                  to="/admin/safety"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Review Safety Cases <ArrowRight size={14} />
                </Link>
                <Link
                  to="/admin/users"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--app-border)] px-3.5 py-2 text-xs font-semibold text-[var(--app-text)] hover:bg-[var(--app-surface-soft)]"
                >
                  Manage Users <ArrowRight size={14} />
                </Link>
              </div>
            </div>

            <div className="dashboard-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[var(--app-text)]">Evaluation Quality Rates</h2>
                  <p className="text-xs text-[var(--app-text-muted)]">
                    Percentage alignment across reviewed interactions
                  </p>
                </div>
                <MessageSquare size={18} className="text-indigo-600" />
              </div>

              {evalChartData.length === 0 ? (
                <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--app-border)] p-4 text-center">
                  <p className="text-sm font-medium text-[var(--app-text)]">No evaluations recorded yet</p>
                  <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                    Evaluate student interactions in Learning Evaluations to populate quality metrics.
                  </p>
                  <Link
                    to="/admin/evaluations"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Go to Learning Evaluations <ArrowRight size={13} />
                  </Link>
                </div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={evalChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                      <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                      <Tooltip formatter={(v) => [`${v}%`, "Rate"]} />
                      <Bar dataKey="rate" fill="#4f46e5" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

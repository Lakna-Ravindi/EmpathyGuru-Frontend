// src/pages/admin/AdminManagementPage.jsx
import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, RefreshCw, Shield, UserPlus, Trash2 } from "lucide-react";
import { listUsers, createAdminUser, deleteUserById } from "../../api/adminApi";
import { useAuthStore } from "../../store/authStore";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import "../../components/dashboard/Dashboard.css";

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(value);
  }
}

export default function AdminManagementPage() {
  const currentUser = useAuthStore((state) => state.user);
  const [admins, setAdmins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [form, setForm] = useState({ name: "", username: "", email: "", password: "" });
  const [confirmCreate, setConfirmCreate] = useState(false);
  const [creating, setCreating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAdmins = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const users = await listUsers();
      setAdmins(users.filter((u) => u.role === "admin"));
    } catch (err) {
      setError(err?.response?.data?.error || "Could not load administrator accounts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmins();
  }, [loadAdmins]);

  const handleRequestCreate = (e) => {
    e.preventDefault();
    setError("");
    setNotice("");
    if (form.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    setConfirmCreate(true);
  };

  const handleConfirmCreate = async () => {
    setCreating(true);
    setError("");
    try {
      await createAdminUser({
        name: form.name.trim(),
        username: form.username.trim().toLowerCase(),
        email: form.email.trim().toLowerCase(),
        password: form.password,
      });
      setNotice(`Administrator account "${form.username.trim().toLowerCase()}" created.`);
      setForm({ name: "", username: "", email: "", password: "" });
      setConfirmCreate(false);
      await loadAdmins();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not create administrator account.");
      setConfirmCreate(false);
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    try {
      await deleteUserById(deleteTarget.id);
      setNotice(`Removed administrator "${deleteTarget.username}".`);
      setDeleteTarget(null);
      await loadAdmins();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not delete administrator.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="dashboard-page p-4 md:p-6 space-y-5">
      <header className="dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dashboard-eyebrow">Access Control</p>
          <h1 className="text-2xl font-bold text-[var(--app-text)]">Admin Management</h1>
          <p className="dashboard-subtitle">
            View existing administrators and provision new administrator accounts securely.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAdmins}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <section className="dashboard-card p-5 lg:col-span-2 space-y-3">
          <div className="flex items-center gap-2">
            <Shield size={18} className="text-purple-600" />
            <h2 className="text-base font-bold text-[var(--app-text)]">
              Administrator Accounts ({admins.length})
            </h2>
          </div>

          {loading && admins.length === 0 ? (
            <p className="text-sm text-[var(--app-text-muted)]">Loading administrators...</p>
          ) : admins.length === 0 ? (
            <p className="text-sm text-[var(--app-text-muted)]">No administrator accounts found.</p>
          ) : (
            <div className="divide-y divide-[var(--app-border)]">
              {admins.map((admin) => {
                const isSelf = admin.id === currentUser?.id;
                return (
                  <div key={admin.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--app-text)]">
                        {admin.name || admin.username}
                        {isSelf && (
                          <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                            You
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[var(--app-text-muted)]">
                        @{admin.username} · {admin.email} · Created {formatDate(admin.created_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isSelf}
                      title={isSelf ? "You cannot delete your own account" : "Remove administrator"}
                      onClick={() => setDeleteTarget(admin)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="dashboard-card p-5 space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus size={18} className="text-indigo-600" />
            <h2 className="text-base font-bold text-[var(--app-text)]">Create Administrator</h2>
          </div>

          <form onSubmit={handleRequestCreate} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Jane Doe"
                className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                Username
              </label>
              <input
                type="text"
                required
                pattern="[a-z0-9_]{3,30}"
                value={form.username}
                onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                placeholder="admin_user"
                className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="admin@example.com"
                className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                Password (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder="••••••••"
                className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)]"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              Create Administrator
            </button>
          </form>

          <p className="text-[11px] leading-relaxed text-[var(--app-text-muted)] border-t border-[var(--app-border)] pt-3">
            For fresh deployments without an existing admin, run the one-time CLI script{" "}
            <code>backend/scripts/create_initial_admin.py</code>.
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={confirmCreate}
        variant="primary"
        title="Confirm Administrator Creation"
        message={`Grant full platform administrator privileges to "${form.username.trim().toLowerCase()}" (${form.email.trim().toLowerCase()})?`}
        confirmLabel="Create Admin"
        loading={creating}
        onConfirm={handleConfirmCreate}
        onCancel={() => setConfirmCreate(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Administrator Account"
        message={`Are you sure you want to delete administrator "${deleteTarget?.username}"?`}
        confirmLabel="Delete Admin"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

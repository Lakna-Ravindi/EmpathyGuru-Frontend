// src/pages/admin/AdminUsersPage.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, RefreshCw, Eye, Trash2, X, CheckCircle2 } from "lucide-react";
import { listUsers, getUserById, updateUserById, deleteUserById } from "../../api/adminApi";
import { useAuthStore } from "../../store/authStore";
import ConfirmDialog from "../../components/admin/ConfirmDialog";
import "../../components/dashboard/Dashboard.css";

const PAGE_SIZE = 10;
const VALID_GENDERS = ["Male", "Female", "Prefer not to say"];
const VALID_AGE_GROUPS = [
  "Below 16 years",
  "16-18 years",
  "19-21 years",
  "22-25 years",
  "26+ years",
];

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

export default function AdminUsersPage() {
  const currentUser = useAuthStore((state) => state.user);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [selectedUser, setSelectedUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", gender: "", age_group: "" });
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await listUsers();
      setUsers(data);
    } catch (err) {
      setError(err?.response?.data?.error || "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && (u.role || "student") !== roleFilter) return false;
      const status = u.account_status || "active";
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (!q) return true;
      return (
        (u.name || "").toLowerCase().includes(q) ||
        (u.username || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.student_id || "").toLowerCase().includes(q)
      );
    });
  }, [users, search, roleFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedUsers = filteredUsers.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, roleFilter, statusFilter]);

  const openDetailModal = async (user) => {
    setError("");
    setModalError("");
    setNotice("");
    try {
      const fresh = await getUserById(user.id);
      const target = fresh || user;
      setSelectedUser(target);
      setEditForm({
        name: target.name || "",
        email: target.email || "",
        gender: target.gender || "",
        age_group: target.age_group || "",
      });
    } catch (err) {
      setError(err?.response?.data?.error || "Could not load user details.");
    }
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setSaving(true);
    setModalError("");
    try {
      const payload = {};
      if (editForm.name.trim()) payload.name = editForm.name.trim();
      if (editForm.email.trim()) payload.email = editForm.email.trim();
      if (selectedUser.role === "student") {
        if (editForm.gender) payload.gender = editForm.gender;
        if (editForm.age_group) payload.age_group = editForm.age_group;
      }
      await updateUserById(selectedUser.id, payload);
      setNotice(`Updated profile for ${selectedUser.username}.`);
      setSelectedUser(null);
      await loadUsers();
    } catch (err) {
      setModalError(err?.response?.data?.error || "Could not update user.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await deleteUserById(deleteTarget.id);
      setNotice(`Deleted account "${deleteTarget.username}".`);
      setDeleteTarget(null);
      await loadUsers();
    } catch (err) {
      setError(err?.response?.data?.error || "Could not delete user.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="dashboard-page p-4 md:p-6 space-y-5">
      <header className="dashboard-header flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="dashboard-eyebrow">Administration</p>
          <h1 className="text-2xl font-bold text-[var(--app-text)]">User Management</h1>
          <p className="dashboard-subtitle">
            Search, inspect, and manage registered student and administrator accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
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

      <div className="dashboard-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--app-text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, username, email, or student ID..."
            className="w-full rounded-xl border border-[var(--app-border)] bg-transparent py-2 pl-9 pr-3 text-sm text-[var(--app-text)] focus:border-indigo-400 focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          aria-label="Filter by role"
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3 py-2 text-sm text-[var(--app-text)]"
        >
          <option value="all">All Roles</option>
          <option value="student">Students</option>
          <option value="admin">Administrators</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3 py-2 text-sm text-[var(--app-text)]"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
        </select>
      </div>

      <div className="dashboard-card overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="p-6 text-sm text-[var(--app-text-muted)]">Loading users...</div>
        ) : pagedUsers.length === 0 ? (
          <div className="p-6 text-sm text-[var(--app-text-muted)]">No matching users found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--app-border)] bg-[var(--app-surface-soft)] text-xs uppercase text-[var(--app-text-muted)]">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Registered</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {pagedUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const status = u.account_status || "active";
                  return (
                    <tr key={u.id} className="hover:bg-[var(--app-surface-soft)]/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[var(--app-text)]">
                          {u.name || u.username}
                          {isSelf && (
                            <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[var(--app-text-muted)]">
                          @{u.username}
                          {u.student_id ? ` · ${u.student_id}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[var(--app-text-muted)]">{u.email}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            u.role === "admin"
                              ? "bg-purple-100 text-purple-800"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {u.role || "student"}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            status === "on_hold"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-[var(--app-text-muted)]">
                        {formatDate(u.created_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openDetailModal(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--app-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--app-text)] hover:bg-[var(--app-surface-soft)]"
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? "You cannot delete your own account" : "Delete user"}
                            onClick={() => setDeleteTarget(u)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredUsers.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-[var(--app-border)] px-4 py-3 text-xs text-[var(--app-text-muted)]">
            <span>
              Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filteredUsers.length)} of{" "}
              {filteredUsers.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-[var(--app-border)] px-2.5 py-1 disabled:opacity-40"
              >
                Previous
              </button>
              <span>
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-[var(--app-border)] px-2.5 py-1 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => !saving && setSelectedUser(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[var(--app-text)]">User Profile</h2>
                <p className="text-xs text-[var(--app-text-muted)]">
                  @{selectedUser.username} · Role: {selectedUser.role}
                  {selectedUser.student_id ? ` · ${selectedUser.student_id}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-lg p-1 text-[var(--app-text-muted)] hover:bg-[var(--app-surface-soft)]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="mt-4 space-y-4">
              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800" role="alert">
                  {modalError}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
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
                  value={editForm.email}
                  onChange={(e) => setEditForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full rounded-xl border border-[var(--app-border)] bg-transparent px-3 py-2 text-sm text-[var(--app-text)]"
                />
              </div>

              {selectedUser.role === "student" && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                      Gender
                    </label>
                    <select
                      value={editForm.gender}
                      onChange={(e) => setEditForm((f) => ({ ...f, gender: e.target.value }))}
                      className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3 py-2 text-sm text-[var(--app-text)]"
                    >
                      <option value="">Select gender</option>
                      {VALID_GENDERS.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--app-text-muted)] mb-1">
                      Age Group
                    </label>
                    <select
                      value={editForm.age_group}
                      onChange={(e) => setEditForm((f) => ({ ...f, age_group: e.target.value }))}
                      className="w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-card,#ffffff)] px-3 py-2 text-sm text-[var(--app-text)]"
                    >
                      <option value="">Not set</option>
                      {VALID_AGE_GROUPS.map((ag) => (
                        <option key={ag} value={ag}>{ag}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t border-[var(--app-border)] text-xs text-[var(--app-text-muted)]">
                <span>Registered: {formatDate(selectedUser.created_at)}</span>
                <span>Status: {selectedUser.account_status || "active"}</span>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="rounded-xl border border-[var(--app-border)] px-4 py-2 text-sm font-medium text-[var(--app-text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete User Account"
        message={`Are you sure you want to permanently delete "${deleteTarget?.username}"? This action cannot be undone.`}
        confirmLabel="Delete Account"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

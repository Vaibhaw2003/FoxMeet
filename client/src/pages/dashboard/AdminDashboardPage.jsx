import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Phone,
  Search,
  Shield,
  Users,
  Video,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminService } from '@/services/adminService';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDateTime } from '@/utils/formatters';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';
import Input from '@/components/common/Input';
import { ErrorBanner, Spinner } from '@/components/common/Feedback';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [analytics, setAnalytics] = useState([]);
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const debouncedSearch = useDebounce(userSearch, 300);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [overviewRes, analyticsRes, usersRes, reportsRes] = await Promise.all([
        adminService.getOverview(),
        adminService.getAnalytics().catch(() => ({ series: [] })),
        adminService.getUsers({ q: debouncedSearch.trim() }),
        adminService.getReports().catch(() => []),
      ]);

      setOverview(overviewRes?.overview || overviewRes);
      setAnalytics(
        Array.isArray(analyticsRes)
          ? analyticsRes
          : analyticsRes?.series || analyticsRes?.analytics || []
      );
      setUsers(Array.isArray(usersRes) ? usersRes : usersRes?.users || usersRes?.items || []);
      setReports(
        Array.isArray(reportsRes) ? reportsRes : reportsRes?.reports || reportsRes?.items || []
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load admin dashboard. Check permissions.'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleToggleUserStatus = async (user) => {
    const userId = user._id || user.id;
    const nextSuspended = !user.isSuspended;
    try {
      await adminService.updateUserStatus(userId, { isSuspended: nextSuspended });
      setUsers((prev) =>
        prev.map((u) => ((u._id || u.id) === userId ? { ...u, isSuspended: nextSuspended } : u))
      );
      toast.success(nextSuspended ? 'User suspended' : 'User reactivated');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update user status.'));
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    try {
      await adminService.updateUserRole(userId, nextRole);
      setUsers((prev) =>
        prev.map((u) => ((u._id || u.id) === userId ? { ...u, role: nextRole } : u))
      );
      toast.success(`Role updated to ${nextRole}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update user role.'));
    }
  };

  const handleResolveReport = async (reportId, resolution) => {
    try {
      await adminService.resolveReport(reportId, { status: resolution });
      setReports((prev) =>
        prev.map((r) => ((r._id || r.id) === reportId ? { ...r, status: resolution } : r))
      );
      toast.success(`Report marked as ${resolution}`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to update report.'));
    }
  };

  const statCards = [
    {
      label: 'Total Users',
      value: overview?.totalUsers ?? users.length ?? 0,
      icon: Users,
      accent: 'text-[#F97316] bg-[#F97316]/15',
    },
    {
      label: 'Active Users',
      value: overview?.activeUsers ?? 0,
      icon: Activity,
      accent: 'text-[#22C55E] bg-[#22C55E]/15',
    },
    {
      label: 'Total Calls',
      value: overview?.totalCalls ?? 0,
      icon: Phone,
      accent: 'text-[#FB923C] bg-[#FB923C]/15',
    },
    {
      label: 'Total Meetings',
      value: overview?.totalMeetings ?? 0,
      icon: Video,
      accent: 'text-[#38BDF8] bg-[#38BDF8]/15',
    },
    {
      label: 'Reported Users',
      value: overview?.reportedUsers ?? reports.length ?? 0,
      icon: AlertTriangle,
      accent: 'text-[#EF4444] bg-[#EF4444]/15',
    },
  ];

  const maxMetric = Math.max(
    1,
    ...analytics.map((d) => Math.max(d.calls || 0, d.meetings || 0, d.users || 0))
  );

  return (
    <div className="mx-auto max-w-7xl p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F97316]/15 text-[#F97316] border border-[#F97316]/30">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-[#F8FAFC]">Admin Control Center</h2>
            <p className="text-sm text-[#94A3B8]">
              Platform telemetry, user moderation, and safety reports.
            </p>
          </div>
        </div>
        <Button variant="secondary" onClick={loadAdminData}>
          Refresh Data
        </Button>
      </div>

      <ErrorBanner message={error} onRetry={loadAdminData} />

      {loading ? (
        <div className="py-16">
          <Spinner size="lg" label="Loading platform metrics..." />
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {statCards.map(({ label, value, icon: Icon, accent }) => (
              <div key={label} className="fox-card p-5 space-y-3">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                    {label}
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-[#F8FAFC]">{value}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Platform Analytics */}
          <section className="fox-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-[#F8FAFC]">Platform Analytics</h3>
                <p className="text-xs text-[#94A3B8]">
                  Calls, meetings, and user activity breakdown across recent intervals.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#F97316]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#F97316]" /> Calls
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#22C55E]" /> Meetings
                </span>
              </div>
            </div>

            {analytics.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#94A3B8]">
                No analytics intervals returned from backend yet.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 pt-2">
                {analytics.slice(-7).map((item, idx) => (
                  <div
                    key={item.label || idx}
                    className="rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-3 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-end gap-2 h-24 pt-2">
                      <div
                        title={`Calls: ${item.calls || 0}`}
                        className="flex-1 rounded-t-md bg-[#F97316] transition-all"
                        style={{
                          height: `${Math.max(8, Math.round(((item.calls || 0) / maxMetric) * 100))}%`,
                        }}
                      />
                      <div
                        title={`Meetings: ${item.meetings || 0}`}
                        className="flex-1 rounded-t-md bg-[#22C55E] transition-all"
                        style={{
                          height: `${Math.max(8, Math.round(((item.meetings || 0) / maxMetric) * 100))}%`,
                        }}
                      />
                    </div>
                    <p className="text-center text-[11px] font-medium text-[#94A3B8] truncate">
                      {item.label || item.date}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* User Management + Reported Users */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* User Management Table */}
            <section className="lg:col-span-2 fox-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h3 className="text-base font-bold text-[#F8FAFC]">User Management</h3>
                <div className="w-full sm:w-64">
                  <Input
                    icon={Search}
                    placeholder="Filter users..."
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#2A374C] text-[#94A3B8] uppercase">
                      <th className="py-3 pr-4">User</th>
                      <th className="py-3 pr-4">Role</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2A374C]/60">
                    {users.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#94A3B8]">
                          No users found.
                        </td>
                      </tr>
                    ) : (
                      users.map((u) => {
                        const uid = u._id || u.id;
                        return (
                          <tr key={uid} className="hover:bg-[#151F30]/50">
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-2.5">
                                <Avatar src={u.avatar} name={u.fullName || u.username} size="sm" />
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#F8FAFC] truncate">
                                    {u.fullName}
                                  </p>
                                  <p className="text-[#94A3B8] truncate">{u.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <select
                                value={u.role || 'user'}
                                onChange={(e) => handleRoleChange(uid, e.target.value)}
                                className="rounded-lg bg-[#0B1120] border border-[#2A374C] px-2 py-1 text-xs text-[#F8FAFC]"
                              >
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                              </select>
                            </td>
                            <td className="py-3 pr-4">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  u.isSuspended
                                    ? 'bg-[#EF4444]/15 text-[#EF4444]'
                                    : 'bg-[#22C55E]/15 text-[#22C55E]'
                                }`}
                              >
                                {u.isSuspended ? 'Suspended' : 'Active'}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <Button
                                size="sm"
                                variant={u.isSuspended ? 'success' : 'danger'}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {u.isSuspended ? 'Activate' : 'Suspend'}
                              </Button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Reported Users */}
            <section className="fox-card p-6 space-y-4">
              <h3 className="text-base font-bold text-[#F8FAFC]">
                Reported Users ({reports.length})
              </h3>
              {reports.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CheckCircle2 className="mx-auto h-8 w-8 text-[#22C55E]" />
                  <p className="text-xs text-[#94A3B8]">No pending user reports.</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[420px] overflow-y-auto">
                  {reports.map((report) => {
                    const rid = report._id || report.id;
                    const reported = report.reportedUser || report.target || {};
                    return (
                      <div
                        key={rid}
                        className="rounded-xl bg-[#0B1120]/70 border border-[#2A374C] p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#F8FAFC]">
                            {reported.fullName || reported.username || 'Reported User'}
                          </p>
                          <span className="rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#F59E0B]">
                            {report.status || 'pending'}
                          </span>
                        </div>
                        <p className="text-xs text-[#94A3B8]">
                          Reason: {report.reason || 'Policy violation'}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {formatDateTime(report.createdAt)}
                        </p>
                        {report.status !== 'resolved' && (
                          <div className="flex items-center gap-2 pt-1">
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => handleResolveReport(rid, 'dismissed')}
                              className="flex-1"
                            >
                              Dismiss
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => handleResolveReport(rid, 'resolved')}
                              className="flex-1"
                            >
                              Resolve
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export default AdminDashboardPage;

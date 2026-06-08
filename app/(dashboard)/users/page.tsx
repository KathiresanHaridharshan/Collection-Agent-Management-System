'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import {
  Search,
  Plus,
  UserCheck,
  UserX,
  Shield,
  Key,
  Clock,
  Eye,
  AlertCircle,
  X,
  Settings,
  History,
  Activity,
  CheckCircle,
  Laptop,
  Globe
} from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import { Role } from '@/lib/types';

export default function UsersAdminPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const currentUserRole = (session?.user as any)?.role as Role;

  const [activeTab, setActiveTab] = useState<'directory' | 'audit'>('directory');
  const [search, setSearch] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [selectedAuditLog, setSelectedAuditLog] = useState<any | null>(null);

  // Form State for User Creation
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: Role.SUPERVISOR,
    isActive: true,
  });
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);

  // Form State for Password Reset
  const [resettingUser, setResettingUser] = useState<any | null>(null);
  const [newPassword, setNewPassword] = useState('');

  // Fetch Users
  const { data: usersRes, isLoading: isUsersLoading } = useQuery({
    queryKey: ['usersList'],
    queryFn: async () => {
      const res = await fetch('/api/users');
      if (!res.ok) throw new Error('Failed to fetch users');
      return res.json();
    },
  });
  const users = usersRes?.data || [];

  // Fetch Audit Logs
  const { data: auditRes, isLoading: isAuditLoading } = useQuery({
    queryKey: ['auditLogs'],
    queryFn: async () => {
      const res = await fetch('/api/audit-logs');
      if (!res.ok) throw new Error('Failed to fetch audit logs');
      return res.json();
    },
    enabled: activeTab === 'audit',
  });
  const auditLogs = auditRes?.data || [];

  // Create User Mutation
  const createUserMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to register user');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usersList'] });
      setFormSuccess(true);
      setFormError('');
      setFormData({ name: '', email: '', password: '', role: Role.SUPERVISOR, isActive: true });
      setTimeout(() => {
        setIsDrawerOpen(false);
        setFormSuccess(false);
      }, 1500);
    },
    onError: (err: any) => {
      setFormError(err.message);
      setFormSuccess(false);
    },
  });

  // Toggle Active Mutation
  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      });
      if (!res.ok) throw new Error('Failed to toggle status');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usersList'] });
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
    },
  });

  // Reset Password Mutation
  const resetPasswordMutation = useMutation({
    mutationFn: async ({ id, password }: { id: string; password: string }) => {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) throw new Error('Failed to reset password');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
      setResettingUser(null);
      setNewPassword('');
      alert('Password reset completed successfully!');
    },
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createUserMutation.mutate(formData);
  };

  const handleToggleActive = (id: string, currentActive: boolean) => {
    toggleActiveMutation.mutate({ id, isActive: !currentActive });
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resettingUser || !newPassword) return;
    resetPasswordMutation.mutate({ id: resettingUser.id, password: newPassword });
  };

  const filteredUsers = users.filter((u: any) =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  const isAdmin = currentUserRole === Role.ADMINISTRATOR || currentUserRole === Role.COLLECTION_MANAGER;

  if (!isAdmin) {
    return (
      <div className="text-center py-12 bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <Shield className="h-12 w-12 text-rose-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Access Denied</h3>
        <p className="text-slate-500 dark:text-slate-400 text-sm">System administration is restricted to Executives and Managers.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">System Configuration</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Configure workspace profiles, grant administrative permissions, and inspect security audit trails.</p>
        </div>
        <button
          onClick={() => setIsDrawerOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Supervisor/Officer
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('directory')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'directory' ? 'border-blue-500 text-blue-600 dark:text-white' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <Settings className="h-4 w-4" />
          User Directory ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all flex items-center gap-2 ${
            activeTab === 'audit' ? 'border-blue-500 text-blue-600 dark:text-white' : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <History className="h-4 w-4" />
          Security Audit Trails
        </button>
      </div>

      {/* Directory Tab Panel */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Search bar */}
          <div className="relative w-full sm:w-80">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500" />
            <input
              type="text"
              placeholder="Search by name, email, role..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
            />
          </div>

          {/* Directory Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-sm dark:shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                    <th className="p-4 font-semibold">User Profile</th>
                    <th className="p-4 font-semibold">User Role</th>
                    <th className="p-4 font-semibold">Associated agentCode</th>
                    <th className="p-4 font-semibold">Last Login</th>
                    <th className="p-4 font-semibold">Status</th>
                    <th className="p-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                  {isUsersLoading ? (
                    [...Array(4)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={6} className="p-4 h-12 bg-slate-100/50 dark:bg-slate-900/20" />
                      </tr>
                    ))
                  ) : filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-500">
                        No profiles matching filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u: any, index: number) => (
                      <tr
                        key={u.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                          index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                        }`}
                      >
                        <td className="p-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{u.name}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="p-4 text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                          {u.role.replace(/_/g, ' ')}
                        </td>
                        <td className="p-4 font-mono text-xs text-slate-650 dark:text-slate-400">
                          {u.agentProfile?.agentCode || <span className="text-slate-400 dark:text-slate-650 italic">None</span>}
                        </td>
                        <td className="p-4 text-slate-500 dark:text-slate-400">
                          {u.lastLoginAt ? formatDateTime(u.lastLoginAt) : <span className="text-slate-400 dark:text-slate-650 italic">Never</span>}
                        </td>
                        <td className="p-4">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              u.isActive
                                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-250 dark:border-emerald-500/20'
                                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-250 dark:border-rose-500/20'
                            }`}
                          >
                            {u.isActive ? 'Active' : 'Blocked'}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-3">
                          <button
                            onClick={() => setResettingUser(u)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                          >
                            <Key className="h-3 w-3 text-amber-600 dark:text-amber-500" />
                            Reset Pass
                          </button>
                          <button
                            onClick={() => handleToggleActive(u.id, u.isActive)}
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              u.isActive ? 'text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300' : 'text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300'
                            }`}
                          >
                            {u.isActive ? <UserX className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                            {u.isActive ? 'Block' : 'Unblock'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Security Audit Trail Panel */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-sm dark:shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                    <th className="p-4 font-semibold">Action Performed</th>
                    <th className="p-4 font-semibold">Module</th>
                    <th className="p-4 font-semibold">User Actor</th>
                    <th className="p-4 font-semibold">Timestamp</th>
                    <th className="p-4 font-semibold">IP Address / Client</th>
                    <th className="p-4 font-semibold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                  {isAuditLoading ? (
                    [...Array(5)].map((_, i) => (
                      <tr key={i} className="animate-pulse">
                        <td colSpan={6} className="p-4 h-10 bg-slate-100/50 dark:bg-slate-900/20" />
                      </tr>
                    ))
                  ) : auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-500">
                        No audit logs available.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log: any, index: number) => (
                      <tr
                        key={log.id}
                        className={`hover:bg-slate-50 dark:hover:bg-slate-800/20 transition-colors ${
                          index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                        }`}
                      >
                        <td className="p-4 font-bold text-slate-900 dark:text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <Activity className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                            {log.action.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="p-4 font-semibold text-slate-600 dark:text-slate-350">{log.module}</td>
                        <td className="p-4">
                          <div className="font-semibold text-slate-900 dark:text-white">{log.user?.name || 'Direct / System'}</div>
                          <div className="text-[10px] text-slate-500">{log.user?.email || 'N/A'}</div>
                        </td>
                        <td className="p-4 text-slate-500 dark:text-slate-400">{formatDateTime(log.timestamp)}</td>
                        <td className="p-4 text-slate-500 dark:text-slate-400">
                          <div className="flex items-center gap-1">
                            <Globe className="h-3 w-3 text-slate-400 dark:text-slate-500" />
                            {log.ipAddress || '127.0.0.1'}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-650 truncate max-w-xs mt-0.5">
                            <Laptop className="h-2.5 w-2.5" />
                            {log.userAgent || 'Unknown client'}
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          {(log.oldValue || log.newValue) && (
                            <button
                              onClick={() => setSelectedAuditLog(log)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Inspect Values
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER FOR REGISTRATION */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          <div className="absolute inset-0" onClick={() => setIsDrawerOpen(false)}></div>
          <div className="relative w-full max-w-md h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col p-6 animate-drawer">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="h-5 w-5 text-blue-600 dark:text-blue-500" />
                Register Staff Account
              </h2>
              <button onClick={() => setIsDrawerOpen(false)} className="text-slate-400 hover:text-slate-800 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="flex-1 overflow-y-auto py-6 space-y-4 pr-1">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  Staff account created successfully!
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ruwan Silva"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. ruwan@cams.local"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Starter Password</label>
                <input
                  type="password"
                  required
                  placeholder="Password must be at least 6 characters"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-450 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">System Role Permission</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value as Role })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-850 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
                >
                  <option value="SUPERVISOR">Supervisor</option>
                  <option value="COLLECTION_MANAGER">Collection Manager</option>
                  <option value="FINANCE_OFFICER">Finance Officer</option>
                  <option value="AUDITOR">Auditor</option>
                  <option value="ADMINISTRATOR">Administrator</option>
                </select>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-550 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createUserMutation.isPending}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20"
                >
                  {createUserMutation.isPending ? 'Registering...' : 'Register User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PASSWORD RESET MODAL */}
      {resettingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4 animate-modal">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Reset User Password</h3>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Resetting password for: <strong className="text-slate-800 dark:text-slate-200">{resettingUser.name} ({resettingUser.email})</strong>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Enter New Password</label>
                <input
                  type="password"
                  required
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResettingUser(null)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-550 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetPasswordMutation.isPending}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500"
                >
                  {resetPasswordMutation.isPending ? 'Saving...' : 'Reset Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AUDIT LOG INSPECT VALUES DIALOG */}
      {selectedAuditLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-4">
              <h3 className="text-md font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="h-5 w-5 text-blue-600 dark:text-blue-500" />
                Audit Log Values Inspection
              </h3>
              <button onClick={() => setSelectedAuditLog(null)} className="text-slate-405 hover:text-slate-800 dark:hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1 text-xs">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-150 dark:border-slate-850">
                <div>
                  <span className="text-slate-500">Action</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedAuditLog.action}</div>
                </div>
                <div>
                  <span className="text-slate-500">Performed Date</span>
                  <div className="font-bold text-slate-700 dark:text-slate-300 mt-0.5">{formatDateTime(selectedAuditLog.timestamp)}</div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {selectedAuditLog.oldValue && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">Previous Values (Before)</span>
                    <pre className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-850 rounded-xl overflow-x-auto text-[10px] text-slate-600 dark:text-slate-400 font-mono">
                      {JSON.stringify(selectedAuditLog.oldValue, null, 2)}
                    </pre>
                  </div>
                )}
                {selectedAuditLog.newValue && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">New Values (After)</span>
                    <pre className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-150 dark:border-slate-850 rounded-xl overflow-x-auto text-[10px] text-slate-600 dark:text-slate-350 font-mono">
                      {JSON.stringify(selectedAuditLog.newValue, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-200 dark:border-slate-800 mt-4">
              <button
                onClick={() => setSelectedAuditLog(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2 text-xs font-bold text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-900"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

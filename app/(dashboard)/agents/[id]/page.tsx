'use client';

import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  User,
  Shield,
  MapPin,
  Target,
  DollarSign,
  TrendingUp,
  Briefcase,
  Activity as ActivityIcon,
  Calendar,
  AlertCircle,
  ArrowLeft,
  CheckCircle,
  Clock,
  ChevronRight,
  ListTodo
} from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { useTheme } from 'next-themes';
import { formatLKR, formatDate, formatDateTime } from '@/lib/utils';
import { AgentStatus } from '@/lib/types';

export default function AgentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const id = params.id as string;
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const [activeTab, setActiveTab] = useState<'performance' | 'cases' | 'routes' | 'activities'>('performance');
  const [isEditingTarget, setIsEditingTarget] = useState(false);
  const [newTarget, setNewTarget] = useState('');
  const [newStatus, setNewStatus] = useState<AgentStatus>(AgentStatus.ACTIVE);
  const [updateError, setUpdateError] = useState('');
  const [updateSuccess, setUpdateSuccess] = useState(false);

  // Fetch Agent Details
  const { data: response, isLoading, error } = useQuery({
    queryKey: ['agentDetails', id],
    queryFn: async () => {
      const res = await fetch(`/api/agents/${id}`);
      if (!res.ok) throw new Error('Failed to fetch agent profile');
      return res.json();
    },
  });

  const agentData = response?.data;
  const agent = agentData?.agent;
  const stats = agentData?.stats;
  const recentActivities = agentData?.recentActivities || [];
  const performanceTrend = agentData?.performanceTrend || [];

  // Fetch cases assigned to the agent specifically for the caseload tab
  const { data: casesResponse } = useQuery({
    queryKey: ['agentCases', id],
    queryFn: async () => {
      const res = await fetch(`/api/cases?agentId=${id}&limit=100`);
      if (!res.ok) throw new Error('Failed to fetch agent cases');
      return res.json();
    },
    enabled: !!id,
  });
  const agentCases = casesResponse?.data?.cases || [];

  useEffect(() => {
    if (agent) {
      setNewTarget(String(agent.collectionTarget));
      setNewStatus(agent.status);
    }
  }, [agent]);

  // Update target/status Mutation
  const updateAgentMutation = useMutation({
    mutationFn: async (payload: { collectionTarget: number; status: AgentStatus }) => {
      const res = await fetch(`/api/agents/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update target');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agentDetails', id] });
      setUpdateSuccess(true);
      setUpdateError('');
      setIsEditingTarget(false);
      setTimeout(() => setUpdateSuccess(false), 2000);
    },
    onError: (err: any) => {
      setUpdateError(err.message);
    },
  });

  const handleUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateAgentMutation.mutate({
      collectionTarget: Number(newTarget),
      status: newStatus,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-24 bg-slate-200 dark:bg-slate-800 animate-pulse rounded" />
        <div className="h-32 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-24 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="text-center py-12 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 shadow-xl">
        <AlertCircle className="h-12 w-12 text-rose-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Error Loading Profile</h3>
        <p className="text-slate-500 dark:text-slate-400 text-sm">The agent record could not be found or you do not have permission.</p>
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 dark:hover:text-white transition-all"
        >
          <ArrowLeft className="h-4 w-4" /> Go Back
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back to Agents */}
      <div>
        <button
          onClick={() => router.push('/agents')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-850 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Agents Directory
        </button>
      </div>

      {/* Profile Header */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-600">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-4 bg-blue-600/10 rounded-2xl text-blue-500 dark:text-blue-400 border border-blue-500/10">
              <User className="h-8 w-8" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">{agent.user.name}</h1>
                <span className="font-mono text-xs font-bold bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 px-2 py-0.5 rounded text-blue-600 dark:text-blue-400">
                  {agent.agentCode}
                </span>
              </div>
              <p className="text-sm text-slate-500 dark:text-slate-400">{agent.user.email}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  Region: <strong className="text-slate-705 dark:text-slate-300">{agent.assignedRegion}</strong>
                </span>
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5" />
                  Team: <strong className="text-slate-705 dark:text-slate-300">{agent.teamName}</strong>
                </span>
                {agent.supervisor && (
                  <span className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5" />
                    Supervisor: <strong className="text-slate-705 dark:text-slate-300">{agent.supervisor.user.name}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 self-start md:self-center">
            <span
              className={`inline-flex items-center justify-center rounded-xl px-3 py-1.5 text-xs font-bold ${
                agent.status === 'ACTIVE'
                  ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                  : agent.status === 'INACTIVE'
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-655 dark:text-slate-400'
                  : 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20'
              }`}
            >
              {agent.status}
            </span>
            <button
              onClick={() => setIsEditingTarget(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 px-4 py-1.5 text-xs font-bold text-slate-700 dark:text-white transition-all shadow-sm"
            >
              <Target className="h-4 w-4 text-blue-500 dark:text-blue-400" />
              Adjust Targets
            </button>
          </div>
        </div>
      </div>

      {/* Target Setting / Status Update Modal */}
      {isEditingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Adjust Agent Details</h3>
            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Collection Target (LKR)</label>
                <input
                  type="number"
                  required
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Agent Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as AgentStatus)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
                >
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                  <option value="SUSPENDED">Suspended</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditingTarget(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateAgentMutation.isPending}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20"
                >
                  {updateAgentMutation.isPending ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-950 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Assigned Cases</span>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.totalCases}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{stats.activeCases} active caseload</p>
        </div>

        <div className="bg-white dark:bg-slate-950 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Resolved Cases</span>
          <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{stats.closedCases}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Fully paid or settled</p>
        </div>

        <div className="bg-white dark:bg-slate-950 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Total Collected</span>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-1 truncate">{formatLKR(stats.totalCollected)}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Target: {formatLKR(agent.collectionTarget)}</p>
        </div>

        <div className="bg-white dark:bg-slate-950 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase">Achievement</span>
          <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stats.targetProgress.toFixed(1)}%</h3>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1 rounded overflow-hidden mt-2">
            <div
              className="bg-emerald-500 h-1"
              style={{ width: `${Math.min(stats.targetProgress, 100)}%` }}
            ></div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto">
        <button
          onClick={() => setActiveTab('performance')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'performance' ? 'border-blue-500 text-blue-600 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Performance Analytics
        </button>
        <button
          onClick={() => setActiveTab('cases')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'cases' ? 'border-blue-500 text-blue-600 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Caseload ({agentCases.length})
        </button>
        <button
          onClick={() => setActiveTab('routes')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'routes' ? 'border-blue-500 text-blue-600 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Routes History ({agent.routes?.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('activities')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'activities' ? 'border-blue-500 text-blue-600 dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Recent Activity ({recentActivities.length})
        </button>
      </div>

      {/* Tab Panels */}
      <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl min-h-[350px]">
        {/* PERFORMANCE TAB */}
        {activeTab === 'performance' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-500" />
                Monthly Cash Collections Trend (Last 6 Months)
              </h3>
            </div>
            <div className="h-72">
              {performanceTrend.length === 0 ? (
                <div className="flex h-full items-center justify-center text-slate-500 text-xs">No collections trend recorded.</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={performanceTrend}>
                    <defs>
                      <linearGradient id="colorCollected" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="month" stroke="#64748B" fontSize={11} />
                    <YAxis stroke="#64748B" fontSize={11} tickFormatter={(val) => `LKR ${val / 1000}k`} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? '#020617' : '#ffffff',
                        borderColor: isDark ? '#1e293b' : '#e2e8f0',
                        color: isDark ? '#ffffff' : '#0f172a',
                        fontSize: 12
                      }}
                      formatter={(val) => [formatLKR(Number(val)), 'Collected']}
                    />
                    <Area type="monotone" dataKey="collected" stroke="#10B981" strokeWidth={2} fillOpacity={1} fill="url(#colorCollected)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}

        {/* CASELATION TAB */}
        {activeTab === 'cases' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Case #</th>
                  <th className="pb-3 font-semibold">Customer</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Priority</th>
                  <th className="pb-3 font-semibold text-right">Outstanding Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {agentCases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">No cases currently assigned.</td>
                  </tr>
                ) : (
                  agentCases.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white">
                        <Link href={`/cases/${c.id}`} className="hover:underline text-blue-600 dark:text-blue-400">
                          {c.caseNumber}
                        </Link>
                      </td>
                      <td className="py-3">{c.customer.fullName}</td>
                      <td className="py-3">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.priority === 'URGENT' ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}>
                          {c.priority}
                        </span>
                      </td>
                      <td className="py-3 text-right font-mono font-semibold text-slate-900 dark:text-white">{formatLKR(c.customer.outstandingBalance)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ROUTES HISTORY TAB */}
        {activeTab === 'routes' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Route Date</th>
                  <th className="pb-3 font-semibold">Planned Stops</th>
                  <th className="pb-3 font-semibold">Distance (km)</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {!agent.routes || agent.routes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">No route logs available.</td>
                  </tr>
                ) : (
                  agent.routes.map((route: any) => {
                    const stops = Array.isArray(route.plannedStops) ? route.plannedStops : [];
                    return (
                      <tr key={route.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-colors">
                        <td className="py-3 font-semibold text-slate-900 dark:text-white">{formatDate(route.date)}</td>
                        <td className="py-3">{stops.length} Customer Stops</td>
                        <td className="py-3 font-mono">{route.totalDistance ? `${route.totalDistance.toFixed(1)} km` : '-'}</td>
                        <td className="py-3">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            route.status === 'COMPLETED' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400'
                          }`}>
                            {route.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link href={`/routes/${route.id}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                            View on Map
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ACTIVITIES TAB */}
        {activeTab === 'activities' && (
          <div className="relative border-l border-slate-200 dark:border-slate-800 pl-4 space-y-6">
            {recentActivities.length === 0 ? (
              <div className="text-slate-555 dark:text-slate-500 text-xs py-6">No recent actions recorded.</div>
            ) : (
              recentActivities.map((act: any) => (
                <div key={act.id} className="relative group">
                  {/* Dot */}
                  <span className="absolute -left-[21px] top-1.5 h-3.5 w-3.5 rounded-full bg-white dark:bg-slate-900 border-2 border-blue-500" />
                  
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{act.type.replace('_', ' ')}</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">{formatDateTime(act.activityDate)}</span>
                      <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-655 dark:text-slate-400">
                        Case: {act.case.caseNumber} ({act.case.customer.fullName})
                      </span>
                    </div>
                    <div className="text-xs text-slate-655 dark:text-slate-400 font-semibold">Outcome: {act.outcome}</div>
                    {act.notes && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl italic">"{act.notes}"</p>}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

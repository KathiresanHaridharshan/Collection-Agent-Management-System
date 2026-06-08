'use client';

import React from 'react';
import { useSession } from 'next-auth/react';
import { useQuery } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Briefcase,
  Users as UsersIcon,
  CheckCircle,
  AlertOctagon,
  Percent,
  Clock,
  MapPin,
  ShieldCheck,
  Calendar
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend
} from 'recharts';
import { formatLKR, formatDate, formatDateTime } from '@/lib/utils';
import { Role } from '@/lib/types';
import { useTheme } from 'next-themes';


// Dynamically import map to prevent SSR errors
const LeafletMap = dynamic(() => import('@/components/maps/map'), { ssr: false });

export default function DashboardPage() {
  const { data: session } = useSession();
  const role = (session?.user as any)?.role as Role;
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const { data: response, isLoading } = useQuery({
    queryKey: ['dashboardSummary', role],
    queryFn: async () => {
      const res = await fetch('/api/dashboard/summary');
      if (!res.ok) throw new Error('Failed to fetch summary data');
      return res.json();
    },
    enabled: !!role,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800 lg:col-span-2" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  const data = response?.data;

  // Render correct dashboard based on role
  if (role === Role.ADMINISTRATOR || role === Role.COLLECTION_MANAGER || role === Role.AUDITOR) {
    return <AdminManagerView data={data} role={role} isDark={isDark} />;
  }

  if (role === Role.SUPERVISOR) {
    return <SupervisorView data={data} isDark={isDark} />;
  }

  if (role === Role.COLLECTION_AGENT) {
    return <AgentView data={data} isDark={isDark} />;
  }

  if (role === Role.FINANCE_OFFICER) {
    return <FinanceView data={data} isDark={isDark} />;
  }

  return (
    <div className="p-8 text-center text-slate-500 dark:text-slate-400">
      Unsupported role dashboard.
    </div>
  );
}

// ==========================================
// ADMINISTRATOR / MANAGER VIEW
// ==========================================
function AdminManagerView({ data, role, isDark }: { data: any; role: Role; isDark: boolean }) {
  const stats = data?.stats || {};
  const recentPayments = data?.recentPayments || [];
  const escalatedCases = data?.escalatedCases || [];
  const collectionTrend = data?.collectionTrend || [];
  const topAgents = data?.topAgents || [];
  const statusDistribution = data?.statusDistribution || [];
  const paymentMethods = data?.paymentMethods || [];

  const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#F43F5E', '#8B5CF6', '#EC4899', '#6B7280'];

  // Mock Agent locations for live map widget
  const mockAgentLocations = [
    { agentName: 'Wanindu Hasaranga', lat: 6.9271, lng: 79.8612, lastUpdate: '2m ago' },
    { agentName: 'Charith Asalanka', lat: 6.9312, lng: 79.8588, lastUpdate: '5m ago' },
    { agentName: 'Kusal Mendis', lat: 6.9250, lng: 79.8633, lastUpdate: '10m ago' },
  ];

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">CAMS Executive Dashboard</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Welcome back. Here is the collections overview today.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-500">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-sm">
            <span>Outstanding Balance</span>
            <DollarSign className="h-5 w-5 text-blue-500" />
          </div>
          <div className="mt-4">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">{formatLKR(stats.totalOutstanding)}</h2>
            <div className="flex items-center gap-1 text-xs text-rose-500 mt-2">
              <TrendingUp className="h-3 w-3" />
              <span>+3.2% from last week</span>
            </div>
          </div>
        </div>

        {/* Card 2 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-emerald-500">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-sm">
            <span>Verified Collected Today</span>
            <CheckCircle className="h-5 w-5 text-emerald-500" />
          </div>
          <div className="mt-4">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-mono">{formatLKR(stats.totalCollectedToday)}</h2>
            <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 mt-2">
              <TrendingUp className="h-3 w-3" />
              <span>+12.4% vs target today</span>
            </div>
          </div>
        </div>

        {/* Card 3 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-amber-500">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-sm">
            <span>Active Collection Cases</span>
            <Briefcase className="h-5 w-5 text-amber-500" />
          </div>
          <div className="mt-4">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono">{stats.activeCases}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{stats.closedCases} Fully Paid / Closed</p>
          </div>
        </div>

        {/* Card 4 */}
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-purple-500">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-sm">
            <span>Active Agents</span>
            <UsersIcon className="h-5 w-5 text-purple-500" />
          </div>
          <div className="mt-4">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono">{stats.activeAgents}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">Assigned across 3 regions</p>
          </div>
        </div>
      </div>

      {/* Main Analytics Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Trend Chart */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl lg:col-span-2">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">Collection Trend (Last 30 Days)</h3>
          <div className="h-64">
            {collectionTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-slate-500 text-xs">No payment data in this range.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={collectionTrend}>
                  <XAxis dataKey="date" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} tickFormatter={(val) => `LKR ${val / 1000}k`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#020617' : '#ffffff',
                      borderColor: isDark ? '#1E293B' : '#e2e8f0',
                      color: isDark ? '#fff' : '#0f172a',
                      borderRadius: '12px',
                      fontSize: 12
                    }}
                    formatter={(val) => [formatLKR(Number(val)), 'Amount']}
                  />
                  <Line type="monotone" dataKey="amount" stroke="#3B82F6" strokeWidth={2} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Donut Chart */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">Case Status Distribution</h3>
          <div className="h-64 relative flex flex-col justify-center">
            {statusDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-slate-500 text-xs">No active cases.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="count"
                    nameKey="status"
                  >
                    {statusDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#020617' : '#ffffff',
                      borderColor: isDark ? '#1E293B' : '#e2e8f0',
                      color: isDark ? '#fff' : '#0f172a',
                      borderRadius: '12px',
                      fontSize: 12
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 10, color: isDark ? '#94A3B8' : '#475569' }} layout="horizontal" align="center" verticalAlign="bottom" />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Map Widget and Top Agents */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Live Agent Map */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Live Agent GPS Tracking</h3>
            <span className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/30 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/20">
              <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
              Live
            </span>
          </div>
          <div className="h-80 rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800">
            <LeafletMap agentLiveLocs={mockAgentLocations} />
          </div>
        </div>

        {/* Top Agents */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">Top Performing Agents</h3>
          <div className="h-80">
            {topAgents.length === 0 ? (
              <div className="flex h-full items-center justify-center text-slate-500 text-xs">No payments recorded.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topAgents} layout="vertical">
                  <XAxis type="number" stroke="#64748b" fontSize={10} tickFormatter={(val) => `${val / 1000}k`} />
                  <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={10} width={100} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#020617' : '#ffffff',
                      borderColor: isDark ? '#1E293B' : '#e2e8f0',
                      color: isDark ? '#fff' : '#0f172a',
                      borderRadius: '12px',
                      fontSize: 12
                    }}
                    formatter={(val) => [formatLKR(Number(val)), 'Collected']}
                  />
                  <Bar dataKey="amount" fill="#10B981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Tables (Escalated & Recent) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Escalated Cases */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
          <h3 className="font-bold text-sm text-rose-600 dark:text-rose-400 mb-4 flex items-center gap-2">
            <AlertOctagon className="h-4 w-4" />
            Escalated Cases (Attention Required)
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Case #</th>
                  <th className="pb-3 font-semibold">Customer</th>
                  <th className="pb-3 font-semibold">Assigned Agent</th>
                  <th className="pb-3 font-semibold">Outstanding</th>
                  <th className="pb-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {escalatedCases.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">No escalated cases.</td>
                  </tr>
                ) : (
                  escalatedCases.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white">{c.caseNumber}</td>
                      <td className="py-3">{c.customer.fullName}</td>
                      <td className="py-3">{c.assignedAgent?.user.name || 'Unassigned'}</td>
                      <td className="py-3 font-mono text-slate-600 dark:text-slate-300">{formatLKR(c.customer.outstandingBalance)}</td>
                      <td className="py-3 text-right">
                        <Link href={`/cases/${c.id}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                          Review
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Payments */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">Recent Payments</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Receipt #</th>
                  <th className="pb-3 font-semibold">Customer</th>
                  <th className="pb-3 font-semibold">Amount</th>
                  <th className="pb-3 font-semibold">Method</th>
                  <th className="pb-3 font-semibold">Date</th>
                  <th className="pb-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {recentPayments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">No payments recorded.</td>
                  </tr>
                ) : (
                  recentPayments.map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white">{p.receiptNumber}</td>
                      <td className="py-3">{p.customer.fullName}</td>
                      <td className="py-3 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{formatLKR(p.amount)}</td>
                      <td className="py-3 text-slate-500 dark:text-slate-400">{p.method.replace('_', ' ')}</td>
                      <td className="py-3 text-slate-500 dark:text-slate-400">{formatDate(p.paymentDate)}</td>
                      <td className="py-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          p.isVerified
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20'
                        }`}>
                          {p.isVerified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// SUPERVISOR VIEW
// ==========================================
function SupervisorView({ data, isDark }: { data: any; isDark: boolean }) {
  const stats = data?.stats || {};
  const agentWorkloads = data?.agentWorkloads || [];
  const overduePromises = data?.overduePromises || [];

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Supervisor Portal</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Manage and track your assigned team performance.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Team Total Cases</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{stats.teamCases}</h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-emerald-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Amount Collected (Team)</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{formatLKR(stats.teamCollected)}</h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-purple-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Pending Follow-Ups</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{stats.pendingFollowUps}</h2>
        </div>
      </div>

      {/* Agent Workload Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">Agent Workload & Recovery Breakdown</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="pb-3 font-semibold">Agent Name</th>
                <th className="pb-3 font-semibold">Assigned Cases</th>
                <th className="pb-3 font-semibold">Closed Cases</th>
                <th className="pb-3 font-semibold">Total Recovered</th>
                <th className="pb-3 font-semibold text-right">Workload Ratio</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {agentWorkloads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No agents in your team.</td>
                </tr>
              ) : (
                agentWorkloads.map((agent: any) => (
                  <tr key={agent.name} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 font-semibold text-slate-900 dark:text-white">{agent.name}</td>
                    <td className="py-3 font-mono">{agent.assigned}</td>
                    <td className="py-3 font-mono">{agent.closed}</td>
                    <td className="py-3 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{formatLKR(agent.collected)}</td>
                    <td className="py-3 text-right">
                      <div className="inline-flex w-24 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="bg-blue-500 h-full"
                          style={{ width: `${Math.min((agent.assigned / 15) * 100, 100)}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Overdue Promises Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
        <h3 className="font-bold text-sm text-rose-600 dark:text-rose-400 mb-4">Overdue Promise to Pay Warnings</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="pb-3 font-semibold">Customer</th>
                <th className="pb-3 font-semibold">Agent</th>
                <th className="pb-3 font-semibold">Promised Amount</th>
                <th className="pb-3 font-semibold">Promised Date</th>
                <th className="pb-3 font-semibold text-right">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {overduePromises.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-500">No overdue promises in your team.</td>
                </tr>
              ) : (
                overduePromises.map((ptp: any) => (
                  <tr key={ptp.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 font-semibold text-slate-900 dark:text-white">{ptp.customer.fullName}</td>
                    <td className="py-3">{ptp.agent.user.name}</td>
                    <td className="py-3 font-mono text-amber-600 dark:text-amber-400 font-semibold">{formatLKR(ptp.promisedAmount)}</td>
                    <td className="py-3 text-rose-650 dark:text-rose-400 font-semibold">{formatDate(ptp.promisedDate)}</td>
                    <td className="py-3 text-right text-slate-500 dark:text-slate-400 truncate max-w-xs">{ptp.customerRemarks || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// AGENT VIEW
// ==========================================
function AgentView({ data, isDark }: { data: any; isDark: boolean }) {
  const stats = data?.stats || {};
  const casesList = data?.casesList || [];
  const upcomingPromises = data?.upcomingPromises || [];

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Agent Workspace</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Here is your daily target tracker and case list.</p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Assigned Cases</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{stats.assignedCases}</h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-emerald-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Visits Completed Today</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{stats.visitsToday}</h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-amber-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Calls Logged Today</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{stats.callsToday}</h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-purple-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Collected (Today)</span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-2">{formatLKR(stats.collectedToday)}</h2>
        </div>
      </div>

      {/* Cases List */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Cases */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl lg:col-span-2">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">My Assigned Cases</h3>
          <div className="overflow-y-auto max-h-96">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="pb-3 font-semibold">Case #</th>
                  <th className="pb-3 font-semibold">Customer</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Priority</th>
                  <th className="pb-3 font-semibold text-right">Outstanding</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {casesList.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">No cases assigned to you.</td>
                  </tr>
                ) : (
                  casesList.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white">
                        <Link href={`/cases/${c.id}`} className="hover:underline text-blue-600 dark:text-blue-400">
                          {c.caseNumber}
                        </Link>
                      </td>
                      <td className="py-3">{c.customer.fullName}</td>
                      <td className="py-3">
                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.priority === 'URGENT' ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-950/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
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
        </div>

        {/* Promises */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Clock className="h-4 w-4 text-amber-500" />
            Upcoming Promises
          </h3>
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {upcomingPromises.length === 0 ? (
              <div className="text-slate-500 text-xs py-8 text-center">No upcoming promises.</div>
            ) : (
              upcomingPromises.map((ptp: any) => (
                <div key={ptp.id} className="p-3 rounded-xl bg-slate-50/50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80 text-xs">
                  <div className="flex justify-between items-start font-semibold">
                    <span className="text-slate-800 dark:text-slate-200">{ptp.customer.fullName}</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono">{formatLKR(ptp.promisedAmount)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500 text-[10px] mt-2">
                    <Calendar className="h-3 w-3" />
                    <span>Due: {formatDate(ptp.promisedDate)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// FINANCE OFFICER VIEW
// ==========================================
function FinanceView({ data, isDark }: { data: any; isDark: boolean }) {
  const stats = data?.stats || {};
  const unverifiedQueue = data?.unverifiedQueue || [];

  return (
    <div className="space-y-6 text-slate-800 dark:text-slate-100">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Finance Reconciliation Workspace</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Verify payment records uploaded by collection agents.</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-amber-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Unverified Payments In Queue</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{stats.unverifiedCount}</h2>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-emerald-500">
          <span className="text-slate-500 dark:text-slate-400 text-sm block">Amount Verified Today</span>
          <h2 className="text-3xl font-bold text-slate-900 dark:text-white font-mono mt-2">{formatLKR(stats.verifiedToday)}</h2>
        </div>
      </div>

      {/* Verification Queue */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl">
        <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-4">Pending Verification Queue</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="pb-3 font-semibold">Receipt Number</th>
                <th className="pb-3 font-semibold">Customer</th>
                <th className="pb-3 font-semibold">Collected By</th>
                <th className="pb-3 font-semibold">Amount</th>
                <th className="pb-3 font-semibold">Payment Method</th>
                <th className="pb-3 font-semibold">Date Collected</th>
                <th className="pb-3 font-semibold text-right">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {unverifiedQueue.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">No pending verification records. All caught up!</td>
                </tr>
              ) : (
                unverifiedQueue.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                    <td className="py-3 font-semibold text-slate-900 dark:text-white">{p.receiptNumber}</td>
                    <td className="py-3">{p.customer.fullName}</td>
                    <td className="py-3">{p.agent?.user.name || 'Direct'}</td>
                    <td className="py-3 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{formatLKR(p.amount)}</td>
                    <td className="py-3 text-slate-500 dark:text-slate-400">{p.method.replace('_', ' ')}</td>
                    <td className="py-3 text-slate-500 dark:text-slate-400">{formatDate(p.paymentDate)}</td>
                    <td className="py-3 text-right">
                      <Link href={`/payments/${p.id}`} className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline">
                        Verify Record
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

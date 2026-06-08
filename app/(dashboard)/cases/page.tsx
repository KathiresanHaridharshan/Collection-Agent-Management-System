'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Search,
  Plus,
  ArrowUpDown,
  Download,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Kanban,
  Table as TableIcon,
  Briefcase,
  User,
  Calendar,
  AlertTriangle
} from 'lucide-react';
import { formatLKR, formatDate } from '@/lib/utils';
import { CaseStatus, Priority } from '@/lib/types';

const COLUMNS: CaseStatus[] = [
  CaseStatus.NEW,
  CaseStatus.ASSIGNED,
  CaseStatus.IN_PROGRESS,
  CaseStatus.FOLLOW_UP_REQUIRED,
  CaseStatus.PROMISE_TO_PAY,
  CaseStatus.PARTIAL_PAYMENT_RECEIVED,
  CaseStatus.FULLY_PAID,
  CaseStatus.ESCALATED,
  CaseStatus.CLOSED,
  CaseStatus.WRITTEN_OFF
];

const COLUMN_COLORS: Record<CaseStatus, string> = {
  NEW: 'border-t-blue-500 bg-blue-500/10 text-blue-400',
  ASSIGNED: 'border-t-indigo-500 bg-indigo-500/10 text-indigo-400',
  IN_PROGRESS: 'border-t-purple-500 bg-purple-500/10 text-purple-400',
  FOLLOW_UP_REQUIRED: 'border-t-orange-500 bg-orange-500/10 text-orange-400',
  PROMISE_TO_PAY: 'border-t-pink-500 bg-pink-500/10 text-pink-400',
  PARTIAL_PAYMENT_RECEIVED: 'border-t-teal-500 bg-teal-500/10 text-teal-400',
  FULLY_PAID: 'border-t-emerald-500 bg-emerald-500/10 text-emerald-400',
  ESCALATED: 'border-t-rose-500 bg-rose-500/10 text-rose-400',
  CLOSED: 'border-t-gray-500 bg-gray-500/10 text-gray-400',
  WRITTEN_OFF: 'border-t-slate-700 bg-slate-700/10 text-slate-400'
};

export default function CasesPage() {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const { data: response, isLoading } = useQuery({
    queryKey: ['cases', search, statusFilter, priorityFilter, page, sortBy, sortOrder],
    queryFn: async () => {
      const query = new URLSearchParams({
        search,
        status: statusFilter,
        priority: priorityFilter,
        page: String(page),
        sortBy,
        sortOrder,
      });
      const res = await fetch(`/api/cases?${query.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch cases');
      return res.json();
    },
  });

  // Status Change Mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CaseStatus }) => {
      const res = await fetch(`/api/cases/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed to update case status');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cases'] });
    },
  });

  const handleStatusMove = async (id: string, newStatus: CaseStatus) => {
    try {
      await updateStatusMutation.mutateAsync({ id, status: newStatus });
    } catch (err) {
      console.error(err);
    }
  };

  const exportCSV = () => {
    if (!response?.data?.cases) return;
    const headers = ['Case Number', 'Customer Name', 'Outstanding Balance', 'Agent', 'Status', 'Priority', 'Date Created'];
    const rows = response.data.cases.map((c: any) => [
      c.caseNumber,
      c.customer.fullName,
      c.customer.outstandingBalance,
      c.assignedAgent?.user?.name || 'Unassigned',
      c.status,
      c.priority,
      c.createdAt.split('T')[0],
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e: any) => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CAMS_Cases_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const cases = response?.data?.cases || [];
  const pagination = response?.data?.pagination || { total: 0, pages: 1 };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Collection Cases</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Track case life cycles, priorities, and assigned agent pipelines.</p>
        </div>
        <div className="flex gap-2">
          {/* View Toggles */}
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-1">
            <button
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'kanban'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Kanban className="h-4 w-4" />
              Kanban
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                viewMode === 'table'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <TableIcon className="h-4 w-4" />
              Table
            </button>
          </div>
          <Link
            href="/cases/new"
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all"
          >
            <Plus className="h-4 w-4" />
            New Case
          </Link>
        </div>
      </div>

      {/* Search and filter bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          {/* Search */}
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search case #, customer..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Priority filter */}
          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none transition-colors"
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="URGENT">Urgent</option>
          </select>
        </div>

        <button
          onClick={exportCSV}
          disabled={cases.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 disabled:opacity-50 disabled:pointer-events-none transition-all w-full md:w-auto justify-center"
        >
          <Download className="h-4 w-4" />
          Export to CSV
        </button>
      </div>

      {/* KANBAN BOARD VIEW */}
      {viewMode === 'kanban' && (
        <div className="flex gap-4 overflow-x-auto pb-4 max-h-[600px]">
          {COLUMNS.map((column) => {
            const columnCases = cases.filter((c: any) => c.status === column);
            return (
              <div
                key={column}
                className="flex-shrink-0 w-80 rounded-2xl border border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/20 p-4 space-y-4 flex flex-col max-h-[550px]"
              >
                {/* Column Header */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    {column.replace(/_/g, ' ')}
                  </span>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-400">
                    {columnCases.length}
                  </span>
                </div>

                {/* Case Cards List */}
                <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                  {columnCases.map((c: any) => (
                    <div
                      key={c.id}
                      className={`relative overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 shadow-md transition-all hover:-translate-y-0.5 hover:shadow-lg hover:border-slate-300 dark:hover:border-slate-700 before:absolute before:inset-x-0 before:top-0 before:h-1 ${
                        COLUMN_COLORS[column]
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <Link href={`/cases/${c.id}`} className="font-semibold text-xs text-slate-900 dark:text-white hover:underline">
                          {c.caseNumber}
                        </Link>
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[8px] font-bold ${
                          c.priority === 'URGENT' ? 'bg-rose-100 dark:bg-rose-950 text-rose-600 dark:text-rose-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}>
                          {c.priority}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 mt-2 truncate">{c.customer.fullName}</h4>
                      <p className="font-mono text-xs font-bold text-rose-600 dark:text-rose-400 mt-1">{formatLKR(c.customer.outstandingBalance)}</p>
                      
                      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/60 text-[10px] text-slate-500 dark:text-slate-400">
                        <User className="h-3 w-3" />
                        <span className="truncate">{c.assignedAgent?.user.name || 'Unassigned'}</span>
                      </div>

                      {/* Status Quick-Move Select Dropdown */}
                      <div className="mt-3 flex justify-end">
                        <select
                          value={c.status}
                          onChange={(e) => handleStatusMove(c.id, e.target.value as CaseStatus)}
                          className="text-[9px] font-bold bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded px-1.5 py-0.5 text-slate-600 dark:text-slate-400 focus:outline-none"
                        >
                          {COLUMNS.map((col) => (
                            <option key={col} value={col}>
                              Move to: {col.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {columnCases.length === 0 && (
                    <div className="text-center text-slate-500 dark:text-slate-600 text-[10px] py-8 border border-dashed border-slate-200 dark:border-slate-800/60 rounded-xl">
                      No cases.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                  <th className="p-4 font-semibold">Case #</th>
                  <th className="p-4 font-semibold">Customer</th>
                  <th className="p-4 font-semibold">Assigned Agent</th>
                  <th className="p-4 font-semibold">Status</th>
                  <th className="p-4 font-semibold">Priority</th>
                  <th className="p-4 font-semibold">Outstanding Balance</th>
                  <th className="p-4 font-semibold">Date Created</th>
                  <th className="p-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {isLoading ? (
                  [...Array(5)].map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={8} className="p-4 h-12 bg-slate-100/50 dark:bg-slate-900/20" />
                    </tr>
                  ))
                ) : cases.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-slate-500">
                      No cases found matching filters.
                    </td>
                  </tr>
                ) : (
                  cases.map((c: any, index: number) => (
                    <tr
                      key={c.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                      }`}
                    >
                      <td className="p-4 font-semibold text-slate-900 dark:text-white">{c.caseNumber}</td>
                      <td className="p-4">{c.customer.fullName}</td>
                      <td className="p-4">{c.assignedAgent?.user.name || 'Unassigned'}</td>
                      <td className="p-4">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {c.status}
                        </span>
                      </td>
                      <td className="p-4">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.priority === 'URGENT' ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}>
                          {c.priority}
                        </span>
                      </td>
                      <td className="p-4 font-mono font-semibold text-slate-900 dark:text-white">{formatLKR(c.customer.outstandingBalance)}</td>
                      <td className="p-4 text-slate-500 dark:text-slate-400">{formatDate(c.createdAt)}</td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/cases/${c.id}`}
                          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 hover:underline"
                        >
                          Manage Case
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 p-4">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Showing Page <span className="font-semibold text-slate-900 dark:text-white">{page}</span> of{' '}
                <span className="font-semibold text-slate-900 dark:text-white">{pagination.pages}</span>
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(page - 1)}
                  disabled={page === 1}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setPage(page + 1)}
                  disabled={page === pagination.pages}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

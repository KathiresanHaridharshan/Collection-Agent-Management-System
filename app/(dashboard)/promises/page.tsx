'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import {
  Search,
  Download,
  AlertTriangle,
  CheckCircle,
  XCircle,
  HelpCircle,
  Edit2,
  Clock,
  X,
  UserCheck,
  Calendar,
  Percent,
  TrendingUp,
  AlertOctagon
} from 'lucide-react';
import { formatLKR, formatDate } from '@/lib/utils';
import { PromiseStatus, Role } from '@/lib/types';

export default function PromisesPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const userRole = (session?.user as any)?.role as Role;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedPromise, setSelectedPromise] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<PromiseStatus>(PromiseStatus.PENDING);
  const [remarks, setRemarks] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch Promises
  const { data: response, isLoading } = useQuery({
    queryKey: ['promises', search, statusFilter],
    queryFn: async () => {
      const query = new URLSearchParams({
        search,
        status: statusFilter,
      });
      const res = await fetch(`/api/promises?${query.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch promises');
      return res.json();
    },
  });

  const promises = response?.data || [];

  // Update Mutation
  const updatePromiseMutation = useMutation({
    mutationFn: async ({ id, status, remarks }: { id: string; status: PromiseStatus; remarks: string }) => {
      const res = await fetch(`/api/promises/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ followUpStatus: status, customerRemarks: remarks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update promise');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['promises'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      setIsModalOpen(false);
      setSelectedPromise(null);
      setRemarks('');
      setErrorMsg('');
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  const handleUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPromise) return;
    updatePromiseMutation.mutate({
      id: selectedPromise.id,
      status: newStatus,
      remarks,
    });
  };

  const openUpdateModal = (promise: any) => {
    setSelectedPromise(promise);
    setNewStatus(promise.followUpStatus);
    setRemarks(promise.customerRemarks || '');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const exportCSV = () => {
    if (promises.length === 0) return;
    const headers = ['Case #', 'Customer Name', 'Collected By Agent', 'Promised Amount', 'Promised Date', 'Status', 'Remarks'];
    const rows = promises.map((p: any) => [
      p.case.caseNumber,
      p.customer.fullName,
      p.agent.user.name,
      p.promisedAmount,
      p.promisedDate.split('T')[0],
      p.followUpStatus,
      p.customerRemarks || '',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e: any) => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CAMS_Promises_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Summaries
  const totalCount = promises.length;
  const pendingCount = promises.filter((p: any) => p.followUpStatus === 'PENDING').length;
  const keptCount = promises.filter((p: any) => p.followUpStatus === 'KEPT').length;
  const brokenCount = promises.filter((p: any) => p.followUpStatus === 'BROKEN').length;
  const partialCount = promises.filter((p: any) => p.followUpStatus === 'PARTIAL').length;

  const fulfillmentRate = (keptCount + partialCount) > 0 ? ((keptCount + partialCount) / (keptCount + partialCount + brokenCount)) * 100 : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Promise-to-Pay (PTP) Ledger</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Track debtor commitments, trace broken promises, and verify collections success rates.</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Active Commitments</span>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{pendingCount}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Pending verification date</p>
          </div>
          <div className="p-3 bg-amber-600/10 rounded-xl text-amber-500 dark:text-amber-400">
            <Clock className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Promises Kept</span>
            <h3 className="text-3xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">{keptCount}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{partialCount} partial fulfillments</p>
          </div>
          <div className="p-3 bg-emerald-600/10 rounded-xl text-emerald-600 dark:text-emerald-400">
            <CheckCircle className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Broken Promises</span>
            <h3 className="text-3xl font-bold text-rose-600 dark:text-rose-400 mt-1">{brokenCount}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Triggers immediate follow-ups</p>
          </div>
          <div className="p-3 bg-rose-600/10 rounded-xl text-rose-600 dark:text-rose-400">
            <AlertOctagon className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Fulfillment Rate</span>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{fulfillmentRate.toFixed(1)}%</h3>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-rose-500 to-emerald-500 h-1.5 rounded-full"
                style={{ width: `${fulfillmentRate}%` }}
              ></div>
            </div>
          </div>
          <div className="p-3 bg-blue-600/10 rounded-xl text-blue-500 dark:text-blue-400">
            <Percent className="h-6 w-6" />
          </div>
        </div>
      </div>

      {/* Filters and Actions Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          {/* Search */}
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search debtor customer, agent, case..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none transition-colors"
          >
            <option value="">All Promise Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="KEPT">Kept</option>
            <option value="BROKEN">Broken</option>
            <option value="PARTIAL">Partial</option>
          </select>
        </div>

        <button
          onClick={exportCSV}
          disabled={promises.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 disabled:opacity-50 disabled:pointer-events-none transition-all w-full md:w-auto justify-center"
        >
          <Download className="h-4 w-4" />
          Export to CSV
        </button>
      </div>

      {/* Promises Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                <th className="p-4 font-semibold">Case Number</th>
                <th className="p-4 font-semibold">Customer Name</th>
                <th className="p-4 font-semibold">Assigned Agent</th>
                <th className="p-4 font-semibold">Promised Amount</th>
                <th className="p-4 font-semibold">Commitment Date</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold">Customer Remarks</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={8} className="p-4 h-12 bg-slate-100/50 dark:bg-slate-900/20" />
                  </tr>
                ))
              ) : promises.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertTriangle className="h-8 w-8 text-slate-400 dark:text-slate-600" />
                      <p>No promise-to-pay logs registered.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                promises.map((p: any, index: number) => (
                  <tr
                    key={p.id}
                    className={`hover:bg-slate-550/10 dark:hover:bg-slate-800/40 transition-colors ${
                      index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                    }`}
                  >
                    <td className="p-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                      <Link href={`/cases/${p.case.id}`} className="hover:underline">
                        {p.case.caseNumber}
                      </Link>
                    </td>
                    <td className="p-4 font-semibold text-slate-900 dark:text-white">{p.customer.fullName}</td>
                    <td className="p-4 text-slate-700 dark:text-slate-355">{p.agent.user.name}</td>
                    <td className="p-4 font-mono font-bold text-slate-900 dark:text-white">{formatLKR(p.promisedAmount)}</td>
                    <td className="p-4 text-slate-500 dark:text-slate-400">{formatDate(p.promisedDate)}</td>
                    <td className="p-4">
                      {p.followUpStatus === 'KEPT' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                          <CheckCircle className="h-3 w-3" />
                          Kept
                        </span>
                      ) : p.followUpStatus === 'BROKEN' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-105 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20">
                          <XCircle className="h-3 w-3" />
                          Broken
                        </span>
                      ) : p.followUpStatus === 'PARTIAL' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20">
                          <TrendingUp className="h-3 w-3" />
                          Partial
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                          <Clock className="h-3 w-3" />
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-xs text-slate-500 dark:text-slate-400 max-w-xs truncate italic">
                      {p.customerRemarks || '-'}
                    </td>
                    <td className="p-4 text-right">
                      {userRole !== Role.COLLECTION_AGENT || (session?.user as any).agentId === p.agentId ? (
                        <button
                          onClick={() => openUpdateModal(p)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-805 dark:hover:text-blue-300 hover:underline"
                        >
                          <Edit2 className="h-3 w-3" />
                          Adjust
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-600">Locked</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* EDIT MODAL FOR PTP */}
      {isModalOpen && selectedPromise && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-sm bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-md">Adjust Promise Commitment</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleUpdateSubmit} className="space-y-4">
              <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-xl border border-slate-200 dark:border-slate-800/60 text-xs space-y-1">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Debtor:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-300">{selectedPromise.customer.fullName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Amount Committed:</span>{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{formatLKR(selectedPromise.promisedAmount)}</strong>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Committed Date:</span>{' '}
                  <strong className="text-slate-800 dark:text-slate-300">{formatDate(selectedPromise.promisedDate)}</strong>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Promise Fulfill Status</label>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value as PromiseStatus)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
                >
                  <option value="PENDING">Pending</option>
                  <option value="KEPT">Kept</option>
                  <option value="BROKEN">Broken</option>
                  <option value="PARTIAL">Partial</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Auditor / Agent Remarks</label>
                <textarea
                  rows={3}
                  placeholder="Reason for change, custom recovery details..."
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-955 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatePromiseMutation.isPending}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20"
                >
                  {updatePromiseMutation.isPending ? 'Saving...' : 'Update Promise'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

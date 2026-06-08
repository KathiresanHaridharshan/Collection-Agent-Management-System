'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import {
  Search,
  Download,
  CheckCircle,
  Clock,
  XCircle,
  Eye,
  AlertCircle,
  X,
  CreditCard,
  User,
  ArrowRight,
  ShieldAlert
} from 'lucide-react';
import { formatLKR, formatDate, formatDateTime } from '@/lib/utils';
import { Role } from '@/lib/types';

export default function PaymentsPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const userRole = (session?.user as any)?.role as Role;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedPayment, setSelectedPayment] = useState<any | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [remarks, setRemarks] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch Payments
  const { data: response, isLoading } = useQuery({
    queryKey: ['payments', search, statusFilter],
    queryFn: async () => {
      const query = new URLSearchParams({
        search,
        status: statusFilter,
      });
      const res = await fetch(`/api/payments?${query.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch payments ledger');
      return res.json();
    },
  });

  const payments = response?.data || [];

  // Verification Mutation
  const verifyMutation = useMutation({
    mutationFn: async ({ id, action, remarks }: { id: string; action: 'verify' | 'reject'; remarks: string }) => {
      const res = await fetch(`/api/payments/${id}/verify`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, remarks }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to complete verification action');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      setIsDrawerOpen(false);
      setSelectedPayment(null);
      setRemarks('');
      setErrorMsg('');
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  const handleVerify = (action: 'verify' | 'reject') => {
    if (!selectedPayment) return;
    verifyMutation.mutate({
      id: selectedPayment.id,
      action,
      remarks,
    });
  };

  const openVerification = (payment: any) => {
    setSelectedPayment(payment);
    setRemarks('');
    setErrorMsg('');
    setIsDrawerOpen(true);
  };

  const exportCSV = () => {
    if (payments.length === 0) return;
    const headers = ['Receipt #', 'Case Number', 'Customer Name', 'Agent Name', 'Amount', 'Date Collected', 'Method', 'Status'];
    const rows = payments.map((p: any) => [
      p.receiptNumber,
      p.case.caseNumber,
      p.customer.fullName,
      p.agent?.user.name || 'Direct System Post',
      p.amount,
      p.paymentDate.split('T')[0],
      p.method,
      p.isVerified ? 'Verified' : 'Pending',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e: any) => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CAMS_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Check if role is authorized to verify payments
  const canVerify =
    userRole === Role.SUPERVISOR ||
    userRole === Role.FINANCE_OFFICER ||
    userRole === Role.COLLECTION_MANAGER ||
    userRole === Role.ADMINISTRATOR;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Payments Ledger</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Reconcile deposits, audit receipts, and verify field agent cash collection records.</p>
        </div>
      </div>

      {/* Filters & Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg">
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          {/* Search */}
          <div className="relative flex-1 sm:w-80">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Search receipt #, customer, agent..."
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
            <option value="">All Verification Statuses</option>
            <option value="verified">Verified / Approved</option>
            <option value="unverified">Pending Verification</option>
          </select>
        </div>

        <button
          onClick={exportCSV}
          disabled={payments.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 disabled:opacity-50 disabled:pointer-events-none transition-all w-full md:w-auto justify-center"
        >
          <Download className="h-4 w-4" />
          Export to CSV
        </button>
      </div>

      {/* Ledger Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                <th className="p-4 font-semibold">Receipt Number</th>
                <th className="p-4 font-semibold">Case Code</th>
                <th className="p-4 font-semibold">Customer</th>
                <th className="p-4 font-semibold">Collected By</th>
                <th className="p-4 font-semibold">Amount</th>
                <th className="p-4 font-semibold">Method</th>
                <th className="p-4 font-semibold">Collected Date</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {isLoading ? (
                [...Array(5)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={9} className="p-4 h-12 bg-slate-100/50 dark:bg-slate-900/20" />
                  </tr>
                ))
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="h-8 w-8 text-slate-400 dark:text-slate-600" />
                      <p>No payments logs found in the system.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                payments.map((p: any, index: number) => (
                  <tr
                    key={p.id}
                    className={`hover:bg-slate-550/10 dark:hover:bg-slate-800/40 transition-colors ${
                      index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                    }`}
                  >
                    <td className="p-4 font-mono font-bold text-slate-900 dark:text-white">{p.receiptNumber}</td>
                    <td className="p-4 font-mono text-xs text-slate-500 dark:text-slate-400">{p.case.caseNumber}</td>
                    <td className="p-4 font-semibold text-slate-850 dark:text-slate-200">{p.customer.fullName}</td>
                    <td className="p-4 text-slate-700 dark:text-slate-300">
                      {p.agent?.user.name || <span className="text-slate-400 dark:text-slate-500 italic">Direct Deposit</span>}
                    </td>
                    <td className="p-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">{formatLKR(p.amount)}</td>
                    <td className="p-4 text-xs text-slate-500 dark:text-slate-400">{p.method.replace('_', ' ')}</td>
                    <td className="p-4 text-slate-500 dark:text-slate-400">{formatDate(p.paymentDate)}</td>
                    <td className="p-4">
                      {p.isVerified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                          <CheckCircle className="h-3 w-3" />
                          Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20">
                          <Clock className="h-3 w-3" />
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="p-4 text-right">
                      {p.isVerified ? (
                        <button
                          onClick={() => openVerification(p)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Inspect
                        </button>
                      ) : canVerify ? (
                        <button
                          onClick={() => openVerification(p)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline"
                        >
                          Verify Receipt
                        </button>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-655">Pending Supervisor</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DRAWER FOR VERIFICATION INSPECTION */}
      {isDrawerOpen && selectedPayment && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          {/* Backdrop closer */}
          <div className="absolute inset-0" onClick={() => setIsDrawerOpen(false)}></div>

          {/* Drawer Panel */}
          <div className="relative w-full max-w-lg h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col p-6 animate-drawer">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-blue-500" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Reconciliation Verification</h2>
              </div>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Error notifications */}
            {errorMsg && (
              <div className="mt-4 p-3 rounded-xl bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                {errorMsg}
              </div>
            )}

            {/* Details body */}
            <div className="flex-1 overflow-y-auto py-6 space-y-6 pr-1">
              <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800/60 text-xs">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Receipt Reference</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedPayment.receiptNumber}</div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Case Reference</span>
                  <div className="font-bold text-slate-805 dark:text-slate-300 mt-0.5">{selectedPayment.case.caseNumber}</div>
                </div>
                <div className="col-span-2 pt-2 border-t border-slate-200 dark:border-slate-900">
                  <span className="text-slate-500 dark:text-slate-400">Debtor Account</span>
                  <div className="font-bold text-slate-900 dark:text-white mt-0.5">{selectedPayment.customer.fullName}</div>
                  <div className="text-[10px] text-slate-555 dark:text-slate-500 mt-0.5">Outstanding Balance: {formatLKR(selectedPayment.customer.outstandingBalance)}</div>
                </div>
                <div className="col-span-2 pt-2 border-t border-slate-200 dark:border-slate-900">
                  <span className="text-slate-500 dark:text-slate-400">Collected By Agent</span>
                  <div className="font-bold text-slate-805 dark:text-slate-300 mt-0.5">{selectedPayment.agent?.user.name || 'Direct Deposit'}</div>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-900">
                  <span className="text-slate-500 dark:text-slate-400">Collected Date</span>
                  <div className="font-bold text-slate-805 dark:text-slate-300 mt-0.5">{formatDate(selectedPayment.paymentDate)}</div>
                </div>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-900">
                  <span className="text-slate-500 dark:text-slate-400">Payment Channel</span>
                  <div className="font-bold text-slate-805 dark:text-slate-300 mt-0.5">{selectedPayment.method.replace('_', ' ')}</div>
                </div>
              </div>

              {/* Total collected amount banner */}
              <div className="bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40 p-4 rounded-xl flex items-center justify-between">
                <div className="text-xs text-slate-500 dark:text-slate-400">Total Collected Amount:</div>
                <div className="text-xl font-mono font-bold text-emerald-600 dark:text-emerald-400">{formatLKR(selectedPayment.amount)}</div>
              </div>

              {/* Receipt Image upload mockup */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Deposited Receipt Slip / Proof of Payment</label>
                {selectedPayment.receiptImageUrl ? (
                  <div className="relative rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-2 min-h-60 max-h-80 shadow-sm">
                    {/* Render receipt image placeholder or actual */}
                    <img
                      src={selectedPayment.receiptImageUrl}
                      alt="Payment Receipt Slip Proof"
                      className="max-h-72 object-contain"
                    />
                  </div>
                ) : (
                  <div className="border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500 text-xs bg-slate-50 dark:bg-slate-950/40 flex flex-col items-center justify-center gap-2">
                    <ShieldAlert className="h-8 w-8 text-slate-400 dark:text-slate-700" />
                    <span>No receipt image uploaded. Re-confirm manually with bank statements.</span>
                  </div>
                )}
              </div>

              {/* Verified By section if verified */}
              {selectedPayment.isVerified && (
                <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800/60 text-xs flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Approved By:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedPayment.verifiedBy?.name} on {formatDate(selectedPayment.verifiedAt)}</span>
                </div>
              )}

              {/* Audit / Action comments if unverified */}
              {!selectedPayment.isVerified && canVerify && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Verification & Auditor Remarks</label>
                  <textarea
                    rows={3}
                    placeholder="Enter reconciliation check notes (e.g. Verified with bank ref #, or rejection details)..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
                  />
                </div>
              )}
            </div>

            {/* Actions for review */}
            {!selectedPayment.isVerified && canVerify && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleVerify('reject')}
                  disabled={verifyMutation.isPending}
                  className="flex-1 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/20 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors flex items-center justify-center gap-2"
                >
                  <XCircle className="h-4 w-4" />
                  Reject Receipt
                </button>
                <button
                  type="button"
                  onClick={() => handleVerify('verify')}
                  disabled={verifyMutation.isPending}
                  className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
                >
                  <CheckCircle className="h-4 w-4" />
                  Approve & Reconcile
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ChevronLeft,
  User,
  Briefcase,
  CreditCard,
  History,
  FileText,
  MessageSquare,
  Calendar,
  AlertTriangle,
  Upload,
  Phone,
  MapPin,
  Mail,
  MessageSquareCode,
  FileSpreadsheet,
  Plus
} from 'lucide-react';
import { formatLKR, formatDate, formatDateTime } from '@/lib/utils';
import { RiskCategory } from '@/lib/types';

export default function CustomerProfilePage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'overview' | 'cases' | 'payments' | 'activities' | 'documents' | 'notes' | 'promises'>('overview');

  // New Note state
  const [newNote, setNewNote] = useState('');
  const [noteLoading, setNoteLoading] = useState(false);

  // Upload file state
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const { data: response, isLoading } = useQuery({
    queryKey: ['customer', params.id],
    queryFn: async () => {
      const res = await fetch(`/api/customers/${params.id}`);
      if (!res.ok) throw new Error('Failed to fetch customer profile');
      return res.json();
    },
  });

  const customer = response?.data;

  // Add Note Mutation
  const addNoteMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await fetch(`/api/customers/${params.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) throw new Error('Failed to add note');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customer', params.id] });
      setNewNote('');
    },
  });

  const handleNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;
    setNoteLoading(true);
    try {
      await addNoteMutation.mutateAsync(newNote);
    } catch (err) {
      console.error(err);
    } finally {
      setNoteLoading(false);
    }
  };

  // Upload Document Mutation
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadLoading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`/api/customers/${params.id}/documents`, {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload document');
      }

      queryClient.invalidateQueries({ queryKey: ['customer', params.id] });
    } catch (err: any) {
      setUploadError(err.message);
    } finally {
      setUploadLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-32 animate-pulse bg-slate-800 rounded" />
        <div className="h-24 animate-pulse bg-slate-800 rounded-2xl" />
        <div className="grid grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-10 animate-pulse bg-slate-800 rounded-xl" />
          ))}
        </div>
        <div className="h-96 animate-pulse bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="p-8 text-center text-slate-400">
        Customer not found or access denied.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Back Link */}
      <div>
        <Link
          href="/customers"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Customers
        </Link>
      </div>

      {/* Customer Header card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-500">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-lg border border-blue-500/20">
              {customer.fullName[0]}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">{customer.fullName}</h1>
                <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                  customer.riskCategory === 'CRITICAL'
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20'
                    : customer.riskCategory === 'HIGH'
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                }`}>
                  {customer.riskCategory} RISK
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">ID: {customer.customerId} • NIC: {customer.nicPassport}</p>
            </div>
          </div>
          {/* Balance Display */}
          <div className="text-left md:text-right border-t md:border-t-0 border-slate-100 dark:border-slate-800 pt-4 md:pt-0">
            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-450">Outstanding Balance</span>
            <p className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">{formatLKR(customer.outstandingBalance)}</p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex overflow-x-auto gap-2 border-b border-slate-200 dark:border-slate-800 pb-px">
        {[
          { id: 'overview', label: 'Overview', icon: User },
          { id: 'cases', label: 'Cases', icon: Briefcase },
          { id: 'payments', label: 'Payments', icon: CreditCard },
          { id: 'activities', label: 'Activities', icon: History },
          { id: 'documents', label: 'Documents', icon: FileText },
          { id: 'notes', label: 'Internal Notes', icon: MessageSquare },
          { id: 'promises', label: 'Promises', icon: Calendar },
        ].map((tab) => {
          const Icon = tab.icon;
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all select-none border-b-2 whitespace-nowrap ${
                isSelected
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-slate-900/30'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-850 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-900/10'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content Panels */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-sm dark:shadow-xl min-h-[350px] text-slate-800 dark:text-slate-100">
        {/* OVERVIEW PANEL */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-450">Contact Details</h3>
              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <Mail className="h-4 w-4 text-slate-500" />
                  <span>{customer.email || 'No email registered'}</span>
                </div>
                {customer.contactNumbers.map((p: any, idx: number) => (
                  <div key={idx} className="flex items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
                    <Phone className="h-4 w-4 text-slate-500" />
                    <span>{p.number} ({p.type})</span>
                  </div>
                ))}
                <div className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300">
                  <MapPin className="h-4 w-4 text-slate-500 mt-1 flex-shrink-0" />
                  <p className="leading-relaxed">{customer.address}</p>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-450">Ledger Summary</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80">
                  <span className="text-[10px] text-slate-500 dark:text-slate-450 uppercase font-bold">Account Number</span>
                  <p className="font-mono text-sm text-slate-900 dark:text-white font-semibold mt-1">{customer.accountNumber}</p>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80">
                  <span className="text-[10px] text-slate-500 dark:text-slate-450 uppercase font-bold">Next Due Date</span>
                  <p className="text-sm text-slate-900 dark:text-white font-semibold mt-1">{formatDate(customer.dueDate)}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CASES PANEL */}
        {activeTab === 'cases' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/40">
                  <th className="pb-3 font-semibold">Case Number</th>
                  <th className="pb-3 font-semibold">Status</th>
                  <th className="pb-3 font-semibold">Priority</th>
                  <th className="pb-3 font-semibold">Assigned Agent</th>
                  <th className="pb-3 font-semibold">Created Date</th>
                  <th className="pb-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {customer.cases.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">No cases linked to this customer account.</td>
                  </tr>
                ) : (
                  customer.cases.map((c: any) => (
                    <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white">{c.caseNumber}</td>
                      <td className="py-3">
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          c.priority === 'URGENT'
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-100 dark:border-rose-950/30'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}>
                          {c.priority}
                        </span>
                      </td>
                      <td className="py-3">{c.assignedAgent?.user.name || 'Unassigned'}</td>
                      <td className="py-3">{formatDate(c.createdAt)}</td>
                      <td className="py-3 text-right">
                        <Link href={`/cases/${c.id}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                          View Case
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* PAYMENTS PANEL */}
        {activeTab === 'payments' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/40">
                  <th className="pb-3 font-semibold">Receipt #</th>
                  <th className="pb-3 font-semibold">Amount</th>
                  <th className="pb-3 font-semibold">Method</th>
                  <th className="pb-3 font-semibold">Payment Date</th>
                  <th className="pb-3 font-semibold">Collected By</th>
                  <th className="pb-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {customer.payments.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">No payment logs recorded.</td>
                  </tr>
                ) : (
                  customer.payments.map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white">
                        <Link href={`/payments/${p.id}`} className="text-blue-600 dark:text-blue-400 hover:underline">
                          {p.receiptNumber}
                        </Link>
                      </td>
                      <td className="py-3 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{formatLKR(p.amount)}</td>
                      <td className="py-3">{p.method.replace('_', ' ')}</td>
                      <td className="py-3">{formatDate(p.paymentDate)}</td>
                      <td className="py-3">{p.agent?.user.name || 'Direct'}</td>
                      <td className="py-3 text-right">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          p.isVerified
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-500/20'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-100 dark:border-amber-500/20'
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
        )}

        {/* ACTIVITIES PANEL */}
        {activeTab === 'activities' && (
          <div className="space-y-6 max-h-[400px] overflow-y-auto pr-2">
            {customer.activities && customer.activities.length === 0 ? (
              <div className="text-slate-500 text-xs py-8 text-center">No activities logged against this customer yet.</div>
            ) : (
              customer.activities?.map((a: any) => {
                const isCall = a.type === 'PHONE_CALL';
                const isVisit = a.type === 'FIELD_VISIT';
                const isEmail = a.type === 'EMAIL';
                const isSMS = a.type === 'SMS';

                return (
                  <div key={a.id} className="flex gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800/80 text-xs">
                    {/* Icon Column */}
                    <div className="flex-shrink-0">
                      <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center border border-slate-200/50 dark:border-transparent">
                        {isCall && <Phone className="h-4 w-4 text-blue-500 dark:text-blue-400" />}
                        {isVisit && <MapPin className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
                        {isEmail && <Mail className="h-4 w-4 text-purple-500 dark:text-purple-400" />}
                        {isSMS && <MessageSquareCode className="h-4 w-4 text-amber-500 dark:text-amber-400" />}
                      </div>
                    </div>
                    {/* Content Column */}
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] tracking-wider">
                          {a.type.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-450">{formatDateTime(a.activityDate)}</span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300">{a.notes || 'No activity notes.'}</p>
                      
                      <div className="flex gap-6 text-[10px] text-slate-500 dark:text-slate-450">
                        <span>Agent: {a.agent.user.name}</span>
                        <span>Outcome: <strong className="text-slate-800 dark:text-slate-300">{a.outcome}</strong></span>
                        {isCall && a.callDuration && (
                          <span>Duration: {Math.floor(a.callDuration / 60)}m {a.callDuration % 60}s</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* DOCUMENTS PANEL */}
        {activeTab === 'documents' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-450">Document Vault</h3>
              <div className="relative">
                <input
                  type="file"
                  id="document-upload"
                  className="hidden"
                  onChange={handleFileUpload}
                  accept=".jpg,.jpeg,.png,.pdf"
                  disabled={uploadLoading}
                />
                <label
                  htmlFor="document-upload"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="h-4 w-4" />
                  {uploadLoading ? 'Uploading...' : 'Upload File'}
                </label>
              </div>
            </div>

            {uploadError && (
              <div className="text-xs text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/20 p-2.5 rounded-xl border border-rose-200 dark:border-rose-500/20">
                {uploadError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {customer.documents.length === 0 ? (
                <div className="col-span-2 text-slate-500 text-xs py-8 text-center">No documents uploaded.</div>
              ) : (
                customer.documents.map((doc: any) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-4 rounded-xl bg-slate-50 dark:bg-slate-950/30 border border-slate-200 dark:border-slate-800/80 hover:bg-slate-100/50 dark:hover:bg-slate-950/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center flex-shrink-0">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-xs">{doc.fileName}</p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-450 mt-0.5">Uploaded {formatDate(doc.createdAt)}</p>
                      </div>
                    </div>
                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline flex-shrink-0"
                    >
                      Download
                    </a>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* NOTES PANEL */}
        {activeTab === 'notes' && (
          <div className="space-y-6">
            {/* Note Input */}
            <form onSubmit={handleNoteSubmit} className="space-y-3">
              <textarea
                required
                rows={3}
                placeholder="Log internal screening comments, update statuses or general notes..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-3 text-xs text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none transition-colors"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={noteLoading || !newNote.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50 transition-all"
                >
                  <Plus className="h-4 w-4" />
                  Post Internal Note
                </button>
              </div>
            </form>

            {/* Note list */}
            <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
              {customer.notes.length === 0 ? (
                <div className="text-slate-500 text-xs py-8 text-center">No internal notes logged.</div>
              ) : (
                customer.notes.map((note: any) => (
                  <div key={note.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80 text-xs">
                    <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-450 mb-2">
                      <span className="font-bold text-slate-700 dark:text-slate-400">{note.author.name}</span>
                      <span>{formatDateTime(note.createdAt)}</span>
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{note.content}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* PROMISES PANEL */}
        {activeTab === 'promises' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/40">
                  <th className="pb-3 font-semibold">Promised Amount</th>
                  <th className="pb-3 font-semibold">Promise Date</th>
                  <th className="pb-3 font-semibold">Agent</th>
                  <th className="pb-3 font-semibold">Remarks</th>
                  <th className="pb-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
                {customer.promises.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">No Promise to Pay entries in records.</td>
                  </tr>
                ) : (
                  customer.promises.map((p: any) => (
                    <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                      <td className="py-3 font-semibold text-slate-900 dark:text-white font-mono">{formatLKR(p.promisedAmount)}</td>
                      <td className="py-3">{formatDate(p.promisedDate)}</td>
                      <td className="py-3">{p.agent.user.name}</td>
                      <td className="py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">{p.customerRemarks || '-'}</td>
                      <td className="py-3 text-right">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                          p.followUpStatus === 'KEPT'
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                            : p.followUpStatus === 'BROKEN'
                            ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20'
                            : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20'
                        }`}>
                          {p.followUpStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

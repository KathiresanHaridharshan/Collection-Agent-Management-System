'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ChevronLeft,
  Briefcase,
  User,
  History,
  CreditCard,
  CalendarDays,
  ShieldAlert,
  Clock,
  MapPin,
  Phone,
  Mail,
  MessageSquareCode,
  AlertOctagon,
  CheckCircle,
  Plus,
  Loader2
} from 'lucide-react';
import { formatLKR, formatDate, formatDateTime } from '@/lib/utils';
import { CaseStatus, Priority, ActivityType, PaymentMethod, PromiseStatus } from '@/lib/types';

export default function CaseDetailsPage({ params }: { params: { id: string } }) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'summary' | 'activities' | 'payments' | 'promises' | 'audit'>('summary');
  
  // Inline activity forms state
  const [activityType, setActivityType] = useState<ActivityType>(ActivityType.PHONE_CALL);
  const [outcome, setOutcome] = useState('Contacted');
  const [notes, setNotes] = useState('');
  const [callDuration, setCallDuration] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [emailContent, setEmailContent] = useState('');
  const [smsContent, setSmsContent] = useState('');

  // Escalation & Reassign state
  const [escalateReason, setEscalateReason] = useState('');
  const [assignAgentId, setAssignAgentId] = useState('');

  // Promise state
  const [ptpAmount, setPtpAmount] = useState('');
  const [ptpDate, setPtpDate] = useState('');
  const [ptpRemarks, setPtpRemarks] = useState('');

  // Query Case
  const { data: response, isLoading } = useQuery({
    queryKey: ['case', params.id],
    queryFn: async () => {
      const res = await fetch(`/api/cases/${params.id}`);
      if (!res.ok) throw new Error('Failed to fetch case');
      return res.json();
    },
  });

  // Fetch Agents
  const { data: agentRes } = useQuery({
    queryKey: ['agents'],
    queryFn: async () => {
      const res = await fetch('/api/agents');
      if (!res.ok) throw new Error('Failed to fetch agents');
      return res.json();
    },
  });

  const caseObj = response?.data;
  const agents = agentRes?.data?.agents || [];

  // Update Case Mutation (Status, Priority, Reassign, etc.)
  const updateCaseMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch(`/api/cases/${params.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to update case');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', params.id] });
    },
  });

  // Log Activity Mutation
  const logActivityMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/activities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to log activity');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', params.id] });
      // Clear activity inputs
      setNotes('');
      setCallDuration('');
      setLatitude('');
      setLongitude('');
      setImageUrls([]);
      setEmailContent('');
      setSmsContent('');
    },
  });

  // Log Promise to Pay Mutation
  const logPtpMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/promises', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Failed to log promise');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['case', params.id] });
      setPtpAmount('');
      setPtpDate('');
      setPtpRemarks('');
    },
  });

  const captureGPS = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLatitude(pos.coords.latitude.toFixed(6));
          setLongitude(pos.coords.longitude.toFixed(6));
        },
        (err) => {
          console.error(err);
          // Fallback Colombo coords
          setLatitude('6.9271');
          setLongitude('79.8612');
        }
      );
    }
  };

  const handleLogActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: any = {
      caseId: params.id,
      type: activityType,
      outcome,
      notes,
    };

    if (activityType === ActivityType.PHONE_CALL) {
      payload.callDuration = Number(callDuration) * 60; // to seconds
    } else if (activityType === ActivityType.FIELD_VISIT) {
      payload.gpsLocation = latitude ? { lat: Number(latitude), lng: Number(longitude) } : null;
      payload.images = imageUrls;
    } else if (activityType === ActivityType.EMAIL) {
      payload.emailContent = emailContent;
    }

    try {
      await logActivityMutation.mutateAsync(payload);
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogPromise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseObj) return;
    try {
      await logPtpMutation.mutateAsync({
        caseId: params.id,
        customerId: caseObj.customerId,
        promisedAmount: parseFloat(ptpAmount),
        promisedDate: ptpDate,
        customerRemarks: ptpRemarks,
      });
    } catch (err) {
      console.error(err);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-32 bg-slate-200 dark:bg-slate-800 animate-pulse rounded" />
        <div className="grid grid-cols-3 gap-6">
          <div className="h-96 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-2xl col-span-2" />
          <div className="h-96 bg-slate-200 dark:bg-slate-800 animate-pulse rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!caseObj) {
    return <div className="p-8 text-center text-slate-500 dark:text-slate-400">Case not found.</div>;
  }

  return (
    <div className="space-y-6">
      {/* Back link */}
      <div>
        <Link
          href="/cases"
          className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to Cases
        </Link>
      </div>

      {/* Case Header Card */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-xl before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-blue-500">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-blue-600/10 text-blue-500 dark:text-blue-400 flex items-center justify-center font-bold text-lg border border-blue-500/20">
              <Briefcase className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">{caseObj.caseNumber}</h1>
                <span className={`inline-block px-2 py-0.5 rounded-full text-[9px] font-bold ${
                  caseObj.priority === 'URGENT' ? 'bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}>
                  {caseObj.priority} PRIORITY
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Customer: {caseObj.customer.fullName} ({caseObj.customer.customerId})</p>
            </div>
          </div>

          {/* Quick status displays */}
          <div className="flex items-center gap-4 border-t md:border-t-0 border-slate-200 dark:border-slate-800 pt-4 md:pt-0">
            <div className="text-left md:text-right">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Status</span>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{caseObj.status.replace(/_/g, ' ')}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: TABS & DATA */}
        <div className="lg:col-span-2 space-y-6">
          {/* Tab Navigation */}
          <div className="flex overflow-x-auto gap-2 border-b border-slate-200 dark:border-slate-800 pb-px">
            {[
              { id: 'summary', label: 'Summary', icon: User },
              { id: 'activities', label: 'Activities', icon: History },
              { id: 'payments', label: 'Payments', icon: CreditCard },
              { id: 'promises', label: 'Promise to Pay', icon: CalendarDays },
              { id: 'audit', label: 'Audit Logs', icon: Clock },
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-t-xl transition-all select-none border-b-2 whitespace-nowrap ${
                    isSelected
                      ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-slate-100 dark:bg-slate-900/30'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-950 hover:bg-slate-100 dark:hover:text-white dark:hover:bg-slate-900/10'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content Panel */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-xl min-h-[400px]">
            {/* SUMMARY PANEL */}
            {activeTab === 'summary' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Customer Snapshot</h3>
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Name: <strong className="text-slate-900 dark:text-white">{caseObj.customer.fullName}</strong>
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      NIC/Passport: <strong className="text-slate-900 dark:text-white">{caseObj.customer.nicPassport}</strong>
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Address: <strong className="text-slate-900 dark:text-white">{caseObj.customer.address}</strong>
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Outstanding balance:{' '}
                      <strong className="text-rose-600 dark:text-rose-400 font-mono">{formatLKR(caseObj.customer.outstandingBalance)}</strong>
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">Assignment Timeline</h3>
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Assigned Agent:{' '}
                      <strong className="text-slate-900 dark:text-white">{caseObj.assignedAgent?.user.name || 'Unassigned'}</strong>
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Case Created: <strong className="text-slate-900 dark:text-white">{formatDateTime(caseObj.createdAt)}</strong>
                    </p>
                    {caseObj.closedAt && (
                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        Case Closed: <strong className="text-slate-900 dark:text-white">{formatDateTime(caseObj.closedAt)}</strong>
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ACTIVITIES PANEL */}
            {activeTab === 'activities' && (
              <div className="space-y-6">
                {/* Inline Activity Logger */}
                <form onSubmit={handleLogActivity} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-550/10 dark:bg-slate-950/20 space-y-4">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">Log New Follow-Up Action</span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {/* Activity Type */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Action Type</label>
                      <select
                        value={activityType}
                        onChange={(e) => {
                          setActivityType(e.target.value as ActivityType);
                          setOutcome(e.target.value === 'PHONE_CALL' ? 'Contacted' : e.target.value === 'FIELD_VISIT' ? 'Met Customer' : 'Sent');
                        }}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                      >
                        <option value="PHONE_CALL">Phone Call</option>
                        <option value="FIELD_VISIT">Field Visit</option>
                        <option value="EMAIL">Email</option>
                        <option value="SMS">SMS</option>
                      </select>
                    </div>

                    {/* Outcome dropdown */}
                    <div className="space-y-1">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Outcome</label>
                      {activityType === ActivityType.PHONE_CALL ? (
                        <select
                          value={outcome}
                          onChange={(e) => setOutcome(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                        >
                          <option value="Contacted">Contacted</option>
                          <option value="No Answer">No Answer</option>
                          <option value="Busy">Busy</option>
                          <option value="Payment Promised">Payment Promised</option>
                          <option value="Refused">Refused</option>
                        </select>
                      ) : activityType === ActivityType.FIELD_VISIT ? (
                        <select
                          value={outcome}
                          onChange={(e) => setOutcome(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                        >
                          <option value="Met Customer">Met Customer</option>
                          <option value="Door Locked">Door Locked</option>
                          <option value="Address Incorrect">Address Incorrect</option>
                          <option value="Payment Collected">Payment Collected</option>
                        </select>
                      ) : (
                        <select
                          value={outcome}
                          onChange={(e) => setOutcome(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
                        >
                          <option value="Sent">Sent</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Failed">Failed</option>
                        </select>
                      )}
                    </div>

                    {/* Additional fields (Phone call duration) */}
                    {activityType === ActivityType.PHONE_CALL && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Duration (mins)</label>
                        <input
                          type="number"
                          placeholder="e.g. 5"
                          value={callDuration}
                          onChange={(e) => setCallDuration(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Additional fields (Field visit GPS capture) */}
                    {activityType === ActivityType.FIELD_VISIT && (
                      <div className="sm:col-span-3 grid grid-cols-2 sm:grid-cols-3 gap-4 items-end">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Latitude</label>
                          <input
                            type="text"
                            placeholder="6.9271"
                            value={latitude}
                            readOnly
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 px-3 py-2 text-xs text-slate-500 dark:text-slate-400 focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Longitude</label>
                          <input
                            type="text"
                            placeholder="79.8612"
                            value={longitude}
                            readOnly
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 px-3 py-2 text-xs text-slate-500 dark:text-slate-400 focus:outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={captureGPS}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-2.5 text-xs font-semibold text-slate-700 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white transition-colors flex items-center justify-center gap-1.5"
                        >
                          <MapPin className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                          Capture GPS
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Notes Area */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Agent Notes</label>
                    <textarea
                      required
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add conversation notes, customer remarks, or collection outcomes..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={logActivityMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition-all shadow-sm"
                    >
                      {logActivityMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                      Log Action
                    </button>
                  </div>
                </form>

                {/* Activity timeline feed */}
                <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2">
                  {caseObj.activities.map((a: any) => {
                    const isCall = a.type === 'PHONE_CALL';
                    const isVisit = a.type === 'FIELD_VISIT';
                    const isEmail = a.type === 'EMAIL';

                    return (
                      <div key={a.id} className="flex gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800/80 text-xs">
                        <div className="flex-shrink-0">
                          <div className="h-8 w-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center border border-slate-200 dark:border-slate-700">
                            {isCall && <Phone className="h-4 w-4 text-blue-500 dark:text-blue-400" />}
                            {isVisit && <MapPin className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />}
                            {isEmail && <Mail className="h-4 w-4 text-purple-500 dark:text-purple-400" />}
                            {!isCall && !isVisit && !isEmail && <MessageSquareCode className="h-4 w-4 text-amber-500 dark:text-amber-400" />}
                          </div>
                        </div>
                        <div className="flex-1 space-y-1">
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-slate-900 dark:text-white uppercase text-[10px] tracking-wider">{a.type.replace('_', ' ')}</span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400">{formatDateTime(a.activityDate)}</span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-300 mt-1">{a.notes}</p>
                          <div className="flex gap-4 text-[10px] text-slate-500 dark:text-slate-400 mt-2">
                            <span>Agent: {a.agent.user.name}</span>
                            <span>Outcome: <strong className="text-slate-750 dark:text-slate-300">{a.outcome}</strong></span>
                            {isCall && a.callDuration && <span>Duration: {Math.floor(a.callDuration / 60)} mins</span>}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {caseObj.activities.length === 0 && (
                    <div className="text-center text-slate-500 py-8 text-xs">No activities recorded.</div>
                  )}
                </div>
              </div>
            )}

            {/* PAYMENTS PANEL */}
            {activeTab === 'payments' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                      <th className="pb-3 font-semibold">Receipt Number</th>
                      <th className="pb-3 font-semibold">Amount</th>
                      <th className="pb-3 font-semibold">Method</th>
                      <th className="pb-3 font-semibold">Payment Date</th>
                      <th className="pb-3 font-semibold">Collected By</th>
                      <th className="pb-3 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-750 dark:text-slate-200">
                    {caseObj.payments.map((p: any) => (
                      <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors">
                        <td className="py-3 font-semibold text-slate-900 dark:text-white">{p.receiptNumber}</td>
                        <td className="py-3 font-mono text-emerald-600 dark:text-emerald-400 font-semibold">{formatLKR(p.amount)}</td>
                        <td className="py-3">{p.method.replace('_', ' ')}</td>
                        <td className="py-3">{formatDate(p.paymentDate)}</td>
                        <td className="py-3">{p.agent?.user.name || 'Direct'}</td>
                        <td className="py-3 text-right">
                          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                            p.isVerified ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20' : 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20'
                          }`}>
                            {p.isVerified ? 'Verified' : 'Pending'}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {caseObj.payments.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">No payment logs recorded.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* PROMISE TO PAY PANEL */}
            {activeTab === 'promises' && (
              <div className="space-y-6">
                {/* Record PTP Form */}
                <form onSubmit={handleLogPromise} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-950/20 space-y-4">
                  <span className="text-xs font-bold text-slate-750 dark:text-slate-300 block">Record New Promise to Pay (PTP)</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Promised Amount (LKR)</label>
                      <input
                        type="number"
                        required
                        placeholder="e.g. 75000"
                        value={ptpAmount}
                        onChange={(e) => setPtpAmount(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Promised Date</label>
                      <input
                        type="date"
                        required
                        value={ptpDate}
                        onChange={(e) => setPtpDate(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase">Customer Remarks</label>
                    <textarea
                      rows={2}
                      value={ptpRemarks}
                      onChange={(e) => setPtpRemarks(e.target.value)}
                      placeholder="e.g. Will pay bank transfer after salary is credited on the 25th."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-200 focus:outline-none"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={logPtpMutation.isPending}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-500 transition-all shadow-sm"
                    >
                      Record Promise
                    </button>
                  </div>
                </form>

                {/* List Promises */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="pb-3 font-semibold">Promised Amount</th>
                        <th className="pb-3 font-semibold">Promised Date</th>
                        <th className="pb-3 font-semibold">Agent</th>
                        <th className="pb-3 font-semibold text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-750 dark:text-slate-200">
                      {caseObj.promises.map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-550/10 dark:hover:bg-slate-900/40 transition-colors">
                          <td className="py-3 font-semibold text-slate-900 dark:text-white font-mono">{formatLKR(p.promisedAmount)}</td>
                          <td className="py-3">{formatDate(p.promisedDate)}</td>
                          <td className="py-3">{p.agent.user.name}</td>
                          <td className="py-3 text-right">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
                              p.followUpStatus === 'KEPT' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                            }`}>
                              {p.followUpStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {caseObj.promises.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-slate-500">No promises recorded.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* AUDIT LOG PANEL */}
            {activeTab === 'audit' && (
              <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2">
                {caseObj.auditLogs && caseObj.auditLogs.length === 0 ? (
                  <div className="text-slate-500 py-8 text-center text-xs">No modification logs found for this case.</div>
                ) : (
                  caseObj.auditLogs?.map((log: any) => (
                    <div key={log.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/40 border border-slate-200 dark:border-slate-800/80 text-xs">
                      <div className="flex justify-between items-center text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        <span>Action: <strong className="text-slate-850 dark:text-slate-300">{log.action}</strong></span>
                        <span>{formatDateTime(log.timestamp)}</span>
                      </div>
                      <p className="text-slate-600 dark:text-slate-400">By: {log.user?.name || 'System'}</p>
                      {log.newValue && (
                        <div className="mt-2 text-[10px] bg-slate-100 dark:bg-slate-950/80 p-2 rounded-lg font-mono text-slate-600 dark:text-slate-500 overflow-x-auto">
                          New Value: {JSON.stringify(log.newValue)}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: ACTION PANEL */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 shadow-xl space-y-6">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-3">Case Actions</h3>

            {/* Reassign Agent */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Reassign Agent</label>
              <select
                value={assignAgentId}
                onChange={async (e) => {
                  setAssignAgentId(e.target.value);
                  await updateCaseMutation.mutateAsync({ assignedAgentId: e.target.value || null, status: e.target.value ? CaseStatus.ASSIGNED : CaseStatus.NEW });
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-700 dark:text-slate-300 focus:outline-none"
              >
                <option value="">-- Unassigned --</option>
                {agents.map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.user.name} ({a.agentCode})
                  </option>
                ))}
              </select>
            </div>

            {/* Case status buttons */}
            <div className="space-y-3">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">Workflow Trigger</span>
              
              {/* Escalate Dialog Button */}
              {caseObj.status !== 'ESCALATED' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="Reason for escalation..."
                    value={escalateReason}
                    onChange={(e) => setEscalateReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none"
                  />
                  <button
                    onClick={async () => {
                      if (!escalateReason.trim()) return;
                      await updateCaseMutation.mutateAsync({ status: CaseStatus.ESCALATED, escalationReason: escalateReason });
                      setEscalateReason('');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-800/40 bg-rose-100 dark:bg-rose-950/20 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-200 dark:hover:bg-rose-950/50 transition-all"
                  >
                    <AlertOctagon className="h-4 w-4" />
                    Escalate Case
                  </button>
                </div>
              )}

              {/* Close Case */}
              {caseObj.status !== 'CLOSED' && caseObj.status !== 'FULLY_PAID' && (
                <button
                  onClick={async () => {
                    await updateCaseMutation.mutateAsync({ status: CaseStatus.CLOSED });
                  }}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                >
                  <CheckCircle className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                  Close Case
                </button>
              )}

              {/* Write Off Case */}
              {caseObj.status !== 'WRITTEN_OFF' && (
                <button
                  onClick={async () => {
                    await updateCaseMutation.mutateAsync({ status: CaseStatus.WRITTEN_OFF });
                  }}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 py-2.5 text-xs font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                >
                  <ShieldAlert className="h-4 w-4" />
                  Write Off Case
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';
import {
  Bell,
  Mail,
  MessageSquare,
  Smartphone,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  Sparkles,
  Send,
  User
} from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Role, NotificationType, DeliveryChannel } from '@/lib/types';

export default function NotificationsPage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const userRole = (session?.user as any)?.role as Role;

  // Simulation Form States
  const [targetUserId, setTargetUserId] = useState('');
  const [notifType, setNotifType] = useState<NotificationType>(NotificationType.NEW_ASSIGNMENT);
  const [notifTitle, setNotifTitle] = useState('New Recovery Case Assigned');
  const [notifMessage, setNotifMessage] = useState('A critical debt recovery case has been assigned to your profile.');
  const [deliveryChannel, setDeliveryChannel] = useState<DeliveryChannel>(DeliveryChannel.SMS);

  const [simError, setSimError] = useState('');
  const [simSuccess, setSimSuccess] = useState(false);

  // Fetch Users for dropdown list
  const { data: usersRes } = useQuery({
    queryKey: ['usersDropdown'],
    queryFn: async () => {
      const res = await fetch('/api/users'); // we'll build this route next
      if (!res.ok) throw new Error('Failed to fetch users');
      return res.json();
    },
  });
  const users = usersRes?.data || [];

  // Fetch Notifications
  const { data: notificationsRes, isLoading } = useQuery({
    queryKey: ['notificationsList'],
    queryFn: async () => {
      const res = await fetch('/api/notifications');
      if (!res.ok) throw new Error('Failed to fetch notifications list');
      return res.json();
    },
  });
  const notifications = notificationsRes?.data || [];

  // Mark all read mutation
  const markAllReadMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) throw new Error('Failed to mark read');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificationsList'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  // Trigger Notification Simulation Mutation
  const simulateNotificationMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch notification');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificationsList'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setSimSuccess(true);
      setSimError('');
      // reset simulation message
      setNotifMessage('');
      setTimeout(() => setSimSuccess(false), 2000);
    },
    onError: (err: any) => {
      setSimError(err.message);
      setSimSuccess(false);
    },
  });

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetUserId) {
      setSimError('Please select a target user to notify.');
      return;
    }
    simulateNotificationMutation.mutate({
      targetUserId,
      type: notifType,
      title: notifTitle,
      message: notifMessage,
      channel: deliveryChannel,
    });
  };

  const isPowerUser =
    userRole === Role.ADMINISTRATOR ||
    userRole === Role.COLLECTION_MANAGER ||
    userRole === Role.SUPERVISOR;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Notification Alerts</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Review internal user broadcast trails and check automated SMTP mail/SMS dispatches.</p>
        </div>
        {notifications.length > 0 && (
          <button
            onClick={() => markAllReadMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-350 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-900 transition-all self-start sm:self-auto shadow-sm"
          >
            Mark All as Read
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left List Pane: User's Alerts */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-xl space-y-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="h-4 w-4 text-blue-600 dark:text-blue-500" />
            Alerts History Inbox
          </h3>

          <div className="space-y-3 max-h-[550px] overflow-y-auto pr-1">
            {isLoading ? (
              [...Array(3)].map((_, i) => (
                <div key={i} className="h-20 bg-slate-100/50 dark:bg-slate-900/40 animate-pulse rounded-xl" />
              ))
            ) : notifications.length === 0 ? (
              <div className="text-center py-12 text-slate-500 text-xs border border-dashed border-slate-200 dark:border-slate-800/60 rounded-2xl flex flex-col items-center justify-center gap-2">
                <Bell className="h-8 w-8 text-slate-400 dark:text-slate-700" />
                <span>Your inbox is empty. No notifications logged.</span>
              </div>
            ) : (
              notifications.map((notif: any) => (
                <div
                  key={notif.id}
                  className={`p-4 rounded-xl border flex gap-3.5 text-xs transition-all ${
                    notif.isRead
                      ? 'bg-slate-50/50 dark:bg-slate-950/20 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-850'
                      : 'bg-blue-50/50 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 border-l-4 border-l-blue-500 shadow-sm dark:shadow-md dark:shadow-blue-950/10'
                  }`}
                >
                  <div className={`p-2.5 rounded-lg border flex-shrink-0 ${
                    notif.channel === 'EMAIL'
                      ? 'bg-blue-50 dark:bg-blue-600/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-500/10'
                      : notif.channel === 'SMS'
                      ? 'bg-emerald-50 dark:bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-500/10'
                      : 'bg-purple-50 dark:bg-purple-600/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-500/10'
                  }`}>
                    {notif.channel === 'EMAIL' ? (
                      <Mail className="h-4 w-4" />
                    ) : notif.channel === 'SMS' ? (
                      <MessageSquare className="h-4 w-4" />
                    ) : (
                      <Smartphone className="h-4 w-4" />
                    )}
                  </div>

                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-start">
                      <span className="font-bold text-slate-900 dark:text-white text-sm">{notif.title}</span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">{formatDateTime(notif.createdAt)}</span>
                    </div>
                    <p className="leading-relaxed text-slate-700 dark:text-slate-300">{notif.message}</p>
                    
                    <div className="flex items-center gap-4 pt-2 text-[10px] text-slate-400 dark:text-slate-500 font-semibold uppercase">
                      <span>Channel: {notif.channel}</span>
                      <span className="flex items-center gap-1">
                        <span className={`h-1.5 w-1.5 rounded-full ${notif.deliveryStatus === 'SUCCESS' ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                        Delivery Status: {notif.deliveryStatus}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Pane: Admin Dispatch Tester Simulation */}
        {isPowerUser && (
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm dark:shadow-xl space-y-6">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-800 pb-3 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Gateway Dispatch Tester
            </h3>

            {simSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle className="h-4 w-4" />
                Notification dispatched to API and logged!
              </div>
            )}

            {simError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                {simError}
              </div>
            )}

            <form onSubmit={handleSimulateSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Target User to Alert</label>
                <select
                  required
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-350 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">Select User Profile...</option>
                  {users.map((u: any) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Notification Alert Type</label>
                <select
                  value={notifType}
                  onChange={(e) => {
                    setNotifType(e.target.value as NotificationType);
                    // Autofill titles based on type
                    if (e.target.value === 'NEW_ASSIGNMENT') {
                      setNotifTitle('New Recovery Case Assigned');
                      setNotifMessage('A critical debt recovery case has been assigned to your profile.');
                    } else if (e.target.value === 'FOLLOW_UP_REMINDER') {
                      setNotifTitle('Pending Case Follow-Up Reminder');
                      setNotifMessage('Case CASE-2012 has a promise-to-pay date tomorrow. Please follow up.');
                    } else if (e.target.value === 'PAYMENT_DUE') {
                      setNotifTitle('Customer Payment Expiry Alert');
                      setNotifMessage('Debtor has passed the 30-day payment threshold. Please initiate field visits.');
                    } else if (e.target.value === 'ESCALATION_ALERT') {
                      setNotifTitle('Case Escalated by Supervisor');
                      setNotifMessage('Debtor has refused to cooperate. Case CASE-2005 has been escalated.');
                    } else if (e.target.value === 'TARGET_ACHIEVEMENT') {
                      setNotifTitle('Monthly Caseload Target Achieved!');
                      setNotifMessage('Congratulations! You have completed 100% of your recovery targets this month.');
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-350 focus:border-blue-500 focus:outline-none"
                >
                  <option value="NEW_ASSIGNMENT">New Assignment</option>
                  <option value="FOLLOW_UP_REMINDER">Follow-up Reminder</option>
                  <option value="PAYMENT_DUE">Payment Due</option>
                  <option value="ESCALATION_ALERT">Escalation Alert</option>
                  <option value="TARGET_ACHIEVEMENT">Target Achievement</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Delivery Channel Gateway</label>
                <select
                  value={deliveryChannel}
                  onChange={(e) => setDeliveryChannel(e.target.value as DeliveryChannel)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-350 focus:border-blue-500 focus:outline-none"
                >
                  <option value="SMS">Simulated Twilio SMS Gateway</option>
                  <option value="EMAIL">Simulated Nodemailer SMTP Email</option>
                  <option value="PUSH">Simulated Bell Push Notification</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Custom Title Header</label>
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Notification message content</label>
                <textarea
                  rows={4}
                  required
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 text-xs text-slate-900 dark:text-slate-200 focus:border-blue-500 focus:outline-none placeholder-slate-400 dark:placeholder-slate-500"
                />
              </div>

              <button
                type="submit"
                disabled={simulateNotificationMutation.isPending}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-3 text-sm font-bold text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
              >
                <Send className="h-4 w-4" />
                {simulateNotificationMutation.isPending ? 'Sending...' : 'Trigger Simulation Dispatch'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

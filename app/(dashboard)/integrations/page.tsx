'use client';

import React, { useState } from 'react';
import {
  Server,
  MessageSquare,
  Mail,
  Smartphone,
  CheckCircle,
  XCircle,
  RefreshCw,
  Sliders,
  AlertTriangle,
  Play,
  Database,
  Wifi,
  WifiOff
} from 'lucide-react';
import { formatLKR } from '@/lib/utils';

export default function IntegrationsSettingsPage() {
  const [cbsStatus, setCbsStatus] = useState<'connected' | 'syncing' | 'offline'>('connected');
  const [twilioStatus, setTwilioStatus] = useState<'live' | 'offline'>('live');
  const [smtpStatus, setSmtpStatus] = useState<'configured' | 'offline'>('configured');
  const [mobileSyncStatus, setMobileSyncStatus] = useState<'connected' | 'offline'>('connected');

  // Logs state
  const [syncLogs, setSyncLogs] = useState<string[]>([
    'System startup initiated.',
    'Database connection established.',
    'Core Banking System (CBS) sync complete: Imported 50 Sri Lankan customer profiles.',
    'Twilio Gateway ready on port 3000.',
    'SMTP Transporter established at smtp.ethereal.email.',
  ]);

  const [isSyncing, setIsSyncing] = useState(false);

  const addLog = (msg: string) => {
    const time = new Date().toLocaleTimeString();
    setSyncLogs((prev) => [`[${time}] ${msg}`, ...prev]);
  };

  const handleTriggerCbsSync = () => {
    setIsSyncing(true);
    setCbsStatus('syncing');
    addLog('Triggering CBS Full ledger sync...');
    
    setTimeout(() => {
      setIsSyncing(false);
      setCbsStatus('connected');
      addLog('CBS Sync Completed. 0 updates found. 50 customer profiles verified.');
    }, 2000);
  };

  const handleToggleTwilio = () => {
    const newState = twilioStatus === 'live' ? 'offline' : 'live';
    setTwilioStatus(newState);
    addLog(`Twilio SMS Gateway status toggled to ${newState.toUpperCase()}.`);
  };

  const handleToggleSmtp = () => {
    const newState = smtpStatus === 'configured' ? 'offline' : 'configured';
    setSmtpStatus(newState);
    addLog(`SMTP Email Gateway status toggled to ${newState.toUpperCase()}.`);
  };

  const handleToggleMobileSync = () => {
    const newState = mobileSyncStatus === 'connected' ? 'offline' : 'connected';
    setMobileSyncStatus(newState);
    addLog(`Mobile Sync Server status toggled to ${newState.toUpperCase()}.`);
  };

  const handleClearLogs = () => {
    setSyncLogs(['Logs cleared.']);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Third-Party Integrations</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Control external systems connectivity, simulate channel outages, and track transaction sync history.</p>
      </div>

      {/* Status Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Core Banking System Card */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="p-3 bg-blue-50 dark:bg-blue-600/10 rounded-xl text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/10">
              <Database className="h-6 w-6" />
            </span>
            {cbsStatus === 'connected' ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/20">
                <Wifi className="h-3 w-3" /> Connected
              </span>
            ) : cbsStatus === 'syncing' ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-500/20 animate-pulse">
                <RefreshCw className="h-3 w-3 animate-spin" /> Syncing
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/20">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
          </div>
          <div>
            <h3 className="font-bold text-md text-slate-900 dark:text-white">Core Banking (CBS)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Imports client ledger records, NIC accounts, and overdue balances.</p>
          </div>
          <button
            onClick={handleTriggerCbsSync}
            disabled={isSyncing}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 disabled:opacity-40 py-2 text-xs font-bold text-slate-800 dark:text-white transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            Sync Ledger Now
          </button>
        </div>

        {/* Twilio SMS Gateway Card */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="p-3 bg-emerald-50 dark:bg-emerald-600/10 rounded-xl text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/10">
              <MessageSquare className="h-6 w-6" />
            </span>
            {twilioStatus === 'live' ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/20">
                <Wifi className="h-3 w-3" /> Gateway Live
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/20">
                <WifiOff className="h-3 w-3" /> Offline / Outage
              </span>
            )}
          </div>
          <div>
            <h3 className="font-bold text-md text-slate-900 dark:text-white">SMS Alerts Gateway</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Dispatches collection reminder text messages and broken promise alerts.</p>
          </div>
          <button
            onClick={handleToggleTwilio}
            className={`w-full rounded-xl py-2 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 ${
              twilioStatus === 'live' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-900' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {twilioStatus === 'live' ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            {twilioStatus === 'live' ? 'Simulate Gateway Outage' : 'Restore SMS Gateway'}
          </button>
        </div>

        {/* Nodemailer SMTP Card */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="p-3 bg-purple-50 dark:bg-purple-600/10 rounded-xl text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-500/10">
              <Mail className="h-6 w-6" />
            </span>
            {smtpStatus === 'configured' ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/20">
                <Wifi className="h-3 w-3" /> Configured
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/20">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
          </div>
          <div>
            <h3 className="font-bold text-md text-slate-900 dark:text-white">Email Server (SMTP)</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Handles recovery case allocation templates and payment receipt copies.</p>
          </div>
          <button
            onClick={handleToggleSmtp}
            className={`w-full rounded-xl py-2 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 ${
              smtpStatus === 'configured' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-900' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {smtpStatus === 'configured' ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            {smtpStatus === 'configured' ? 'Simulate Server Outage' : 'Restore SMTP Gateway'}
          </button>
        </div>

        {/* Mobile App Sync Gateway Card */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm dark:shadow-xl">
          <div className="flex items-center justify-between">
            <span className="p-3 bg-blue-50 dark:bg-blue-600/10 rounded-xl text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/10">
              <Smartphone className="h-6 w-6" />
            </span>
            {mobileSyncStatus === 'connected' ? (
              <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-500/20">
                <Wifi className="h-3 w-3" /> Sync Connected
              </span>
            ) : (
              <span className="flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2.5 py-0.5 rounded-full border border-rose-200 dark:border-rose-500/20">
                <WifiOff className="h-3 w-3" /> Offline
              </span>
            )}
          </div>
          <div>
            <h3 className="font-bold text-md text-slate-900 dark:text-white">Mobile Sync Server</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Handles offline visit logging queue uploads and telemetry streams sync.</p>
          </div>
          <button
            onClick={handleToggleMobileSync}
            className={`w-full rounded-xl py-2 text-xs font-bold text-white transition-colors flex items-center justify-center gap-2 ${
              mobileSyncStatus === 'connected' ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/25 hover:bg-rose-100 dark:hover:bg-rose-900' : 'bg-emerald-600 hover:bg-emerald-500'
            }`}
          >
            {mobileSyncStatus === 'connected' ? <WifiOff className="h-3.5 w-3.5" /> : <Wifi className="h-3.5 w-3.5" />}
            {mobileSyncStatus === 'connected' ? 'Simulate Sync Outage' : 'Restore Mobile Sync'}
          </button>
        </div>
      </div>

      {/* Integration Logger console */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden shadow-sm dark:shadow-2xl p-6 space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Server className="h-4 w-4 text-blue-600 dark:text-blue-500" />
            Integration logs console
          </h3>
          <button
            onClick={handleClearLogs}
            className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
          >
            Clear Console
          </button>
        </div>

        {/* Logs */}
        <pre className="p-4 bg-white dark:bg-slate-900 border border-slate-150 dark:border-slate-850 rounded-xl overflow-y-auto max-h-60 text-slate-700 dark:text-slate-400 font-mono text-xs leading-relaxed space-y-1.5 whitespace-pre-wrap shadow-inner">
          {syncLogs.length === 0 ? (
            <span className="text-slate-400 dark:text-slate-600 italic">No console logs...</span>
          ) : (
            syncLogs.map((log, i) => <div key={i}>{log}</div>)
          )}
        </pre>
      </div>
    </div>
  );
}

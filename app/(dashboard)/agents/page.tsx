'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Search,
  Plus,
  Download,
  User,
  MapPin,
  TrendingUp,
  Target,
  Shield,
  DollarSign,
  AlertCircle,
  X,
  UserCheck,
  Percent
} from 'lucide-react';
import { formatLKR } from '@/lib/utils';
import { AgentStatus } from '@/lib/types';

export default function AgentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [regionFilter, setRegionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: 'Password@123', // Default starter password
    agentCode: '',
    assignedRegion: '',
    teamName: '',
    supervisorId: '',
    collectionTarget: '',
  });
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState(false);

  // Queries
  const { data: response, isLoading } = useQuery({
    queryKey: ['agents', search, regionFilter, statusFilter],
    queryFn: async () => {
      const query = new URLSearchParams({
        search,
        region: regionFilter,
        status: statusFilter,
      });
      const res = await fetch(`/api/agents?${query.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch agents');
      return res.json();
    },
  });

  const agents = response?.data || [];

  // Get potential supervisors (agents who have a supervisory or management role or just any agent to keep it flexible)
  // Let's filter agents on client side who can act as supervisors (e.g. teamName contains Supervisor, or region, or just let them select from list)
  const supervisorsList = agents.filter((a: any) => a.teamName.toLowerCase().includes('supervisor') || a.agentCode.startsWith('SV'));

  // Create Agent Mutation
  const createAgentMutation = useMutation({
    mutationFn: async (newAgent: typeof formData) => {
      const res = await fetch('/api/agents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newAgent),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create agent');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] });
      setFormSuccess(true);
      setFormError('');
      setFormData({
        name: '',
        email: '',
        password: 'Password@123',
        agentCode: '',
        assignedRegion: '',
        teamName: '',
        supervisorId: '',
        collectionTarget: '',
      });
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createAgentMutation.mutate(formData);
  };

  const exportCSV = () => {
    if (agents.length === 0) return;
    const headers = ['Agent Code', 'Name', 'Email', 'Region', 'Team', 'Target', 'Collected', 'Active Cases', 'Status'];
    const rows = agents.map((a: any) => [
      a.agentCode,
      a.user.name,
      a.user.email,
      a.assignedRegion,
      a.teamName,
      a.collectionTarget,
      a.totalCollected,
      a.activeCasesCount,
      a.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e: any) => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `CAMS_Agents_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Summaries
  const totalAgentsCount = agents.length;
  const activeCount = agents.filter((a: any) => a.status === 'ACTIVE').length;
  const totalTargets = agents.reduce((acc: number, a: any) => acc + Number(a.collectionTarget || 0), 0);
  const totalCollected = agents.reduce((acc: number, a: any) => acc + Number(a.totalCollected || 0), 0);
  const targetAchievedPercent = totalTargets > 0 ? (totalCollected / totalTargets) * 100 : 0;

  return (
    <div className="space-y-6 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Collection Agents</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Monitor agent workloads, target achievements, and regional distribution.</p>
        </div>
        <button
          onClick={() => setIsDrawerOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 transition-all self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Add Agent
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Agents</span>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{totalAgentsCount}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{activeCount} active now</p>
          </div>
          <div className="p-3 bg-blue-600/10 rounded-xl text-blue-600 dark:text-blue-400">
            <User className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Target</span>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1 truncate max-w-[170px]">{formatLKR(totalTargets)}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Current collection cycle</p>
          </div>
          <div className="p-3 bg-indigo-600/10 rounded-xl text-indigo-600 dark:text-indigo-400">
            <Target className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Collected</span>
            <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1 truncate max-w-[170px]">{formatLKR(totalCollected)}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Verified collections</p>
          </div>
          <div className="p-3 bg-emerald-600/10 rounded-xl text-emerald-600 dark:text-emerald-400">
            <DollarSign className="h-6 w-6" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-950 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Target Achieved</span>
            <h3 className="text-3xl font-bold text-slate-900 dark:text-white mt-1">{targetAchievedPercent.toFixed(1)}%</h3>
            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-500 to-emerald-500 h-1.5 rounded-full"
                style={{ width: `${Math.min(targetAchievedPercent, 100)}%` }}
              ></div>
            </div>
          </div>
          <div className="p-3 bg-purple-600/10 rounded-xl text-purple-600 dark:text-purple-400">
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
              placeholder="Search code, name, team..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] pl-10 pr-4 py-2 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-500 focus:border-blue-500 focus:outline-none transition-colors"
            />
          </div>

          {/* Region filter */}
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none transition-colors"
          >
            <option value="">All Regions</option>
            <option value="Colombo">Colombo</option>
            <option value="Gampaha">Gampaha</option>
            <option value="Kandy">Kandy</option>
            <option value="Galle">Galle</option>
            <option value="Jaffna">Jaffna</option>
            <option value="Kurunegala">Kurunegala</option>
          </select>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none transition-colors"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </div>

        <button
          onClick={exportCSV}
          disabled={agents.length === 0}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/50 disabled:opacity-50 disabled:pointer-events-none transition-all w-full md:w-auto justify-center"
        >
          <Download className="h-4 w-4" />
          Export to CSV
        </button>
      </div>

      {/* Agents Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/40">
                <th className="p-4 font-semibold">Agent Code</th>
                <th className="p-4 font-semibold">Name</th>
                <th className="p-4 font-semibold">Region / Team</th>
                <th className="p-4 font-semibold">Supervisor</th>
                <th className="p-4 font-semibold">Workload (Active Cases)</th>
                <th className="p-4 font-semibold">Collection Progress</th>
                <th className="p-4 font-semibold">Status</th>
                <th className="p-4 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800/40 text-slate-700 dark:text-slate-200">
              {isLoading ? (
                [...Array(4)].map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={8} className="p-4 h-12 bg-slate-100/50 dark:bg-slate-900/20" />
                  </tr>
                ))
              ) : agents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle className="h-8 w-8 text-slate-400 dark:text-slate-600" />
                      <p>No collection agents found matching filters.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                agents.map((agent: any, index: number) => {
                  const achieveRate = Number(agent.collectionTarget) > 0 ? (Number(agent.totalCollected) / Number(agent.collectionTarget)) * 100 : 0;
                  return (
                    <tr
                      key={agent.id}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        index % 2 === 0 ? 'bg-slate-50/50 dark:bg-slate-900/10' : ''
                      }`}
                    >
                      <td className="p-4 font-mono font-bold text-blue-600 dark:text-blue-400">{agent.agentCode}</td>
                      <td className="p-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{agent.user.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{agent.user.email}</div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <MapPin className="h-3 w-3 text-slate-400 dark:text-slate-500" />
                          {agent.assignedRegion}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{agent.teamName}</div>
                      </td>
                      <td className="p-4 text-slate-600 dark:text-slate-400">
                        {agent.supervisor?.user.name || <span className="text-slate-400 dark:text-slate-600 italic">None</span>}
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900 dark:text-white">{agent.activeCasesCount}</span>
                          <div className="w-16 bg-slate-100 dark:bg-slate-800 h-1 rounded overflow-hidden">
                            <div
                              className={`h-1 ${
                                agent.activeCasesCount > 15
                                  ? 'bg-rose-500'
                                  : agent.activeCasesCount > 8
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min((agent.activeCasesCount / 20) * 100, 100)}%` }}
                            ></div>
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-emerald-600 dark:text-emerald-400">{formatLKR(agent.totalCollected)}</span>
                            <span className="text-slate-500 dark:text-slate-400">/ {formatLKR(agent.collectionTarget)}</span>
                          </div>
                          <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded overflow-hidden flex">
                            <div
                              className="bg-gradient-to-r from-blue-500 to-emerald-500 h-1.5"
                              style={{ width: `${Math.min(achieveRate, 100)}%` }}
                            ></div>
                          </div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">{achieveRate.toFixed(0)}% achieved</span>
                        </div>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            agent.status === 'ACTIVE'
                              ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                              : agent.status === 'INACTIVE'
                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              : 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20'
                          }`}
                        >
                          {agent.status}
                        </span>
                      </td>
                      <td className="p-4 text-right">
                        <Link
                          href={`/agents/${agent.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline"
                        >
                          Performance
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* DRAWER FOR REGISTRATION */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
          {/* Backdrop closer */}
          <div className="absolute inset-0" onClick={() => setIsDrawerOpen(false)}></div>

          {/* Drawer Panel */}
          <div className="relative w-full max-w-md h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col p-6 animate-drawer">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-blue-500" />
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Register Collection Agent</h2>
              </div>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto py-6 space-y-4 pr-1">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-100 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
                  <AlertCircle className="h-4 w-4" />
                  {formError}
                </div>
              )}
              {formSuccess && (
                <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  Agent registered successfully!
                </div>
              )}

              {/* Basic Fields */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Agent Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Asanka Perera"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Email Address</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. asanka@cams.local"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Agent Code (Unique ID)</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AG-2005"
                  value={formData.agentCode}
                  onChange={(e) => setFormData({ ...formData, agentCode: e.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Region</label>
                  <select
                    required
                    value={formData.assignedRegion}
                    onChange={(e) => setFormData({ ...formData, assignedRegion: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">Select...</option>
                    <option value="Colombo">Colombo</option>
                    <option value="Gampaha">Gampaha</option>
                    <option value="Kandy">Kandy</option>
                    <option value="Galle">Galle</option>
                    <option value="Jaffna">Jaffna</option>
                    <option value="Kurunegala">Kurunegala</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Team Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Eagle Recovery"
                    value={formData.teamName}
                    onChange={(e) => setFormData({ ...formData, teamName: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Target / Supervisor */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Supervisor (Optional)</label>
                <select
                  value={formData.supervisorId}
                  onChange={(e) => setFormData({ ...formData, supervisorId: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-700 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">No Supervisor</option>
                  {supervisorsList.map((sup: any) => (
                    <option key={sup.id} value={sup.id}>
                      {sup.user.name} ({sup.agentCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-400">Monthly Target (LKR)</label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 500000"
                  value={formData.collectionTarget}
                  onChange={(e) => setFormData({ ...formData, collectionTarget: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-600 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDrawerOpen(false)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createAgentMutation.isPending}
                  className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500 shadow-lg shadow-blue-500/20 disabled:opacity-50 transition-colors"
                >
                  {createAgentMutation.isPending ? 'Registering...' : 'Register Agent'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

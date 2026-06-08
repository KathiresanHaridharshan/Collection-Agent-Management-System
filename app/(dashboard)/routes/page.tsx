'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import dynamic from 'next/dynamic';
import {
  Search,
  Plus,
  ChevronUp,
  ChevronDown,
  Trash2,
  MapPin,
  Calendar,
  User,
  Navigation,
  CheckCircle,
  AlertCircle,
  Clock,
  Sparkles
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

// Dynamic import of LeafletMap to avoid SSR errors
const LeafletMap = dynamic(() => import('@/components/maps/map'), { ssr: false });

export default function RoutePlannerPage() {
  const queryClient = useQueryClient();

  // Route Planning States
  const [selectedAgentId, setSelectedAgentId] = useState('');
  const [routeDate, setRouteDate] = useState(new Date().toISOString().split('T')[0]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [plannedStops, setPlannedStops] = useState<any[]>([]);
  const [optimize, setOptimize] = useState(true);

  const [publishSuccess, setPublishSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Fetch Agents for Dropdown
  const { data: agentsRes } = useQuery({
    queryKey: ['agentsDropdown'],
    queryFn: async () => {
      const res = await fetch('/api/agents');
      if (!res.ok) throw new Error('Failed to fetch agents');
      return res.json();
    },
  });
  const agents = agentsRes?.data || [];

  // Fetch Customers for Search list
  const { data: customersRes } = useQuery({
    queryKey: ['customersSearch', customerSearch],
    queryFn: async () => {
      const res = await fetch(`/api/customers?search=${customerSearch}&limit=5`);
      if (!res.ok) throw new Error('Failed to fetch customers');
      return res.json();
    },
    enabled: customerSearch.length > 1,
  });
  const searchCustomers = customersRes?.data?.customers || [];

  // Fetch Existing routes on selected date for the selected agent
  const { data: existingRoutesRes } = useQuery({
    queryKey: ['existingRoutes', selectedAgentId, routeDate],
    queryFn: async () => {
      const query = new URLSearchParams({
        agentId: selectedAgentId,
        date: routeDate,
      });
      const res = await fetch(`/api/routes?${query.toString()}`);
      if (!res.ok) throw new Error('Failed to fetch routes');
      return res.json();
    },
    enabled: !!selectedAgentId && !!routeDate,
  });
  const existingRoutes = existingRoutesRes?.data || [];

  // Mutation to Publish Route
  const publishRouteMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch('/api/routes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to publish route');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['existingRoutes'] });
      setPublishSuccess(true);
      setErrorMsg('');
      setPlannedStops([]);
      setTimeout(() => setPublishSuccess(false), 2000);
    },
    onError: (err: any) => {
      setErrorMsg(err.message);
    },
  });

  // Adding a stop
  const addStop = (customer: any) => {
    // Prevent duplicate stops
    if (plannedStops.some((s) => s.customerId === customer.id)) return;

    // Sri Lankan coordinates logic (approximate relative to Colombo center if not in customer profile)
    // Seed script generates latitude / longitude in a range
    const lat = Number(customer.lat) || 6.9271 + (Math.random() - 0.5) * 0.05;
    const lng = Number(customer.lng) || 79.8612 + (Math.random() - 0.5) * 0.05;

    const newStop = {
      customerId: customer.id,
      customerName: customer.fullName,
      address: customer.address,
      lat,
      lng,
      order: plannedStops.length + 1,
      status: 'PENDING',
    };

    setPlannedStops([...plannedStops, newStop]);
    setCustomerSearch('');
  };

  // Removing a stop
  const removeStop = (customerId: string) => {
    const filtered = plannedStops.filter((s) => s.customerId !== customerId);
    // Re-index orders
    const reindexed = filtered.map((s, index) => ({
      ...s,
      order: index + 1,
    }));
    setPlannedStops(reindexed);
  };

  // Re-ordering manual buttons
  const moveStop = (index: number, direction: 'up' | 'down') => {
    if (direction === 'up' && index === 0) return;
    if (direction === 'down' && index === plannedStops.length - 1) return;

    const newStops = [...plannedStops];
    const swapIndex = direction === 'up' ? index - 1 : index + 1;

    // Swap elements
    const temp = newStops[index];
    newStops[index] = newStops[swapIndex];
    newStops[swapIndex] = temp;

    // Re-index orders
    const reindexed = newStops.map((s, i) => ({
      ...s,
      order: i + 1,
    }));

    setPlannedStops(reindexed);
  };

  // Publish
  const handlePublish = () => {
    if (!selectedAgentId) {
      setErrorMsg('Please select an agent.');
      return;
    }
    if (plannedStops.length === 0) {
      setErrorMsg('Please add at least one stop.');
      return;
    }

    publishRouteMutation.mutate({
      agentId: selectedAgentId,
      date: routeDate,
      plannedStops,
      optimize,
    });
  };

  // Format map stops format
  const mapStops = plannedStops.map((s) => ({
    order: s.order,
    customerName: s.customerName,
    address: s.address,
    lat: s.lat,
    lng: s.lng,
    status: s.status,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">Route Scheduler & Planner</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Assign field visitation stops, sequence routes, and optimize agent drive-times.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start text-slate-850 dark:text-slate-100">
        {/* Left Control Panel */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6 shadow-sm dark:shadow-xl">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
            <Navigation className="h-4 w-4 text-blue-500" />
            Route Settings
          </h3>

          {publishSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              Route plan published successfully!
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/20 text-xs text-rose-700 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {errorMsg}
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Select Collection Agent</label>
              <select
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-300 focus:border-blue-500 focus:outline-none"
              >
                <option value="">Choose Agent...</option>
                {agents.map((a: any) => (
                  <option key={a.id} value={a.id}>
                    {a.user.name} ({a.agentCode}) - {a.assignedRegion}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Visitation Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  type="date"
                  value={routeDate}
                  onChange={(e) => setRouteDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm text-slate-800 dark:text-slate-200 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Search customer to add */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/60">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Search Customer to Add</label>
              <div className="relative">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Type customer name, account..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 pl-10 pr-4 py-2 text-sm text-slate-850 dark:text-slate-200 placeholder-slate-400 dark:placeholder-slate-650 focus:border-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Customer Results Dropdown */}
            {customerSearch.length > 1 && (
              <div className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl max-h-40 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/40">
                {searchCustomers.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-500">No customers found.</div>
                ) : (
                  searchCustomers.map((cust: any) => (
                    <div
                      key={cust.id}
                      onClick={() => addStop(cust)}
                      className="p-3 hover:bg-slate-50 dark:hover:bg-slate-900 cursor-pointer flex items-center justify-between text-xs transition-colors"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{cust.fullName}</div>
                        <div className="text-slate-500 truncate max-w-xs">{cust.address}</div>
                      </div>
                      <Plus className="h-4 w-4 text-blue-500 dark:text-blue-400 hover:text-blue-600 dark:hover:text-white" />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* List of stops */}
          <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/60">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Planned Stop Sequence ({plannedStops.length})</label>
              {plannedStops.length > 0 && (
                <button
                  onClick={() => setPlannedStops([])}
                  className="text-[10px] font-semibold text-rose-500 dark:text-rose-400 hover:text-rose-600 dark:hover:text-rose-300 hover:underline"
                >
                  Clear All
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {plannedStops.length === 0 ? (
                <div className="text-center py-6 text-slate-400 dark:text-slate-600 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  No stops added yet. Use search above.
                </div>
              ) : (
                plannedStops.map((stop, index) => (
                  <div
                    key={stop.customerId}
                    className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800/60 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 font-bold text-[10px] text-white">
                        {stop.order}
                      </span>
                      <div className="truncate max-w-[150px]">
                        <div className="font-bold text-slate-900 dark:text-white truncate">{stop.customerName}</div>
                        <div className="text-[10px] text-slate-500 truncate">{stop.address}</div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => moveStop(index, 'up')}
                        disabled={index === 0}
                        className="p-1 text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
                      >
                        <ChevronUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => moveStop(index, 'down')}
                        disabled={index === plannedStops.length - 1}
                        className="p-1 text-slate-400 dark:text-slate-500 hover:text-slate-800 dark:hover:text-white disabled:opacity-30"
                      >
                        <ChevronDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => removeStop(stop.customerId)}
                        className="p-1 text-rose-500 hover:text-rose-400 ml-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* TSP check box & submit */}
          {plannedStops.length > 1 && (
            <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800/60">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-500 dark:text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Optimize Sequence</div>
                  <div className="text-[9px] text-slate-500">Solve TSP relative to center</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={optimize}
                onChange={(e) => setOptimize(e.target.checked)}
                className="h-4 w-4 rounded border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 accent-blue-600 focus:outline-none"
              />
            </div>
          )}

          {plannedStops.length > 0 && (
            <button
              onClick={handlePublish}
              disabled={publishRouteMutation.isPending}
              className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-3 text-sm font-bold text-white transition-all shadow-lg shadow-blue-500/20"
            >
              {publishRouteMutation.isPending ? 'Publishing...' : 'Publish Visitation Route'}
            </button>
          )}
        </div>

        {/* Right Map Panel */}
        <div className="lg:col-span-2 space-y-4">
          {/* Info Banner */}
          {existingRoutes.length > 0 && (
            <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-800/40 p-4 rounded-2xl flex items-center justify-between shadow-sm">
              <div className="flex items-center gap-2.5 text-xs">
                <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <div>
                  <span className="text-slate-700 dark:text-slate-400 font-semibold">Route already exists for this agent on this date.</span>
                  <div className="text-[10px] text-slate-500 mt-0.5">Status: {existingRoutes[0].status}. Contains {existingRoutes[0].plannedStops.length} stops.</div>
                </div>
              </div>
              <button
                onClick={() => {
                  const r = existingRoutes[0];
                  setPlannedStops(r.plannedStops);
                }}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 hover:underline"
              >
                Load Stops
              </button>
            </div>
          )}

          {/* Leaflet Map Card */}
          <div className="h-[480px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
            <LeafletMap stops={mapStops} />
          </div>
        </div>
      </div>
    </div>
  );
}

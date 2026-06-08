'use client';

import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  Navigation,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Play,
  Check,
  AlertCircle,
  MapPin,
  Calendar,
  User,
  Footprints,
  Sparkles,
  Map
} from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import { RouteStatus } from '@/lib/types';

const LeafletMap = dynamic(() => import('@/components/maps/map'), { ssr: false });

export default function RouteDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const id = params.id as string;

  const [simIndex, setSimIndex] = useState(0);

  // Fetch Route Details
  const { data: response, isLoading } = useQuery({
    queryKey: ['routeDetails', id],
    queryFn: async () => {
      const res = await fetch(`/api/routes/${id}`);
      if (!res.ok) throw new Error('Failed to fetch route details');
      return res.json();
    },
  });

  const route = response?.data;
  const stops = route ? (route.plannedStops as any[]) : [];
  const actualPath = route ? ((route.actualPath as any[]) || []) : [];

  // Update Route Mutation
  const updateRouteMutation = useMutation({
    mutationFn: async (payload: any) => {
      const res = await fetch(`/api/routes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update route');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routeDetails', id] });
    },
  });

  // Action handlers
  const handleStartRoute = () => {
    // Starting the route. We also mock seed the initial path coordinate at start
    const initialCoord = stops.length > 0 ? { lat: stops[0].lat - 0.005, lng: stops[0].lng - 0.005 } : { lat: 6.9271, lng: 79.8612 };
    updateRouteMutation.mutate({
      status: 'IN_PROGRESS',
      actualPath: [initialCoord],
    });
  };

  const handleCompleteRoute = () => {
    updateRouteMutation.mutate({
      status: 'COMPLETED',
      totalDistance: actualPath.length * 1.2, // mock distance based on logs
    });
  };

  const handleStopStatus = (stopIndex: number, stopStatus: 'COMPLETED' | 'SKIPPED' | 'PENDING') => {
    const updatedStops = [...stops];
    updatedStops[stopIndex].status = stopStatus;
    updateRouteMutation.mutate({
      plannedStops: updatedStops,
    });
  };

  const handleSimulateGPS = () => {
    // Generate next GPS location coordinate near the current planned stop index
    if (stops.length === 0) return;
    const currentStop = stops[Math.min(simIndex, stops.length - 1)];
    
    // Generate slight offset to make actual path line look realistic
    const randomOffsetLat = (Math.random() - 0.5) * 0.002;
    const randomOffsetLng = (Math.random() - 0.5) * 0.002;
    const newCoord = {
      lat: currentStop.lat + randomOffsetLat,
      lng: currentStop.lng + randomOffsetLng,
      timestamp: new Date().toISOString(),
    };

    const newPath = [...actualPath, newCoord];
    updateRouteMutation.mutate({
      actualPath: newPath,
    });

    // Auto-advance simulator
    setSimIndex((prev) => (prev + 1) % stops.length);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-24 bg-slate-800 animate-pulse rounded" />
        <div className="h-40 bg-slate-800 animate-pulse rounded-2xl" />
        <div className="h-80 bg-slate-800 animate-pulse rounded-2xl" />
      </div>
    );
  }

  if (!route) {
    return (
      <div className="text-center py-12 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
        <AlertCircle className="h-10 w-10 text-rose-500 mx-auto mb-3" />
        <p className="text-slate-500 dark:text-slate-400 text-sm">Visitation route record not found.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 text-slate-850 dark:text-slate-100">
      {/* Header back navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push('/routes')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Routes Planner
        </button>
      </div>

      {/* Main Stats and Controls Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Side Stop Control list */}
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-6 shadow-sm dark:shadow-xl">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              <Navigation className="h-4 w-4 text-blue-500" />
              Route Tracking
            </h3>
            <span
              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                route.status === 'COMPLETED'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20'
                  : route.status === 'IN_PROGRESS'
                  ? 'bg-blue-55 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/20 animate-pulse'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {route.status}
            </span>
          </div>

          {/* Route Summary */}
          <div className="space-y-3 text-xs border-b border-slate-100 dark:border-slate-800 pb-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <User className="h-3.5 w-3.5" /> Agent:
              </span>
              <span className="font-semibold text-slate-900 dark:text-white">{route.agent.user.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" /> Date:
              </span>
              <span className="font-semibold text-slate-900 dark:text-white">{formatDate(route.date)}</span>
            </div>
            {route.startTime && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Start Time:</span>
                <span className="text-slate-700 dark:text-slate-350">{formatDateTime(route.startTime)}</span>
              </div>
            )}
            {route.endTime && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">End Time:</span>
                <span className="text-slate-700 dark:text-slate-350">{formatDateTime(route.endTime)}</span>
              </div>
            )}
            {route.totalDistance && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Distance Travelled:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">{route.totalDistance.toFixed(1)} km</span>
              </div>
            )}
          </div>

          {/* Live Simulation Tools */}
          {route.status === 'IN_PROGRESS' && (
            <div className="bg-slate-50 dark:bg-slate-950 p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                <Sparkles className="h-4 w-4 animate-spin-slow" />
                <span>GPS Telemetry Simulator</span>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">Simulate collection agent mobile GPS coordinates pings in the field.</p>
              <button
                onClick={handleSimulateGPS}
                className="w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 py-2 text-xs font-bold text-white transition-colors"
              >
                Send Mock GPS Location Ping
              </button>
            </div>
          )}

          {/* Action Buttons */}
          <div className="space-y-2">
            {route.status === 'PLANNED' && (
              <button
                onClick={handleStartRoute}
                className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 py-3 text-sm font-bold text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
              >
                <Play className="h-4 w-4 fill-white" />
                Start Visitation Route
              </button>
            )}

            {route.status === 'IN_PROGRESS' && (
              <button
                onClick={handleCompleteRoute}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-3 text-sm font-bold text-white transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
              >
                <Check className="h-4 w-4" />
                Complete Route & Save Logs
              </button>
            )}
          </div>

          {/* Planned stops control list */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-slate-500 dark:text-slate-400">Stops Queue Check List</h4>
            <div className="space-y-2">
              {stops.map((stop, index) => (
                <div
                  key={stop.customerId}
                  className="p-3 bg-slate-50 dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-850 flex flex-col gap-2 text-xs"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800 font-bold text-[10px] text-slate-600 dark:text-slate-400">
                        {stop.order}
                      </span>
                      <strong className="text-slate-900 dark:text-white truncate max-w-[130px]">{stop.customerName}</strong>
                    </div>
                    
                    {/* Status badge */}
                    <span
                      className={`text-[9px] font-bold uppercase ${
                        stop.status === 'COMPLETED'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : stop.status === 'SKIPPED'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {stop.status}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{stop.address}</p>

                  {/* Actions for checks */}
                  {route.status === 'IN_PROGRESS' && (
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        onClick={() => handleStopStatus(index, 'SKIPPED')}
                        className="rounded px-2 py-0.5 text-[10px] font-bold border border-rose-200 dark:border-slate-850 text-rose-600 dark:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20"
                      >
                        Skip
                      </button>
                      <button
                        onClick={() => handleStopStatus(index, 'COMPLETED')}
                        className="rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white hover:bg-emerald-500"
                      >
                        Check-in
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Side Map Grid */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex justify-between items-center bg-slate-50 dark:bg-slate-950 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
            <div className="flex items-center gap-2 text-xs">
              <Map className="h-4 w-4 text-blue-500" />
              <span className="text-slate-600 dark:text-slate-400">Telemetry tracking: </span>
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{actualPath.length} GPS checkpoints logged</strong>
            </div>
          </div>

          <div className="h-[520px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-sm">
            <LeafletMap stops={stops} actualPath={actualPath} />
          </div>
        </div>
      </div>
    </div>
  );
}

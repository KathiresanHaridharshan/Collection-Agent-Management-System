'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface MapProps {
  stops?: Array<{ order: number; customerName: string; address: string; lat: number; lng: number; status: string }>;
  actualPath?: Array<{ lat: number; lng: number }>;
  agentLiveLocs?: Array<{ agentName: string; lat: number; lng: number; lastUpdate: string }>;
}

export default function LeafletMap({ stops = [], actualPath = [], agentLiveLocs = [] }: MapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    // Initialize map if it doesn't exist
    if (!mapRef.current) {
      mapRef.current = L.map(mapContainerRef.current).setView([6.9271, 79.8612], 12); // Default Colombo view
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapRef.current);

      markersGroupRef.current = L.layerGroup().addTo(mapRef.current);

      // Fix default Leaflet icon paths
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
        iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
        shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
      });
    }

    const map = mapRef.current;
    const markersGroup = markersGroupRef.current;

    if (markersGroup) {
      markersGroup.clearLayers();
    }

    const bounds: L.LatLngTuple[] = [];

    // 1. Draw Planned Stops
    stops.forEach((stop) => {
      const stopLatLng: L.LatLngTuple = [stop.lat, stop.lng];
      bounds.push(stopLatLng);

      const color = stop.status === 'COMPLETED' ? '#10B981' : '#3B82F6';
      
      const customIcon = L.divIcon({
        html: `<div class="flex items-center justify-center w-8 h-8 rounded-full border-2 border-white font-bold text-xs text-white shadow-lg shadow-black/30" style="background-color: ${color};">
                ${stop.order}
               </div>`,
        className: 'custom-div-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      L.marker(stopLatLng, { icon: customIcon })
        .bindPopup(`
          <div class="p-2 text-slate-800 font-sans">
            <h4 class="font-bold text-sm text-slate-900">${stop.customerName}</h4>
            <p class="text-xs text-slate-500 mt-1">${stop.address}</p>
            <span class="inline-block mt-2 px-2 py-0.5 rounded-full text-[10px] font-bold text-white uppercase" style="background-color: ${color};">
              Stop ${stop.order} - ${stop.status}
            </span>
          </div>
        `)
        .addTo(markersGroup!);
    });

    // 2. Draw Actual Path polyline
    if (actualPath.length > 0) {
      const pathPoints = actualPath.map((p) => [p.lat, p.lng] as L.LatLngTuple);
      pathPoints.forEach((p) => bounds.push(p));

      L.polyline(pathPoints, {
        color: '#10B981', // Emerald green for actual
        weight: 4,
        opacity: 0.8,
        dashArray: '5, 10',
      }).addTo(markersGroup!);
    }

    // 3. Draw Planned Path polyline (fallback if actual isn't drawing)
    if (stops.length > 1 && actualPath.length === 0) {
      const plannedPoints = stops.map((s) => [s.lat, s.lng] as L.LatLngTuple);
      L.polyline(plannedPoints, {
        color: '#3B82F6', // Electric blue for planned
        weight: 3,
        opacity: 0.6,
      }).addTo(markersGroup!);
    }

    // 4. Draw Live Agents Locations
    agentLiveLocs.forEach((agent) => {
      const agentLatLng: L.LatLngTuple = [agent.lat, agent.lng];
      bounds.push(agentLatLng);

      const pulseIcon = L.divIcon({
        html: `<div class="relative flex h-5 w-5">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-5 w-5 bg-blue-500 border border-white"></span>
               </div>`,
        className: 'custom-div-icon-pulse',
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      L.marker(agentLatLng, { icon: pulseIcon })
        .bindPopup(`
          <div class="p-2 text-slate-800 font-sans">
            <h4 class="font-bold text-sm text-slate-900">${agent.agentName}</h4>
            <p class="text-xs text-slate-500 mt-1">Live Location (Updated ${agent.lastUpdate})</p>
          </div>
        `)
        .addTo(markersGroup!);
    });

    // Fit map bounds
    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50] });
    }
  }, [stops, actualPath, agentLiveLocs]);

  // Cleanup map on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden border border-slate-800 shadow-xl bg-slate-950">
      <div ref={mapContainerRef} className="w-full h-full" style={{ minHeight: '350px' }} />
    </div>
  );
}

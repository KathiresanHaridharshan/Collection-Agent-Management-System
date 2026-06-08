import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc } from '@/lib/firestore-admin-helpers';
import { Role } from '@/lib/types';
import { logAudit, getRequestMeta } from '@/lib/audit';

// Helper to calculate Euclidean distance
function getDistance(p1: { lat: number; lng: number }, p2: { lat: number; lng: number }) {
  const dx = p1.lat - p2.lat;
  const dy = p1.lng - p2.lng;
  return Math.sqrt(dx * dx + dy * dy);
}

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const agentId = searchParams.get('agentId') || '';
    const dateStr = searchParams.get('date') || '';

    const [routes, agents, users] = await Promise.all([
      listDocs('routes'),
      listDocs('agents'),
      listDocs('users')
    ]);

    let filtered = [...routes];

    if (agentId) {
      filtered = filtered.filter((r: any) => r.agentId === agentId);
    }

    if (dateStr) {
      const targetDateStr = new Date(dateStr).toISOString().split('T')[0];
      filtered = filtered.filter((r: any) => {
        if (!r.date) return false;
        const routeDateStr = r.date.split('T')[0];
        return routeDateStr === targetDateStr;
      });
    }

    const populated = filtered.map((r: any) => {
      const agent = agents.find((a: any) => a.id === r.agentId);
      const user = agent ? users.find((u: any) => u.id === agent.userId) : null;
      return {
        ...r,
        agent: agent ? {
          ...agent,
          user: user ? { name: user.name } : null
        } : null
      };
    });

    // Sort by date desc
    populated.sort((a: any, b: any) => {
      const dateA = a.date || '';
      const dateB = b.date || '';
      return dateB.localeCompare(dateA);
    });

    return NextResponse.json({ success: true, data: populated });
  } catch (error: any) {
    console.error('GET /api/routes Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const currentUserRole = (session.user as any).role as Role;
    if (
      currentUserRole !== Role.SUPERVISOR &&
      currentUserRole !== Role.COLLECTION_MANAGER &&
      currentUserRole !== Role.ADMINISTRATOR
    ) {
      return NextResponse.json({ success: false, error: 'Forbidden. Supervisor access required.' }, { status: 403 });
    }

    const body = await request.json();
    const { agentId, date, plannedStops, optimize } = body;

    if (!agentId || !date || !plannedStops || !Array.isArray(plannedStops)) {
      return NextResponse.json({ success: false, error: 'Missing required parameters' }, { status: 400 });
    }

    let stops = [...plannedStops];

    // Optimize stops sequence if requested using Nearest-Neighbor TSP approximation
    if (optimize && stops.length > 1) {
      const optimized: any[] = [];
      // Starting location: default is Colombo Center: 6.9271, 79.8612
      let currentLoc = { lat: 6.9271, lng: 79.8612 };

      while (stops.length > 0) {
        let nearestIndex = 0;
        let minDistance = Infinity;

        for (let i = 0; i < stops.length; i++) {
          const stopLoc = { lat: Number(stops[i].lat), lng: Number(stops[i].lng) };
          const dist = getDistance(currentLoc, stopLoc);
          if (dist < minDistance) {
            minDistance = dist;
            nearestIndex = i;
          }
        }

        const nextStop = stops.splice(nearestIndex, 1)[0];
        optimized.push({
          ...nextStop,
          order: optimized.length + 1,
          status: 'PENDING',
        });
        currentLoc = { lat: Number(nextStop.lat), lng: Number(nextStop.lng) };
      }
      stops = optimized;
    } else {
      // Set default order index if not optimized
      stops = stops.map((stop, index) => ({
        ...stop,
        order: stop.order || index + 1,
        status: stop.status || 'PENDING',
      }));
    }

    const newRoute = await createDoc('routes', {
      agentId,
      date: new Date(date),
      plannedStops: JSON.parse(JSON.stringify(stops)),
      status: 'PLANNED',
    });

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'PLAN_ROUTE',
      module: 'ROUTES',
      recordId: newRoute.id,
      newValue: newRoute,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: newRoute }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/routes Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

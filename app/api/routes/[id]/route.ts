import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDocById, updateDocById } from '@/lib/firestore-admin-helpers';
import { RouteStatus } from '@/lib/types';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const route = await getDocById('routes', id);
    if (!route) {
      return NextResponse.json({ success: false, error: 'Route not found' }, { status: 404 });
    }

    const agent = route.agentId ? await getDocById('agents', route.agentId) : null;
    const user = agent ? await getDocById('users', agent.userId) : null;

    const populatedRoute = {
      ...route,
      agent: agent ? {
        ...agent,
        user: user ? { name: user.name, email: user.email } : null
      } : null
    };

    return NextResponse.json({ success: true, data: populatedRoute });
  } catch (error: any) {
    console.error('GET Route Details Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, plannedStops, actualPath, totalDistance } = body;

    const oldRoute = await getDocById('routes', id);

    if (!oldRoute) {
      return NextResponse.json({ success: false, error: 'Route not found' }, { status: 404 });
    }

    const updateData: any = {};

    if (status !== undefined) {
      updateData.status = status as RouteStatus;
      if (status === 'IN_PROGRESS' && !oldRoute.startTime) {
        updateData.startTime = new Date();
      } else if (status === 'COMPLETED' && !oldRoute.endTime) {
        updateData.endTime = new Date();
      }
    }

    if (plannedStops !== undefined) {
      updateData.plannedStops = JSON.parse(JSON.stringify(plannedStops));
    }

    if (actualPath !== undefined) {
      updateData.actualPath = JSON.parse(JSON.stringify(actualPath));
    }

    if (totalDistance !== undefined) {
      updateData.totalDistance = Number(totalDistance);
    }

    await updateDocById('routes', id, updateData);
    const updatedRoute = await getDocById('routes', id);

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'UPDATE_ROUTE',
      module: 'ROUTES',
      recordId: id,
      oldValue: oldRoute,
      newValue: updatedRoute,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: updatedRoute });
  } catch (error: any) {
    console.error('PUT Route Update Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

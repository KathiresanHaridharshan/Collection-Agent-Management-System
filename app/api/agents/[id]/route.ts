import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, getDocById, setDocById } from '@/lib/firestore-admin-helpers';
import { Role, AgentStatus } from '@/lib/types';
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

    const agent = await getDocById('agents', id);
    if (!agent) {
      return NextResponse.json({ success: false, error: 'Agent profile not found' }, { status: 404 });
    }

    const users = await listDocs('users');
    const user = users.find((u: any) => u.id === agent.userId);
    const supervisor = agent.supervisorId ? await getDocById('agents', agent.supervisorId) : null;
    const supervisorUser = supervisor ? users.find((su: any) => su.id === supervisor.userId) : null;

    // Fetch and sort agent routes
    const routes = await listDocs('routes');
    const agentRoutes = routes
      .filter((r: any) => r.agentId === id)
      .sort((a: any, b: any) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 5);

    const fullAgent = {
      ...agent,
      user: user ? {
        id: user.id,
        name: user.name,
        email: user.email,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      } : null,
      supervisor: supervisor ? {
        ...supervisor,
        user: supervisorUser ? {
          id: supervisorUser.id,
          name: supervisorUser.name,
        } : null
      } : null,
      routes: agentRoutes,
    };

    // Workload stats
    const cases = await listDocs('cases');
    const agentCases = cases.filter((c: any) => c.assignedAgentId === id);
    const totalCases = agentCases.length;

    const activeCaseStatuses = ['NEW', 'ASSIGNED', 'IN_PROGRESS', 'FOLLOW_UP_REQUIRED', 'PROMISE_TO_PAY', 'PARTIAL_PAYMENT_RECEIVED', 'ESCALATED'];
    const activeCases = agentCases.filter((c: any) => activeCaseStatuses.includes(c.status)).length;
    const closedCases = agentCases.filter((c: any) => ['FULLY_PAID', 'CLOSED'].includes(c.status)).length;

    // Collection stats
    const payments = await listDocs('payments');
    const agentPayments = payments.filter((p: any) => p.agentId === id && p.isVerified);
    const totalCollected = agentPayments.reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

    // Recent activities
    const activities = await listDocs('activities');
    const customers = await listDocs('customers');
    const agentActivities = activities
      .filter((act: any) => act.agentId === id)
      .sort((a: any, b: any) => (b.activityDate || '').localeCompare(a.activityDate || ''))
      .slice(0, 10)
      .map((act: any) => {
        const c = cases.find((cCase: any) => cCase.id === act.caseId);
        const customer = c ? customers.find((cust: any) => cust.id === c.customerId) : null;
        return {
          ...act,
          case: c ? {
            ...c,
            customer
          } : null
        };
      });

    // Monthly Performance Trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const sixMonthsAgoStr = sixMonthsAgo.toISOString();

    const paymentsTrend = agentPayments
      .filter((p: any) => p.paymentDate >= sixMonthsAgoStr)
      .sort((a: any, b: any) => (a.paymentDate || '').localeCompare(b.paymentDate || ''));

    // Group payments by month name
    const monthlyData: Record<string, number> = {};
    paymentsTrend.forEach((pay: any) => {
      const pDate = new Date(pay.paymentDate);
      const monthName = pDate.toLocaleString('default', { month: 'short', year: 'numeric' });
      monthlyData[monthName] = (monthlyData[monthName] || 0) + Number(pay.amount);
    });

    const performanceTrend = Object.entries(monthlyData).map(([month, amount]) => ({
      month,
      collected: amount,
    }));

    return NextResponse.json({
      success: true,
      data: {
        agent: fullAgent,
        stats: {
          totalCases,
          activeCases,
          closedCases,
          totalCollected,
          targetProgress: Number(agent.collectionTarget) > 0 ? (totalCollected / Number(agent.collectionTarget)) * 100 : 0,
        },
        recentActivities: agentActivities,
        performanceTrend,
      },
    });
  } catch (error: any) {
    console.error('GET Agent Details Error:', error);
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
    const currentUserRole = (session.user as any).role as Role;

    if (currentUserRole !== Role.ADMINISTRATOR && currentUserRole !== Role.COLLECTION_MANAGER && currentUserRole !== Role.SUPERVISOR) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const { assignedRegion, teamName, supervisorId, collectionTarget, status, isActive } = body;

    const oldAgent = await getDocById('agents', id);
    if (!oldAgent) {
      return NextResponse.json({ success: false, error: 'Agent profile not found' }, { status: 404 });
    }

    const agentData: any = {};
    if (assignedRegion !== undefined) agentData.assignedRegion = assignedRegion;
    if (teamName !== undefined) agentData.teamName = teamName;
    if (supervisorId !== undefined) agentData.supervisorId = supervisorId || null;
    if (collectionTarget !== undefined) agentData.collectionTarget = Number(collectionTarget);
    if (status !== undefined) agentData.status = status as AgentStatus;

    // Update agent
    const updatedAgent = await setDocById('agents', id, agentData);

    // Update user isActive
    if (isActive !== undefined && (currentUserRole === Role.ADMINISTRATOR || currentUserRole === Role.COLLECTION_MANAGER)) {
      await setDocById('users', oldAgent.userId, { isActive });
    }

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'UPDATE_AGENT',
      module: 'AGENTS',
      recordId: id,
      oldValue: oldAgent,
      newValue: { ...oldAgent, ...agentData },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: updatedAgent });
  } catch (error: any) {
    console.error('PUT Agent Update Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

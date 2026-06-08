import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { adminListDocs, adminCreateDoc, listDocs, createDoc } from '@/lib/firestore-admin-helpers';
import { Role, AgentStatus } from '@/lib/types';
import bcrypt from 'bcryptjs';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const region = searchParams.get('region') || '';
    const status = searchParams.get('status') || '';
    const supervisorId = searchParams.get('supervisorId') || '';

    const agents = await listDocs('agents');
    const users = await listDocs('users');
    const cases = await listDocs('cases');
    const payments = await listDocs('payments');

    let filteredAgents = agents;

    // Filter by region
    if (region) {
      filteredAgents = filteredAgents.filter((a: any) => a.assignedRegion === region);
    }

    // Filter by status
    if (status) {
      filteredAgents = filteredAgents.filter((a: any) => a.status === status);
    }

    // Filter by supervisorId
    if (supervisorId) {
      filteredAgents = filteredAgents.filter((a: any) => a.supervisorId === supervisorId);
    }

    // Map user profiles
    let agentsWithUser = filteredAgents.map((agent: any) => {
      const user = users.find((u: any) => u.id === agent.userId);
      const supervisor = agents.find((sa: any) => sa.id === agent.supervisorId);
      const supervisorUser = supervisor ? users.find((su: any) => su.id === supervisor.userId) : null;
      
      return {
        ...agent,
        user: user ? {
          id: user.id,
          name: user.name,
          email: user.email,
          isActive: user.isActive
        } : null,
        supervisor: supervisor ? {
          ...supervisor,
          user: supervisorUser ? { name: supervisorUser.name } : null
        } : null
      };
    });

    // Search filter
    if (search) {
      const searchLower = search.toLowerCase();
      agentsWithUser = agentsWithUser.filter((a: any) => 
        (a.agentCode && a.agentCode.toLowerCase().includes(searchLower)) ||
        (a.teamName && a.teamName.toLowerCase().includes(searchLower)) ||
        (a.user && a.user.name && a.user.name.toLowerCase().includes(searchLower)) ||
        (a.user && a.user.email && a.user.email.toLowerCase().includes(searchLower))
      );
    }

    // Add stats and counts
    const activeCaseStatuses = ['NEW', 'ASSIGNED', 'IN_PROGRESS', 'FOLLOW_UP_REQUIRED', 'PROMISE_TO_PAY', 'PARTIAL_PAYMENT_RECEIVED', 'ESCALATED'];
    const agentsWithStats = agentsWithUser.map((agent: any) => {
      const agentCases = cases.filter((c: any) => c.assignedAgentId === agent.id && activeCaseStatuses.includes(c.status));
      const agentCollected = payments
        .filter((p: any) => p.agentId === agent.id && p.isVerified)
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      return {
        ...agent,
        activeCasesCount: agentCases.length,
        totalCollected: agentCollected,
      };
    });

    // Sort by agentCode
    agentsWithStats.sort((a: any, b: any) => (a.agentCode || '').localeCompare(b.agentCode || ''));

    return NextResponse.json({ success: true, data: agentsWithStats });
  } catch (error: any) {
    console.error('GET /api/agents Error:', error);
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
    if (currentUserRole !== Role.ADMINISTRATOR && currentUserRole !== Role.COLLECTION_MANAGER) {
      return NextResponse.json({ success: false, error: 'Forbidden. Admin or Manager role required.' }, { status: 403 });
    }

    const body = await request.json();
    const {
      name,
      email,
      password,
      agentCode,
      assignedRegion,
      teamName,
      supervisorId,
      collectionTarget,
    } = body;

    if (!name || !email || !password || !agentCode || !assignedRegion || !teamName) {
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    // Check if agentCode already exists
    const existingCodeList = await adminListDocs('agents', [{ field: 'agentCode', op: '==', value: agentCode }]);
    if (existingCodeList.length > 0) {
      return NextResponse.json({ success: false, error: 'Agent code already registered' }, { status: 400 });
    }

    // Check if user email already exists
    const existingUserList = await adminListDocs('users', [{ field: 'email', op: '==', value: email }]);
    if (existingUserList.length > 0) {
      return NextResponse.json({ success: false, error: 'User email already exists' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Create user in Firestore
    const userDoc = await createDoc('users', {
      name,
      email,
      passwordHash,
      role: Role.COLLECTION_AGENT,
      isActive: true,
    });

    // Create agent in Firestore
    const agentDoc = await createDoc('agents', {
      userId: userDoc.id,
      agentCode,
      assignedRegion,
      teamName,
      supervisorId: supervisorId || null,
      collectionTarget: Number(collectionTarget || 0),
      status: AgentStatus.ACTIVE,
    });

    const returnAgent = {
      ...agentDoc,
      user: {
        id: userDoc.id,
        name: userDoc.name,
        email: userDoc.email,
      }
    };

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Write audit log
    await logAudit({
      userId: (session.user as any).id,
      action: 'CREATE_AGENT',
      module: 'AGENTS',
      recordId: agentDoc.id,
      newValue: {
        name,
        email,
        agentCode,
        assignedRegion,
        teamName,
        collectionTarget,
      },
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: returnAgent }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/agents Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

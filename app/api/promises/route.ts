import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc, setDocById } from '@/lib/firestore-admin-helpers';
import { Role, PromiseStatus, CaseStatus } from '@/lib/types';
import { logAudit, getRequestMeta } from '@/lib/audit';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') || '';
    const agentId = searchParams.get('agentId') || '';

    const promises = await listDocs('promises');
    const customers = await listDocs('customers');
    const cases = await listDocs('cases');
    const agents = await listDocs('agents');
    const users = await listDocs('users');

    // Auto-update expired promises to BROKEN status
    const todayStr = new Date().toISOString();
    const updatedPromises = await Promise.all(
      promises.map(async (p: any) => {
        if (p.promisedDate < todayStr && p.followUpStatus === PromiseStatus.PENDING) {
          const updated = { ...p, followUpStatus: PromiseStatus.BROKEN };
          await setDocById('promises', p.id, { followUpStatus: PromiseStatus.BROKEN });
          return updated;
        }
        return p;
      })
    );

    let filteredPromises = updatedPromises.map((p: any) => {
      const customer = customers.find((c: any) => c.id === p.customerId);
      const cCase = cases.find((c: any) => c.id === p.caseId);
      const agent = agents.find((a: any) => a.id === p.agentId);
      const agentUser = agent ? users.find((u: any) => u.id === agent.userId) : null;

      return {
        ...p,
        customer,
        case: cCase,
        agent: agent ? {
          ...agent,
          user: agentUser ? { name: agentUser.name } : null
        } : null
      };
    });

    // Apply filters
    if (status) {
      filteredPromises = filteredPromises.filter((p: any) => p.followUpStatus === status);
    }

    if (agentId) {
      filteredPromises = filteredPromises.filter((p: any) => p.agentId === agentId);
    }

    if (search) {
      const sLower = search.toLowerCase();
      filteredPromises = filteredPromises.filter((p: any) => 
        (p.customer && p.customer.fullName && p.customer.fullName.toLowerCase().includes(sLower)) ||
        (p.agent && p.agent.user && p.agent.user.name && p.agent.user.name.toLowerCase().includes(sLower)) ||
        (p.case && p.case.caseNumber && p.case.caseNumber.toLowerCase().includes(sLower))
      );
    }

    // Sort by promisedDate asc
    filteredPromises.sort((a: any, b: any) => (a.promisedDate || '').localeCompare(b.promisedDate || ''));

    return NextResponse.json({ success: true, data: filteredPromises });
  } catch (error: any) {
    console.error('GET /api/promises Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { caseId, customerId, promisedAmount, promisedDate, customerRemarks } = body;

    if (!caseId || !customerId || !promisedAmount || !promisedDate) {
      return NextResponse.json({ success: false, error: 'Missing required fields' }, { status: 400 });
    }

    const userRole = (session.user as any).role as Role;
    const userAgentId = (session.user as any).agentId as string | null;
    const activeAgentId = userRole === Role.COLLECTION_AGENT ? userAgentId : (body.agentId || null);

    if (!activeAgentId) {
      return NextResponse.json({ success: false, error: 'Agent profile missing' }, { status: 400 });
    }

    // Create PTP record in Firestore
    const newPromise = await createDoc('promises', {
      caseId,
      customerId,
      agentId: activeAgentId,
      promisedAmount: Number(promisedAmount),
      promisedDate: new Date(promisedDate).toISOString(),
      customerRemarks: customerRemarks || null,
      followUpStatus: PromiseStatus.PENDING,
    });

    // Update Case Status to PROMISE_TO_PAY
    await setDocById('cases', caseId, {
      status: CaseStatus.PROMISE_TO_PAY,
    });

    // Log PTP Activity in Case
    const formattedDate = new Date(promisedDate).toLocaleDateString();
    await createDoc('activities', {
      caseId,
      agentId: activeAgentId,
      type: 'PHONE_CALL',
      activityDate: new Date().toISOString(),
      outcome: 'Promise to Pay Committed',
      notes: `Debtor promised to pay LKR ${promisedAmount} on ${formattedDate}. Remarks: ${customerRemarks || 'None'}. Case moved to PROMISE_TO_PAY.`,
    });

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit Log
    await logAudit({
      userId: (session.user as any).id,
      action: 'CREATE_PROMISE_TO_PAY',
      module: 'PROMISES',
      recordId: newPromise.id,
      newValue: newPromise,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: newPromise }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/promises Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

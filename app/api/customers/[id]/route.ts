import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { getDocById, updateDocById, listDocs } from '@/lib/firestore-admin-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';
import { customerSchema } from '@/lib/validations';
import { Role } from '@/lib/types';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const role = (session.user as any).role;
    if (!checkPermission(role, 'customers', 'read')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const [
      customer,
      allCases,
      allPayments,
      allPromises,
      allNotes,
      allDocuments,
      allAgents,
      allUsers,
      allActivities
    ] = await Promise.all([
      getDocById('customers', id),
      listDocs('cases'),
      listDocs('payments'),
      listDocs('promises'),
      listDocs('notes'),
      listDocs('documents'),
      listDocs('agents'),
      listDocs('users'),
      listDocs('activities')
    ]);

    if (!customer) {
      return NextResponse.json({ success: false, error: 'Customer not found' }, { status: 404 });
    }

    const customerCases = allCases
      .filter((c: any) => c.customerId === id)
      .map((c: any) => {
        const agent = c.assignedAgentId ? allAgents.find((a: any) => a.id === c.assignedAgentId) : null;
        const user = agent ? allUsers.find((u: any) => u.id === agent.userId) : null;
        return {
          ...c,
          assignedAgent: agent ? { ...agent, user } : null
        };
      })
      .sort((a: any, b: any) => b.createdAt.localeCompare(a.createdAt));

    const customerPayments = allPayments
      .filter((p: any) => p.customerId === id)
      .map((p: any) => {
        const agent = p.agentId ? allAgents.find((a: any) => a.id === p.agentId) : null;
        const user = agent ? allUsers.find((u: any) => u.id === agent.userId) : null;
        return {
          ...p,
          agent: agent ? { ...agent, user } : null
        };
      })
      .sort((a: any, b: any) => b.paymentDate.localeCompare(a.paymentDate));

    const customerPromises = allPromises
      .filter((pr: any) => pr.customerId === id)
      .map((pr: any) => {
        const agent = pr.agentId ? allAgents.find((a: any) => a.id === pr.agentId) : null;
        const user = agent ? allUsers.find((u: any) => u.id === agent.userId) : null;
        return {
          ...pr,
          agent: agent ? { ...agent, user } : null
        };
      })
      .sort((a: any, b: any) => b.promisedDate.localeCompare(a.promisedDate));

    const customerNotes = allNotes
      .filter((n: any) => n.customerId === id)
      .map((n: any) => {
        const author = n.authorId ? allUsers.find((u: any) => u.id === n.authorId) : null;
        return {
          ...n,
          author
        };
      })
      .sort((a: any, b: any) => b.createdAt.localeCompare(a.createdAt));

    const customerDocuments = allDocuments
      .filter((d: any) => d.customerId === id)
      .map((d: any) => {
        const uploadedBy = d.uploadedById ? allUsers.find((u: any) => u.id === d.uploadedById) : null;
        return {
          ...d,
          uploadedBy
        };
      })
      .sort((a: any, b: any) => b.createdAt.localeCompare(a.createdAt));

    const caseIds = customerCases.map((c: any) => c.id);
    const customerActivities = allActivities
      .filter((act: any) => caseIds.includes(act.caseId))
      .map((act: any) => {
        const agent = act.agentId ? allAgents.find((a: any) => a.id === act.agentId) : null;
        const user = agent ? allUsers.find((u: any) => u.id === agent.userId) : null;
        const c = allCases.find((cs: any) => cs.id === act.caseId);
        return {
          ...act,
          agent: agent ? { ...agent, user } : null,
          case: c
        };
      })
      .sort((a: any, b: any) => b.activityDate.localeCompare(a.activityDate));

    return NextResponse.json({
      success: true,
      data: {
        ...customer,
        cases: customerCases,
        payments: customerPayments,
        promises: customerPromises,
        notes: customerNotes,
        documents: customerDocuments,
        activities: customerActivities,
      },
    });

  } catch (error: any) {
    console.error('GET Customer Details Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const executorId = (session.user as any).id;
    const role = (session.user as any).role;
    if (!checkPermission(role, 'customers', 'update')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validation = customerSchema.partial().safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Validation failed',
        details: validation.error.format(),
      }, { status: 400 });
    }

    const oldValue = await getDocById('customers', id);
    if (!oldValue) {
      return NextResponse.json({ success: false, error: 'Customer not found' }, { status: 404 });
    }

    const validatedData = validation.data;
    const updatedData = {
      ...validatedData,
      dueDate: validatedData.dueDate ? new Date(validatedData.dueDate) : undefined,
    };

    await updateDocById('customers', id, updatedData);
    const customer = await getDocById('customers', id);

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: executorId,
      action: 'UPDATE_CUSTOMER',
      module: 'CUSTOMER',
      recordId: customer.id,
      oldValue,
      newValue: customer,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: customer });

  } catch (error: any) {
    console.error('PUT Customer Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, getDocById, setDocById } from '@/lib/firestore-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';
import { caseUpdateSchema } from '@/lib/validations';
import { CaseStatus, Role } from '@/lib/types';
import { where } from 'firebase/firestore';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;

    const role = (session.user as any).role;
    if (!checkPermission(role, 'cases', 'read')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const cCase = await getDocById('cases', id);
    if (!cCase) {
      return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 });
    }

    const customers = await listDocs('customers');
    const agents = await listDocs('agents');
    const users = await listDocs('users');
    const payments = await listDocs('payments');
    const promises = await listDocs('promises');
    const activities = await listDocs('activities');
    const auditLogs = await listDocs('auditLogs');

    const customer = customers.find((c: any) => c.id === cCase.customerId);
    const agent = agents.find((a: any) => a.id === cCase.assignedAgentId);
    const agentUser = agent ? users.find((u: any) => u.id === agent.userId) : null;

    // Filter and map case payments
    const casePayments = payments
      .filter((p: any) => p.caseId === id)
      .map((p: any) => {
        const a = agents.find((ag: any) => ag.id === p.agentId);
        const au = a ? users.find((usr: any) => usr.id === a.userId) : null;
        return {
          ...p,
          agent: a ? { ...a, user: au ? { name: au.name } : null } : null
        };
      })
      .sort((a: any, b: any) => (b.paymentDate || '').localeCompare(a.paymentDate || ''));

    // Filter and map case promises
    const casePromises = promises
      .filter((p: any) => p.caseId === id)
      .map((p: any) => {
        const a = agents.find((ag: any) => ag.id === p.agentId);
        const au = a ? users.find((usr: any) => usr.id === a.userId) : null;
        return {
          ...p,
          agent: a ? { ...a, user: au ? { name: au.name } : null } : null
        };
      })
      .sort((a: any, b: any) => (b.promisedDate || '').localeCompare(a.promisedDate || ''));

    // Filter and map case activities
    const caseActivities = activities
      .filter((act: any) => act.caseId === id)
      .map((act: any) => {
        const a = agents.find((ag: any) => ag.id === act.agentId);
        const au = a ? users.find((usr: any) => usr.id === a.userId) : null;
        return {
          ...act,
          agent: a ? { ...a, user: au ? { name: au.name } : null } : null
        };
      })
      .sort((a: any, b: any) => (b.activityDate || '').localeCompare(a.activityDate || ''));

    // Filter audit logs
    const caseAuditLogs = auditLogs
      .filter((l: any) => l.recordId === id && l.module === 'CASE')
      .map((l: any) => {
        const u = users.find((usr: any) => usr.id === l.userId);
        return {
          ...l,
          user: u ? { name: u.name, email: u.email } : null
        };
      })
      .sort((a: any, b: any) => (b.timestamp || '').localeCompare(a.timestamp || ''));

    const fullCase = {
      ...cCase,
      customer,
      assignedAgent: agent ? {
        ...agent,
        user: agentUser ? { id: agentUser.id, name: agentUser.name, email: agentUser.email } : null
      } : null,
      payments: casePayments,
      promises: casePromises,
      activities: caseActivities,
      auditLogs: caseAuditLogs,
    };

    return NextResponse.json({ success: true, data: fullCase });
  } catch (error: any) {
    console.error('GET Case Detail Error:', error);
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

    const role = (session.user as any).role;
    if (!checkPermission(role, 'cases', 'update')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validation = caseUpdateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Validation failed',
        details: validation.error.format(),
      }, { status: 400 });
    }

    const oldValue = await getDocById('cases', id);
    if (!oldValue) {
      return NextResponse.json({ success: false, error: 'Case not found' }, { status: 404 });
    }

    const validatedData = validation.data;

    let closedAt = null;
    if (validatedData.status && [CaseStatus.CLOSED, CaseStatus.FULLY_PAID, CaseStatus.WRITTEN_OFF].includes(validatedData.status as any)) {
      closedAt = new Date().toISOString();
    }

    const updateData: any = {};
    if (validatedData.assignedAgentId !== undefined) updateData.assignedAgentId = validatedData.assignedAgentId;
    if (validatedData.status !== undefined) {
      updateData.status = validatedData.status;
      updateData.closedAt = closedAt;
    }
    if (validatedData.priority !== undefined) updateData.priority = validatedData.priority;
    if (validatedData.escalationReason !== undefined) updateData.escalationReason = validatedData.escalationReason;

    await setDocById('cases', id, updateData);

    const updatedValue = { ...oldValue, ...updateData };

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: (session.user as any).id,
      action: 'UPDATE_CASE',
      module: 'CASE',
      recordId: id,
      oldValue,
      newValue: updatedValue,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: updatedValue });

  } catch (error: any) {
    console.error('PUT Case Update Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

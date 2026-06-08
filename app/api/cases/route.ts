import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc, getDocById } from '@/lib/firestore-admin-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';
import { caseCreateSchema } from '@/lib/validations';
import { CaseStatus, Priority } from '@/lib/types';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const role = (session.user as any).role;
    if (!checkPermission(role, 'cases', 'read')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const status = searchParams.get('status') as CaseStatus | null;
    const priority = searchParams.get('priority') as Priority | null;
    const assignedAgentId = searchParams.get('assignedAgentId') || '';

    const page = Math.max(1, Number(searchParams.get('page') || '1'));
    const limit = Math.max(1, Math.min(100, Number(searchParams.get('limit') || '50')));
    const skip = (page - 1) * limit;

    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc';

    const cases = await listDocs('cases');
    const customers = await listDocs('customers');
    const agents = await listDocs('agents');
    const users = await listDocs('users');

    let filteredCases = cases.map((c: any) => {
      const customer = customers.find((cust: any) => cust.id === c.customerId);
      const agent = agents.find((a: any) => a.id === c.assignedAgentId);
      const agentUser = agent ? users.find((u: any) => u.id === agent.userId) : null;

      return {
        ...c,
        customer,
        assignedAgent: agent ? {
          ...agent,
          user: agentUser ? {
            id: agentUser.id,
            name: agentUser.name,
            email: agentUser.email
          } : null
        } : null
      };
    });

    // Apply filters
    if (status) {
      filteredCases = filteredCases.filter((c: any) => c.status === status);
    }
    if (priority) {
      filteredCases = filteredCases.filter((c: any) => c.priority === priority);
    }
    if (assignedAgentId) {
      filteredCases = filteredCases.filter((c: any) => c.assignedAgentId === assignedAgentId);
    }
    if (search) {
      const sLower = search.toLowerCase();
      filteredCases = filteredCases.filter((c: any) => 
        (c.caseNumber && c.caseNumber.toLowerCase().includes(sLower)) ||
        (c.customer && c.customer.fullName && c.customer.fullName.toLowerCase().includes(sLower)) ||
        (c.customer && c.customer.customerId && c.customer.customerId.toLowerCase().includes(sLower))
      );
    }

    const total = filteredCases.length;

    // Apply sorting
    filteredCases.sort((a: any, b: any) => {
      const valA = a[sortBy] || '';
      const valB = b[sortBy] || '';
      if (sortOrder === 'asc') {
        return typeof valA === 'string' ? valA.localeCompare(valB) : valA - valB;
      } else {
        return typeof valB === 'string' ? valB.localeCompare(valA) : valB - valA;
      }
    });

    // Apply pagination
    const paginatedCases = filteredCases.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: {
        cases: paginatedCases,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      },
    });

  } catch (error: any) {
    console.error('GET Cases API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const executorId = (session.user as any).id;
    const role = (session.user as any).role;
    if (!checkPermission(role, 'cases', 'create')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const validation = caseCreateSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Validation failed',
        details: validation.error.format(),
      }, { status: 400 });
    }

    const validatedData = validation.data;

    // Check if customer exists
    const customer = await getDocById('customers', validatedData.customerId);
    if (!customer) {
      return NextResponse.json({ success: false, error: 'Customer not found' }, { status: 400 });
    }

    // Auto-generate Case Number
    const caseNumber = `CASE-${Date.now().toString().slice(-6)}`;

    const cCase = await createDoc('cases', {
      caseNumber,
      customerId: validatedData.customerId,
      assignedAgentId: validatedData.assignedAgentId || null,
      status: validatedData.assignedAgentId ? CaseStatus.ASSIGNED : CaseStatus.NEW,
      priority: validatedData.priority,
      closedAt: null,
      escalationReason: null,
    });

    // Create a note if notes are provided
    if (validatedData.notes) {
      await createDoc('notes', {
        customerId: validatedData.customerId,
        content: `Case created with initial notes: ${validatedData.notes}`,
        authorId: executorId,
      });
    }

    const agent = cCase.assignedAgentId ? await getDocById('agents', cCase.assignedAgentId) : null;
    const agentUser = agent ? await getDocById('users', agent.userId) : null;
    
    const fullCase = {
      ...cCase,
      customer,
      assignedAgent: agent ? {
        ...agent,
        user: agentUser ? {
          id: agentUser.id,
          name: agentUser.name,
          email: agentUser.email
        } : null
      } : null
    };

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: executorId,
      action: 'CREATE_CASE',
      module: 'CASE',
      recordId: cCase.id,
      newValue: fullCase,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: fullCase }, { status: 201 });

  } catch (error: any) {
    console.error('POST Case API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, createDoc } from '@/lib/firestore-admin-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';
import { customerSchema } from '@/lib/validations';
import { RiskCategory } from '@/lib/types';

// GET all customers with filters
export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const role = (session.user as any).role;
    if (!checkPermission(role, 'customers', 'read')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get('search') || '';
    const riskCategory = searchParams.get('riskCategory') as RiskCategory | null;
    const minBalance = searchParams.get('minBalance') ? Number(searchParams.get('minBalance')) : undefined;
    const maxBalance = searchParams.get('maxBalance') ? Number(searchParams.get('maxBalance')) : undefined;
    
    const page = Math.max(1, Number(searchParams.get('page') || '1'));
    const limit = Math.max(1, Math.min(100, Number(searchParams.get('limit') || '20')));
    const skip = (page - 1) * limit;

    const sortBy = searchParams.get('sortBy') || 'createdAt';
    const sortOrder = (searchParams.get('sortOrder') || 'desc') as 'asc' | 'desc';

    const customers = await listDocs('customers');

    let filtered = [...customers];

    if (search) {
      const s = search.toLowerCase();
      filtered = filtered.filter((c: any) =>
        (c.fullName && c.fullName.toLowerCase().includes(s)) ||
        (c.customerId && c.customerId.toLowerCase().includes(s)) ||
        (c.nicPassport && c.nicPassport.toLowerCase().includes(s)) ||
        (c.accountNumber && c.accountNumber.toLowerCase().includes(s))
      );
    }

    if (riskCategory) {
      filtered = filtered.filter((c: any) => c.riskCategory === riskCategory);
    }

    if (minBalance !== undefined) {
      filtered = filtered.filter((c: any) => Number(c.outstandingBalance || 0) >= minBalance);
    }

    if (maxBalance !== undefined) {
      filtered = filtered.filter((c: any) => Number(c.outstandingBalance || 0) <= maxBalance);
    }

    // Sort
    filtered.sort((a: any, b: any) => {
      const valA = a[sortBy] ?? '';
      const valB = b[sortBy] ?? '';
      let comp = 0;
      if (typeof valA === 'string' && typeof valB === 'string') {
        comp = valA.localeCompare(valB);
      } else {
        comp = valA < valB ? -1 : valA > valB ? 1 : 0;
      }
      return sortOrder === 'desc' ? -comp : comp;
    });

    const total = filtered.length;
    const paginated = filtered.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: {
        customers: paginated,
        pagination: {
          total,
          page,
          limit,
          pages: Math.ceil(total / limit),
        },
      },
    });

  } catch (error: any) {
    console.error('GET Customers API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST create customer
export async function POST(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const executorId = (session.user as any).id;
    const role = (session.user as any).role;
    if (!checkPermission(role, 'customers', 'create')) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    
    // Validate with Zod
    const validation = customerSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json({
        success: false,
        error: 'Validation failed',
        details: validation.error.format(),
      }, { status: 400 });
    }

    const validatedData = validation.data;

    // Check unique customerId, nicPassport, accountNumber
    const allCustomers = await listDocs('customers');
    const existingCust = allCustomers.find((c: any) =>
      c.customerId === validatedData.customerId ||
      c.nicPassport === validatedData.nicPassport ||
      c.accountNumber === validatedData.accountNumber
    );

    if (existingCust) {
      return NextResponse.json({
        success: false,
        error: 'Customer ID, NIC/Passport, or Account Number already exists.',
      }, { status: 400 });
    }

    const customer = await createDoc('customers', {
      customerId: validatedData.customerId || `CUST-${Date.now()}`,
      fullName: validatedData.fullName,
      nicPassport: validatedData.nicPassport,
      address: validatedData.address,
      contactNumbers: validatedData.contactNumbers,
      email: validatedData.email,
      accountNumber: validatedData.accountNumber,
      outstandingBalance: validatedData.outstandingBalance,
      dueDate: new Date(validatedData.dueDate),
      riskCategory: validatedData.riskCategory,
    });

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: executorId,
      action: 'CREATE_CUSTOMER',
      module: 'CUSTOMER',
      recordId: customer.id,
      newValue: customer,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: customer }, { status: 201 });

  } catch (error: any) {
    console.error('POST Customer API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

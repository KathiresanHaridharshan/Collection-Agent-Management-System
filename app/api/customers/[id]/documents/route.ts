import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { createDoc } from '@/lib/firestore-admin-helpers';
import { checkPermission } from '@/lib/rbac';
import { logAudit, getRequestMeta } from '@/lib/audit';
import * as fs from 'fs/promises';
import * as path from 'path';
import { randomUUID } from 'crypto';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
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

    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    
    if (!file) {
      return NextResponse.json({ success: false, error: 'No file uploaded' }, { status: 400 });
    }

    // Validate size (Max 10MB)
    const MAX_SIZE = 10 * 1024 * 1024; // 10MB
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ success: false, error: 'File size exceeds 10MB limit' }, { status: 400 });
    }

    // Validate types
    const allowedExtensions = ['.jpg', '.jpeg', '.png', '.pdf'];
    const fileExt = path.extname(file.name).toLowerCase();
    if (!allowedExtensions.includes(fileExt)) {
      return NextResponse.json({ success: false, error: 'Accepted file types: JPG, PNG, PDF' }, { status: 400 });
    }

    // Prepare upload directory
    const uploadDir = path.join(process.cwd(), 'public', 'uploads');
    await fs.mkdir(uploadDir, { recursive: true });

    // Generate unique UUID filename
    const uuidFilename = `${randomUUID()}${fileExt}`;
    const filePath = path.join(uploadDir, uuidFilename);

    // Save file buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.writeFile(filePath, buffer);

    const fileUrl = `/uploads/${uuidFilename}`;

    // Create document record in database
    const document = await createDoc('documents', {
      customerId: id,
      fileName: file.name,
      fileUrl,
      fileType: fileExt.substring(1), // remove dot
      uploadedById: executorId,
    });

    // Write to AuditLog
    const { ipAddress, userAgent } = getRequestMeta(req);
    await logAudit({
      userId: executorId,
      action: 'UPLOAD_DOCUMENT',
      module: 'CUSTOMER',
      recordId: id,
      newValue: document,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: document }, { status: 201 });

  } catch (error: any) {
    console.error('Document Upload API Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

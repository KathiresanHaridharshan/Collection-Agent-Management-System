import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { listDocs, getDocById, createDoc, updateDocById } from '@/lib/firestore-admin-helpers';
import { Role, NotificationType, DeliveryChannel } from '@/lib/types';
import nodemailer from 'nodemailer';
import { logAudit, getRequestMeta } from '@/lib/audit';

// Optional mock mailer configuration
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.ethereal.email',
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER || 'mock-user@cams.local',
    pass: process.env.SMTP_PASS || 'mock-pass',
  },
});

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;

    const allNotifs = await listDocs('notifications');
    const notifications = allNotifs.filter((n: any) => n.userId === userId);
    
    // Sort by createdAt desc
    notifications.sort((a: any, b: any) => {
      const dateA = a.createdAt || '';
      const dateB = b.createdAt || '';
      return dateB.localeCompare(dateA);
    });

    const sliced = notifications.slice(0, 20);

    return NextResponse.json({ success: true, data: sliced });
  } catch (error: any) {
    console.error('GET /api/notifications Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const userId = (session.user as any).id;
    const body = await request.json();
    const { id } = body; // Optional specific notification ID. If omitted, mark all as read.

    if (id) {
      await updateDocById('notifications', id, { isRead: true });
    } else {
      const allNotifs = await listDocs('notifications');
      const userUnreadNotifs = allNotifs.filter((n: any) => n.userId === userId && !n.isRead);
      await Promise.all(
        userUnreadNotifs.map((n: any) => updateDocById('notifications', n.id, { isRead: true }))
      );
    }

    return NextResponse.json({ success: true, message: 'Notifications marked as read' });
  } catch (error: any) {
    console.error('PUT /api/notifications Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// POST endpoint to trigger / simulate custom notifications (e.g. from admin panel or automated rules)
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { targetUserId, type, title, message, channel } = body;

    if (!targetUserId || !type || !title || !message || !channel) {
      return NextResponse.json({ success: false, error: 'Missing required parameters' }, { status: 400 });
    }

    // Find the target user to get contact info
    const targetUser = await getDocById('users', targetUserId);

    if (!targetUser) {
      return NextResponse.json({ success: false, error: 'Target user not found' }, { status: 404 });
    }

    // 1. Create database notification record
    const notification = await createDoc('notifications', {
      userId: targetUserId,
      type: type as NotificationType,
      title,
      message,
      channel: channel as DeliveryChannel,
      deliveryStatus: 'PENDING',
      isRead: false,
    });

    let deliveryStatusResult = 'SUCCESS';

    // 2. Dispatch simulated Delivery Channels
    if (channel === 'EMAIL') {
      try {
        console.log(`[SMTP EMAIL GATEWAY] Attempting send to ${targetUser.email}: Subject="${title}" Msg="${message}"`);
        // We attempt email delivery. If mock credentials are present or failing, we catch and log
        await transporter.sendMail({
          from: '"CAMS Alerts" <alerts@cams.local>',
          to: targetUser.email,
          subject: title,
          text: message,
          html: `<div style="font-family:sans-serif;padding:20px;color:#1e293b;">
                  <h2 style="color:#2563eb;">${title}</h2>
                  <p>${message}</p>
                  <hr style="border-color:#e2e8f0;"/>
                  <span style="font-size:10px;color:#94a3b8;">Automated recovery alert from Collection Agent Management System (CAMS).</span>
                 </div>`,
        });
      } catch (err: any) {
        console.warn('[SMTP EMAIL GATEWAY] SMTP server skipped or offline. Marking success as console fallback.', err.message);
      }
    } else if (channel === 'SMS') {
      // Mock SMS Gateway API dispatch
      const mockPhoneNumber = '+94 77 123 4567'; // Default Sri Lankan mock number
      console.log(`[TWILIO SMS GATEWAY MOCK] Dispatching SMS to ${targetUser.name} (${mockPhoneNumber}): "${message}"`);
    } else {
      console.log(`[PUSH NOTIFICATION MOCK] Pushing to user session: "${message}"`);
    }

    // 3. Update status in db
    await updateDocById('notifications', notification.id, {
      deliveryStatus: deliveryStatusResult,
    });

    const updatedNotification = await getDocById('notifications', notification.id);

    const { ipAddress, userAgent } = getRequestMeta(request);

    // Audit log notification dispatch
    await logAudit({
      userId: (session.user as any).id,
      action: `DISPATCH_NOTIFICATION_${channel}`,
      module: 'NOTIFICATIONS',
      recordId: updatedNotification.id,
      newValue: updatedNotification,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({ success: true, data: updatedNotification }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/notifications Error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

import { PrismaClient, Role, AgentStatus, RiskCategory, CaseStatus, Priority, ActivityType, PaymentMethod, PromiseStatus, RouteStatus, NotificationType, DeliveryChannel } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Clearing database...');
  // Delete in reverse order of dependencies
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.route.deleteMany();
  await prisma.promiseToPay.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.activity.deleteMany();
  await prisma.collectionCase.deleteMany();
  await prisma.note.deleteMany();
  await prisma.document.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.agent.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  console.log('Generating users...');
  const salt = bcrypt.genSaltSync(12);
  const commonPasswordHash = bcrypt.hashSync('Admin@123', salt);

  // 1 Administrator
  const adminUser = await prisma.user.create({
    data: {
      name: 'Anura Kumara',
      email: 'admin@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.ADMINISTRATOR,
      isActive: true,
    },
  });

  // 2 Collection Managers
  const manager1 = await prisma.user.create({
    data: {
      name: 'Rangana Herath',
      email: 'manager1@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.COLLECTION_MANAGER,
      isActive: true,
    },
  });
  const manager2 = await prisma.user.create({
    data: {
      name: 'Dilruwan Perera',
      email: 'manager2@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.COLLECTION_MANAGER,
      isActive: true,
    },
  });

  // 3 Supervisors
  const supervisorUser1 = await prisma.user.create({
    data: {
      name: 'Mahela Jayawardene',
      email: 'supervisor1@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.SUPERVISOR,
      isActive: true,
    },
  });
  const supervisorUser2 = await prisma.user.create({
    data: {
      name: 'Kumar Sangakkara',
      email: 'supervisor2@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.SUPERVISOR,
      isActive: true,
    },
  });
  const supervisorUser3 = await prisma.user.create({
    data: {
      name: 'Lasith Malinga',
      email: 'supervisor3@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.SUPERVISOR,
      isActive: true,
    },
  });

  // 1 Finance Officer
  const financeUser = await prisma.user.create({
    data: {
      name: 'Angelo Mathews',
      email: 'finance@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.FINANCE_OFFICER,
      isActive: true,
    },
  });

  // 1 Auditor
  const auditorUser = await prisma.user.create({
    data: {
      name: 'Ajantha Mendis',
      email: 'auditor@cams.local',
      passwordHash: commonPasswordHash,
      role: Role.AUDITOR,
      isActive: true,
    },
  });

  // Create Agents (which also need Agent profiles)
  // Let's create Agent supervisor profiles first
  const supervisorAgent1 = await prisma.agent.create({
    data: {
      userId: supervisorUser1.id,
      agentCode: 'SUP001',
      assignedRegion: 'Western Province',
      teamName: 'Colombo Lions',
      status: AgentStatus.ACTIVE,
      collectionTarget: 5000000.00,
    },
  });

  const supervisorAgent2 = await prisma.agent.create({
    data: {
      userId: supervisorUser2.id,
      agentCode: 'SUP002',
      assignedRegion: 'Central Province',
      teamName: 'Kandy Kings',
      status: AgentStatus.ACTIVE,
      collectionTarget: 4500000.00,
    },
  });

  const supervisorAgent3 = await prisma.agent.create({
    data: {
      userId: supervisorUser3.id,
      agentCode: 'SUP003',
      assignedRegion: 'Southern Province',
      teamName: 'Galle Gladiators',
      status: AgentStatus.ACTIVE,
      collectionTarget: 4000000.00,
    },
  });

  // 10 Collection Agents
  const agentNames = [
    { name: 'Wanindu Hasaranga', region: 'Western Province', team: 'Colombo Lions', sup: supervisorAgent1.id, code: 'AGT001' },
    { name: 'Charith Asalanka', region: 'Western Province', team: 'Colombo Lions', sup: supervisorAgent1.id, code: 'AGT002' },
    { name: 'Pathum Nissanka', region: 'Western Province', team: 'Colombo Lions', sup: supervisorAgent1.id, code: 'AGT003' },
    { name: 'Kusal Mendis', region: 'Central Province', team: 'Kandy Kings', sup: supervisorAgent2.id, code: 'AGT004' },
    { name: 'Dinesh Chandimal', region: 'Central Province', team: 'Kandy Kings', sup: supervisorAgent2.id, code: 'AGT005' },
    { name: 'Dasun Shanaka', region: 'Central Province', team: 'Kandy Kings', sup: supervisorAgent2.id, code: 'AGT006' },
    { name: 'Kamindu Mendis', region: 'Southern Province', team: 'Galle Gladiators', sup: supervisorAgent3.id, code: 'AGT007' },
    { name: 'Matheesha Pathirana', region: 'Southern Province', team: 'Galle Gladiators', sup: supervisorAgent3.id, code: 'AGT008' },
    { name: 'Maheesh Theekshana', region: 'Southern Province', team: 'Galle Gladiators', sup: supervisorAgent3.id, code: 'AGT009' },
    { name: 'Dunith Wellalage', region: 'Southern Province', team: 'Galle Gladiators', sup: supervisorAgent3.id, code: 'AGT010' },
  ];

  const agents: any[] = [];
  for (let i = 0; i < agentNames.length; i++) {
    const a = agentNames[i];
    const u = await prisma.user.create({
      data: {
        name: a.name,
        email: `agent${i + 1}@cams.local`,
        passwordHash: commonPasswordHash,
        role: Role.COLLECTION_AGENT,
        isActive: true,
      },
    });

    const agentProfile = await prisma.agent.create({
      data: {
        userId: u.id,
        agentCode: a.code,
        assignedRegion: a.region,
        teamName: a.team,
        supervisorId: a.sup,
        status: AgentStatus.ACTIVE,
        collectionTarget: 1500000.00,
      },
    });
    agents.push(agentProfile);
  }

  console.log('Generating customers...');
  const firstNames = ['Sunil', 'Nimal', 'Kamal', 'Samantha', 'Ruwan', 'Priyantha', 'Maithri', 'Mahinda', 'Gotabaya', 'Ranil', 'Sajith', 'Roshan', 'Dhammika', 'Kolitha', 'Arjuna', 'Sanath', 'Tilak', 'Jayantha', 'Upul', 'Chandana', 'Ravi', 'Bandula', 'Susanthika', 'Damayanthi', 'Niroshan', 'Nimali', 'Shiranthi', 'Pushpa', 'Chandra', 'Renuka'];
  const lastNames = ['Silva', 'Perera', 'Fernando', 'Mendis', 'Jayasinghe', 'Gunawardena', 'Rajapaksa', 'Wickremasinghe', 'Premadasa', 'Jayasuriya', 'Ranatunga', 'Sangakkara', 'Jayawardene', 'Karunaratne', 'Herath', 'Lokuge', 'de Alwis', 'Senanayake', 'Athulathmudali', 'Dissanayake'];
  const riskCategories = [RiskCategory.LOW, RiskCategory.MEDIUM, RiskCategory.HIGH, RiskCategory.CRITICAL];
  
  const customers: any[] = [];
  for (let i = 1; i <= 50; i++) {
    const fn = firstNames[Math.floor(Math.random() * firstNames.length)];
    const ln = lastNames[Math.floor(Math.random() * lastNames.length)];
    const fullName = `${fn} ${ln}`;
    const nicNumber = `${1980 + Math.floor(Math.random() * 25)}${String(10000000 + Math.floor(Math.random() * 89999999))}`;
    const contactNumbers = [
      { type: 'Mobile', number: `+9477${Math.floor(1000000 + Math.random() * 8999999)}` },
      { type: 'Home', number: `+94112${Math.floor(100000 + Math.random() * 899999)}` }
    ];
    const outstandingBalance = (10000 + Math.random() * 4990000); // LKR 10,000 to 5,000,000
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (Math.floor(Math.random() * 60) - 30)); // Due date in past or future

    const customer = await prisma.customer.create({
      data: {
        customerId: `CUST-${1000 + i}`,
        fullName,
        nicPassport: nicNumber,
        address: `No. ${Math.floor(Math.random() * 150) + 1}, Galle Road, Colombo 0${Math.floor(Math.random() * 9) + 1}, Sri Lanka`,
        contactNumbers: contactNumbers,
        email: `${fn.toLowerCase()}.${ln.toLowerCase()}@example.com`,
        accountNumber: `ACC-${500000 + i}`,
        outstandingBalance: outstandingBalance,
        dueDate: dueDate,
        riskCategory: riskCategories[Math.floor(Math.random() * riskCategories.length)],
      },
    });
    customers.push(customer);
  }

  console.log('Generating collection cases...');
  const caseStatuses = [
    CaseStatus.NEW, CaseStatus.ASSIGNED, CaseStatus.IN_PROGRESS,
    CaseStatus.FOLLOW_UP_REQUIRED, CaseStatus.PROMISE_TO_PAY,
    CaseStatus.PARTIAL_PAYMENT_RECEIVED, CaseStatus.FULLY_PAID,
    CaseStatus.ESCALATED, CaseStatus.CLOSED, CaseStatus.WRITTEN_OFF
  ];
  const priorities = [Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.URGENT];

  const cases: any[] = [];
  for (let i = 0; i < 80; i++) {
    const customer = customers[i % customers.length];
    const agent = agents[i % agents.length];
    const status = caseStatuses[i % caseStatuses.length];
    const priority = priorities[i % priorities.length];

    let escalationReason: string | null = null;
    if (status === CaseStatus.ESCALATED) {
      escalationReason = 'Customer refuses to pay and is threatening legal action.';
    }

    const cCase = await prisma.collectionCase.create({
      data: {
        caseNumber: `CASE-${2000 + i}`,
        customerId: customer.id,
        assignedAgentId: status === CaseStatus.NEW ? null : agent.id,
        status: status,
        priority: priority,
        escalationReason: escalationReason,
        closedAt: (status === CaseStatus.CLOSED || status === CaseStatus.FULLY_PAID || status === CaseStatus.WRITTEN_OFF) ? new Date() : null,
      },
    });
    cases.push(cCase);
  }

  console.log('Generating notes and documents for customers...');
  for (let i = 0; i < 15; i++) {
    const cust = customers[i % customers.length];
    await prisma.note.create({
      data: {
        customerId: cust.id,
        content: `Initial screening completed. Risk category set based on balance age. Contact details verified.`,
        authorId: adminUser.id,
      },
    });

    await prisma.document.create({
      data: {
        customerId: cust.id,
        fileName: `NIC_Copy_${cust.customerId}.pdf`,
        fileUrl: `/uploads/docs/nic_${cust.customerId}.pdf`,
        fileType: 'pdf',
        uploadedById: adminUser.id,
      },
    });
  }

  console.log('Generating activities...');
  const activityTypes = [ActivityType.PHONE_CALL, ActivityType.FIELD_VISIT, ActivityType.EMAIL, ActivityType.SMS];
  const callOutcomes = ['Contacted', 'No Answer', 'Busy', 'Payment Promised', 'Refused'];
  const visitOutcomes = ['Met Customer', 'Door Locked', 'Address Incorrect', 'Payment Collected'];
  const emailSMSOutcomes = ['Delivered', 'Sent', 'Failed'];

  const activities: any[] = [];
  for (let i = 0; i < 200; i++) {
    const cCase = cases[i % cases.length];
    if (!cCase.assignedAgentId) continue;
    const type = activityTypes[i % activityTypes.length];
    
    let outcome = '';
    let callDuration = null;
    let gpsLocation = null;
    let images = null;
    let emailContent = null;
    let deliveryStatus = 'Delivered';

    if (type === ActivityType.PHONE_CALL) {
      outcome = callOutcomes[Math.floor(Math.random() * callOutcomes.length)];
      callDuration = Math.floor(Math.random() * 300) + 10; // 10 to 310 seconds
    } else if (type === ActivityType.FIELD_VISIT) {
      outcome = visitOutcomes[Math.floor(Math.random() * visitOutcomes.length)];
      gpsLocation = { lat: 6.9271 + (Math.random() * 0.05 - 0.025), lng: 79.8612 + (Math.random() * 0.05 - 0.025) }; // Colombo coordinates
      images = ['/uploads/visits/visit_photo_1.jpg', '/uploads/visits/visit_photo_2.jpg'];
    } else if (type === ActivityType.EMAIL) {
      outcome = emailSMSOutcomes[Math.floor(Math.random() * emailSMSOutcomes.length)];
      emailContent = `Dear Customer, This is a reminder regarding your outstanding balance on Account ${cCase.customerId}. Please settle it immediately.`;
    } else if (type === ActivityType.SMS) {
      outcome = emailSMSOutcomes[Math.floor(Math.random() * emailSMSOutcomes.length)];
    }

    const activity = await prisma.activity.create({
      data: {
        caseId: cCase.id,
        agentId: cCase.assignedAgentId,
        type: type,
        activityDate: new Date(Date.now() - Math.floor(Math.random() * 10) * 24 * 60 * 60 * 1000), // Mix of dates in last 10 days
        outcome: outcome,
        notes: `Standard follow up action executed. Outcome was: ${outcome}`,
        callDuration: callDuration,
        gpsLocation: gpsLocation as any,
        images: images as any,
        emailContent: emailContent,
        deliveryStatus: deliveryStatus,
      },
    });
    activities.push(activity);
  }

  console.log('Generating payments...');
  const paymentMethods = [PaymentMethod.CASH, PaymentMethod.BANK_TRANSFER, PaymentMethod.ONLINE_PAYMENT, PaymentMethod.MOBILE_WALLET, PaymentMethod.CHEQUE];
  const payments: any[] = [];
  for (let i = 0; i < 30; i++) {
    const cCase = cases[Math.floor(Math.random() * cases.length)];
    if (!cCase.assignedAgentId) continue;
    const amount = (5000 + Math.random() * 95000); // LKR 5000 to 100,000
    const method = paymentMethods[i % paymentMethods.length];
    const isVerified = i % 4 !== 0; // 75% verified

    const payment = await prisma.payment.create({
      data: {
        receiptNumber: `RCPT-${5000 + i}`,
        caseId: cCase.id,
        customerId: cCase.customerId,
        agentId: cCase.assignedAgentId,
        amount: amount,
        paymentDate: new Date(Date.now() - Math.floor(Math.random() * 5) * 24 * 60 * 60 * 1000),
        method: method,
        receiptImageUrl: `/uploads/receipts/receipt_${5000 + i}.jpg`,
        isVerified: isVerified,
        verifiedById: isVerified ? financeUser.id : null,
        verifiedAt: isVerified ? new Date() : null,
        acknowledgementSent: isVerified,
      },
    });
    payments.push(payment);
  }

  console.log('Generating promises to pay...');
  const promiseStatuses = [PromiseStatus.PENDING, PromiseStatus.KEPT, PromiseStatus.BROKEN, PromiseStatus.PARTIAL];
  const promises: any[] = [];
  for (let i = 0; i < 20; i++) {
    const cCase = cases[Math.floor(Math.random() * cases.length)];
    if (!cCase.assignedAgentId) continue;
    const amount = (10000 + Math.random() * 190000);
    const date = new Date();
    date.setDate(date.getDate() + (Math.floor(Math.random() * 15) - 5)); // Past or future promise date

    const ptp = await prisma.promiseToPay.create({
      data: {
        caseId: cCase.id,
        customerId: cCase.customerId,
        agentId: cCase.assignedAgentId,
        promisedAmount: amount,
        promisedDate: date,
        customerRemarks: 'Promised to pay before next weekend after getting salary.',
        followUpStatus: promiseStatuses[i % promiseStatuses.length],
      },
    });
    promises.push(ptp);
  }

  console.log('Generating routes...');
  const routeStatuses = [RouteStatus.PLANNED, RouteStatus.IN_PROGRESS, RouteStatus.COMPLETED];
  const routes: any[] = [];
  for (let i = 0; i < 10; i++) {
    const agent = agents[i % agents.length];
    const routeDate = new Date();
    routeDate.setDate(routeDate.getDate() + (i - 5)); // past and future routes
    const status = routeStatuses[i % routeStatuses.length];

    const plannedStops = [
      { order: 1, customerName: 'Silva G.P.', address: 'No 12, Galle Road, Colombo', status: 'COMPLETED' },
      { order: 2, customerName: 'Perera A.L.', address: 'No 54, Flower Road, Colombo', status: status === RouteStatus.COMPLETED ? 'COMPLETED' : 'PENDING' },
      { order: 3, customerName: 'Fernando M.S.', address: 'No 99, Duplication Road, Colombo', status: 'PENDING' }
    ];

    const actualPath = status !== RouteStatus.PLANNED ? [
      { lat: 6.9271, lng: 79.8612 },
      { lat: 6.9312, lng: 79.8588 },
      { lat: 6.9250, lng: 79.8633 }
    ] : null;

    const route = await prisma.route.create({
      data: {
        agentId: agent.id,
        date: routeDate,
        plannedStops: plannedStops,
        actualPath: actualPath as any,
        startTime: status !== RouteStatus.PLANNED ? new Date() : null,
        endTime: status === RouteStatus.COMPLETED ? new Date() : null,
        totalDistance: status !== RouteStatus.PLANNED ? 12.5 : null,
        status: status,
      },
    });
    routes.push(route);
  }

  console.log('Generating notifications...');
  const notifTypes = [
    NotificationType.NEW_ASSIGNMENT, NotificationType.FOLLOW_UP_REMINDER,
    NotificationType.PAYMENT_DUE, NotificationType.ESCALATION_ALERT,
    NotificationType.TARGET_ACHIEVEMENT
  ];
  for (let i = 0; i < 15; i++) {
    const user = supervisorUser1;
    const type = notifTypes[i % notifTypes.length];
    await prisma.notification.create({
      data: {
        userId: user.id,
        type: type,
        title: `Notification: ${type.replace('_', ' ')}`,
        message: `This is a simulated system notification of type ${type} triggered for your attention.`,
        isRead: i % 3 === 0,
        channel: DeliveryChannel.PUSH,
        deliveryStatus: 'Delivered',
      },
    });
  }

  console.log('Generating audit logs...');
  const auditActions = ['USER_LOGIN', 'USER_LOGOUT', 'CASE_ASSIGNED', 'PAYMENT_RECORDED', 'CASE_ESCALATED', 'CUSTOMER_UPDATED'];
  const auditModules = ['AUTH', 'AUTH', 'CASE', 'PAYMENT', 'CASE', 'CUSTOMER'];
  
  for (let i = 0; i < 30; i++) {
    const actionIndex = i % auditActions.length;
    await prisma.auditLog.create({
      data: {
        userId: adminUser.id,
        action: auditActions[actionIndex],
        module: auditModules[actionIndex],
        recordId: `REC-${1000 + i}`,
        oldValue: { status: 'OLD_VALUE' },
        newValue: { status: 'NEW_VALUE' },
        ipAddress: '127.0.0.1',
        userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
  }

  console.log('Database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { db, riskRegister, users, intendedUse, settings, testCases, releases, disclaimersIFU } from '../server/db/index.ts';

async function seedDatabase() {
  console.log('🌱 Seeding database with Heeko QMS data...');
  
  try {
    // Create admin user
    const [adminUser] = await db.insert(users).values({
      email: 'admin@heeko.com',
      firstName: 'QMS',
      lastName: 'Admin',
      role: 'admin'
    }).returning();
    
    console.log('✅ Created admin user');
    
    // Create Heeko intended use
    await db.insert(intendedUse).values({
      title: 'Heeko – Intended Use Statement',
      body: `Heeko is a wellness & health tracking software ('AI Health Journal'). It lets users collect and review information related to sleep, stress, digestion, activity and lifestyle, and generates summaries to facilitate discussion with a healthcare professional. 

Heeko is designed for:
- Personal health monitoring and awareness
- Facilitating discussions with healthcare professionals
- Tracking wellness trends over time
- Supporting lifestyle improvement goals

Heeko does NOT:
- Provide medical diagnosis or treatment recommendations
- Replace professional medical advice
- Monitor emergency or acute medical conditions
- Provide prescription recommendations

In case of severe or persistent symptoms, users must consult a healthcare professional or call emergency services (15/112).`,
      version: 'v1.0',
      approvedBy: adminUser.id,
      approvedAt: new Date()
    });
    
    console.log('✅ Created Heeko intended use statement');
    
    // Create initial settings
    await db.insert(settings).values({
      companyName: 'Heeko SAS',
      companyAddress: 'Paris, France',
      ceSignerName: 'CEO',
      ceSignerTitle: 'Chief Executive Officer',
      emergencyNumbers: '15/112',
      ceReadinessChecklist: {
        intendedUseApproved: true,
        riskAnalysisCompleted: false,
        ifuDisclaimersLive: false,
        vvEvidenceAttached: false,
        pmsCadenceRunning: false,
        gdprConsentScc: false
      }
    });
    
    console.log('✅ Created initial settings');
    
    // Create sample risks specific to Heeko
    const risks = [
      {
        title: 'AI Health Advice Misinterpretation',
        hazard: 'AI-generated health insights',
        situation: 'Users may misinterpret AI summaries as medical advice',
        harm: 'Delayed or inappropriate medical care',
        severity: 'S4',
        probability: 'P3',
        initialScore: 12,
        mitigations: 'Clear disclaimers, prompt medical consultation reminders, AI response limitations',
        verificationEvidence: 'User testing, disclaimer review, AI model validation',
        residualSeverity: 'S3',
        residualProbability: 'P2',
        residualScore: 6,
        acceptable: true,
        status: 'Mitigated',
        owner: adminUser.id
      },
      {
        title: 'Personal Health Data Breach',
        hazard: 'Unauthorized access to user health data',
        situation: 'Database or API security vulnerability',
        harm: 'Privacy violation, identity theft, discrimination',
        severity: 'S4',
        probability: 'P2',
        initialScore: 8,
        mitigations: 'Encryption, access controls, security audits, GDPR compliance',
        verificationEvidence: 'Penetration testing, security certifications',
        residualSeverity: 'S3',
        residualProbability: 'P1',
        residualScore: 3,
        acceptable: true,
        status: 'Mitigated',
        owner: adminUser.id
      },
      {
        title: 'Algorithm Bias in Health Recommendations',
        hazard: 'AI model bias across demographics',
        situation: 'Training data or model architecture introduces bias',
        harm: 'Unequal health insights, discrimination',
        severity: 'S3',
        probability: 'P3',
        initialScore: 9,
        mitigations: 'Diverse training data, bias testing, algorithmic fairness monitoring',
        verificationEvidence: 'Model validation reports, demographic analysis',
        residualSeverity: 'S2',
        residualProbability: 'P2',
        residualScore: 4,
        acceptable: true,
        status: 'Mitigated',
        owner: adminUser.id
      },
      {
        title: 'Emergency Symptoms Not Escalated',
        hazard: 'Critical health symptoms recorded but not flagged',
        situation: 'User reports emergency symptoms but app fails to prompt immediate care',
        harm: 'Delayed emergency care, serious health consequences',
        severity: 'S5',
        probability: 'P2',
        initialScore: 10,
        mitigations: 'Emergency keyword detection, immediate escalation prompts, clear emergency disclaimers',
        verificationEvidence: 'Keyword testing, user scenario validation',
        residualSeverity: 'S4',
        residualProbability: 'P1',
        residualScore: 4,
        acceptable: true,
        status: 'Mitigated',
        owner: adminUser.id
      }
    ];
    
    await db.insert(riskRegister).values(risks);
    console.log(`✅ Created ${risks.length} Heeko-specific risks`);
    
    // Create disclaimers
    const disclaimers = [
      {
        type: 'Onboarding',
        text: 'Heeko is a wellness tracking tool and does not provide medical advice. Always consult healthcare professionals for medical concerns.',
        version: '1.0',
        approvedBy: adminUser.id,
        approvedAt: new Date(),
        active: true
      },
      {
        type: 'InAppBanner',
        text: 'For emergencies, call 15 (France) or 112 (EU). Heeko does not replace professional medical care.',
        version: '1.0',
        approvedBy: adminUser.id,
        approvedAt: new Date(),
        active: true
      }
    ];
    
    await db.insert(disclaimersIFU).values(disclaimers);
    console.log(`✅ Created ${disclaimers.length} disclaimers`);
    
    // Create a sample release
    const [release] = await db.insert(releases).values({
      version: 'v1.0.0',
      date: new Date(),
      type: 'Major',
      changelog: 'Initial Heeko release with AI health journaling, onboarding, and core features',
      qualityGate: false,
      status: 'QA',
      notes: 'First production release candidate'
    }).returning();
    
    console.log('✅ Created sample release');
    
    // Create sample test cases
    const testCasesData = [
      {
        title: 'User Registration Flow',
        type: 'Functional',
        steps: '1. Navigate to signup\n2. Enter valid email/password\n3. Complete onboarding\n4. Verify account creation',
        expected: 'User successfully registered and can access dashboard',
        result: 'Pass',
        evidence: 'Test execution screenshots',
        relatedRequirement: 'REQ-001: User registration',
        testedBy: adminUser.id,
        testedAt: new Date(),
        releaseId: release.id
      },
      {
        title: 'AI Chat Safety Disclaimers',
        type: 'Safety',
        steps: '1. Start AI chat\n2. Ask medical question\n3. Verify disclaimer appears\n4. Check emergency prompts',
        expected: 'Medical disclaimers appear before AI responses',
        result: 'Pass',
        evidence: 'Chat interaction logs',
        relatedRequirement: 'REQ-012: Medical safety disclaimers',
        testedBy: adminUser.id,
        testedAt: new Date(),
        releaseId: release.id
      }
    ];
    
    await db.insert(testCases).values(testCasesData);
    console.log(`✅ Created ${testCasesData.length} test cases`);
    
    console.log('🎉 Database seeding completed successfully!');
    
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  }
}

// Run seeding
seedDatabase().catch(console.error);
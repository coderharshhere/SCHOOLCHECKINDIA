/**
 * SchoolCheck India — Realistic Seed Dataset (8 Schools + 3 Parent Reports)
 * NOTE: All schools, registration codes, legal cases, and POCSO records below
 * are realistic fictional sample entries demonstrating every verification edge case.
 */

window.SEED_SCHOOLS = [
  {
    id: 'sch-dpha-dwarka',
    name: 'Delhi Public Heritage Academy',
    shortName: 'DPHA Dwarka',
    udiseCode: '07080412901',
    city: 'New Delhi',
    state: 'Delhi',
    area: 'Dwarka Sector 10',
    pincode: '110075',
    address: 'Plot 14, Institutional Area, Sector 10, Dwarka, New Delhi - 110075',
    phone: '+91-11-2804-XXXX',
    website: 'https://dpha-dwarka-demo.edu.in',
    established: 2004,
    board: 'CBSE',
    affiliationCode: '2730419',
    recognition: {
      status: 'Recognized', // Recognized | Expired | Pending / Under Review
      registrationNumber: 'DOE/SWB/REG/2004/1182',
      validUntil: '2029-03-31',
      educationAct: 'Delhi School Education Act & Rules (DSEAR), 1973',
      authority: 'Directorate of Education, GNCT Delhi',
      acceptingAdmissionsWithIssue: false
    },
    levels: ['Nursery/Pre-Primary', 'Primary', 'Secondary', 'Senior Secondary'],
    approvedClasses: 'Nursery to Class XII',
    advertisedClasses: 'Nursery to Class XII',
    unapprovedClassAlert: false,
    alertNote: '',
    legalCases: [],
    safety: {
      pocsoStatus: 'Clear', // Clear | Alert
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Verified', note: '148 HD cameras covering corridors, gates, labs & playgrounds (30-day backup).' },
        policeVerification: { status: 'Verified', note: '100% teaching, non-teaching & 24 transport staff verified (Ref: DL/SW/PV/2026).' },
        fireNoc: { status: 'Verified', note: 'Valid Delhi Fire Service NOC #DFS/HQ/2025/4812 until 14 Oct 2028.' },
        buildingSafety: { status: 'Verified', note: 'PWD Structural Safety Certificate renewed Apr 2026 (Seismic Zone IV compliant).' },
        femaleAttendant: { status: 'Verified', note: 'Trained female attendant deployed on all 12 GPS-enabled school buses.' },
        poshCommittee: { status: 'Verified', note: 'Internal Child Protection & POSH Committee constituted per NCPCR norms.' }
      }
    },
    fees: {
      tuitionAnnual: 86400,
      developmentAnnual: 12960,
      transportAnnual: 30000,
      booksUniformPolicy: 'Parents are free to purchase NCERT/recommended books and standard uniforms from any open-market vendor. No exclusive school-counter mandate.',
      feeRegulationNote: 'Audited fee structure filed annually under DSEAR Section 17(3).'
    },
    academics: {
      studentTeacherRatio: '21:1',
      boardPassRateX: '99.6%',
      boardPassRateXII: '98.8%',
      avgScoreXII: '86.4%',
      totalStudents: 2140,
      totalTeachers: 102
    },
    verifiedTips: [
      {
        id: 'tip-v1',
        date: '2026-09-12',
        category: 'Fee Transparency',
        summary: 'Parent fee receipt audit confirmed no unauthorized capitation fee collected during 2026–27 Nursery admission cycle.'
      }
    ],
    lastVerified: '2026-11-28',
    verifiedBy: 'Officer R. Sharma (DoE Zone 21)'
  },

  {
    id: 'sch-little-stars-rohini',
    name: 'Little Stars Convent & Play School',
    shortName: 'Little Stars Rohini',
    udiseCode: '07050108433',
    city: 'New Delhi',
    state: 'Delhi',
    area: 'Rohini Sector 16',
    pincode: '110089',
    address: 'Pocket G-4, Main Road, Sector 16, Rohini, New Delhi - 110089',
    phone: '+91-11-2756-XXXX',
    website: 'Not Listed',
    established: 2016,
    board: 'State Board',
    affiliationCode: 'PENDING / UNVERIFIED',
    recognition: {
      status: 'Expired',
      registrationNumber: 'DOE/NW/REC/2018/0642',
      validUntil: '2025-03-31',
      educationAct: 'Delhi School Education Act & Rules (DSEAR), 1973',
      authority: 'Directorate of Education, North West District',
      acceptingAdmissionsWithIssue: true
    },
    levels: ['Nursery/Pre-Primary', 'Primary'],
    approvedClasses: 'Nursery to Class V (Expired Mar 2025)',
    advertisedClasses: 'Pre-Nursery to Class VIII (2026–27 Posters Active)',
    unapprovedClassAlert: true,
    alertNote: 'RED ALERT: Recognition expired on 31 Mar 2025. Field verification indicates the school is still accepting 2026–27 Nursery & primary admissions and advertising unapproved Classes VI–VIII.',
    legalCases: [
      {
        id: 'lc-ls-01',
        type: 'Regulatory Violation',
        title: 'Show-Cause Notice for Operating Beyond Recognition Validity',
        court: 'Office of Deputy Director of Education (NW-B)',
        referenceNo: 'F.DE.54/NW-B/SCN/2025/912',
        date: '2025-08-19',
        status: 'Ongoing',
        summary: 'Show-cause notice issued under Section 4 & Rule 50 of DSEAR 1973 for continuing fresh admissions without renewed recognition and lacking mandatory Fire NOC.'
      },
      {
        id: 'lc-ls-02',
        type: 'Land/Affiliation Issue',
        title: 'Misrepresentation of Board Affiliation in Prospectus',
        court: 'District Consumer Disputes Redressal Commission',
        referenceNo: 'CC/184/2025-DL-NW',
        date: '2025-11-04',
        status: 'Ongoing',
        summary: 'Two parents filed a complaint alleging the prospectus used "CBSE Pattern / Soon Affiliated" branding without any active CBSE SARAS application.'
      }
    ],
    safety: {
      pocsoStatus: 'Clear',
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Partial', note: 'Only main gate and reception cameras functional; classroom corridor DVR offline during inspection.' },
        policeVerification: { status: 'Missing', note: 'Police verification certificates unavailable for 5 contractual support staff & van driver.' },
        fireNoc: { status: 'Expired', note: 'Fire safety clearance expired on 12 Jan 2025; staircase width flagged below norms.' },
        buildingSafety: { status: 'Expired', note: 'No valid structural stability certificate submitted since 2022.' },
        femaleAttendant: { status: 'Partial', note: 'Available on campus; absent on hired third-party eco-van routes.' },
        poshCommittee: { status: 'Missing', note: 'No documented Child Protection Committee roster displayed on notice board.' }
      }
    },
    fees: {
      tuitionAnnual: 48000,
      developmentAnnual: 14500,
      transportAnnual: 21600,
      booksUniformPolicy: 'Parent tip-offs report compulsory purchase of bundled books & uniform from a designated vendor near the school gate.',
      feeRegulationNote: 'No audited fee statement filed on the State portal for 2025–26 or 2026–27.'
    },
    academics: {
      studentTeacherRatio: '36:1',
      boardPassRateX: 'N/A (Primary)',
      boardPassRateXII: 'N/A',
      avgScoreXII: 'N/A',
      totalStudents: 410,
      totalTeachers: 11
    },
    verifiedTips: [
      {
        id: 'tip-v2',
        date: '2026-10-18',
        category: 'Unverified Admissions',
        summary: 'Confirmed via admission slip submitted by parent that Nursery registration forms (₹1,500) are being distributed for Session 2026–27.'
      }
    ],
    lastVerified: '2026-12-05',
    verifiedBy: 'Officer M. Verma (Audit Desk)'
  },

  {
    id: 'sch-svmi-indirapuram',
    name: 'Saraswati Vidya Mandir International',
    shortName: 'SVMI Indirapuram',
    udiseCode: '09090304218',
    city: 'Ghaziabad',
    state: 'Uttar Pradesh',
    area: 'Indirapuram',
    pincode: '201014',
    address: 'Ahinsa Khand II, Indirapuram, Ghaziabad, Uttar Pradesh - 201014',
    phone: '+91-120-298-XXXX',
    website: 'https://svmi-demo.edu.in',
    established: 2009,
    board: 'CBSE',
    affiliationCode: '2131842',
    recognition: {
      status: 'Recognized',
      registrationNumber: 'BSA/GZB/2009/3921',
      validUntil: '2028-03-31',
      educationAct: 'UP Self-Financed Independent Schools (Fee Regulation) Act, 2018',
      authority: 'DIOS / BSA Ghaziabad & CBSE',
      acceptingAdmissionsWithIssue: false
    },
    levels: ['Nursery/Pre-Primary', 'Primary', 'Secondary', 'Senior Secondary'],
    approvedClasses: 'Nursery to Class XII',
    advertisedClasses: 'Nursery to Class XII',
    unapprovedClassAlert: false,
    alertNote: 'WARNING: Active High Court & District Fee Regulatory Committee dispute regarding 18% fee hike and mandatory AC transport fee collection during summer closure.',
    legalCases: [
      {
        id: 'lc-sv-01',
        type: 'Fee Dispute',
        title: 'Parents Association vs. SVMI Trust — Unauthorized Fee Hike Appeal',
        court: 'Allahabad High Court (Lucknow Bench Referral)',
        referenceNo: 'WP-C/14822/2025',
        date: '2025-07-22',
        status: 'Ongoing',
        summary: 'Parents challenged an 18% composite fee increase above the CPI+5% ceiling under the UP Fee Regulation Act 2018. Interim order directs status quo on hiked component pending final audit.'
      },
      {
        id: 'lc-sv-02',
        type: 'Fee Dispute',
        title: 'DFRC Notice on Composite Refund for Pandemic-Era Overbilling',
        court: 'District Fee Regulatory Committee (DFRC), Ghaziabad',
        referenceNo: 'DFRC/GZB/2024/309',
        date: '2024-05-14',
        status: 'Ongoing',
        summary: 'Committee ordered reconciliation of excess annual development charges; school management filed a review petition.'
      }
    ],
    safety: {
      pocsoStatus: 'Clear',
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Verified', note: '112 cameras functional across campus entry, stairs, and labs.' },
        policeVerification: { status: 'Verified', note: 'Verified records for permanent faculty; 3 newly hired bus helpers awaiting final report.' },
        fireNoc: { status: 'Verified', note: 'UP Fire Service NOC valid until 30 Jun 2027.' },
        buildingSafety: { status: 'Verified', note: 'Municipal structural clearance valid until 2028.' },
        femaleAttendant: { status: 'Verified', note: 'Present on school-operated buses.' },
        poshCommittee: { status: 'Verified', note: 'Committee constituted and updated for 2026–27 session.' }
      }
    },
    fees: {
      tuitionAnnual: 98400,
      developmentAnnual: 18000,
      transportAnnual: 36000,
      booksUniformPolicy: 'Mixed compliance — textbook list published online, though parents report optional "smart workbook" bundle sold on campus.',
      feeRegulationNote: 'Hiked portion (₹14,200/yr) currently sub-judice under WP-C/14822/2025.'
    },
    academics: {
      studentTeacherRatio: '25:1',
      boardPassRateX: '98.2%',
      boardPassRateXII: '95.9%',
      avgScoreXII: '82.1%',
      totalStudents: 2680,
      totalTeachers: 107
    },
    verifiedTips: [],
    lastVerified: '2026-11-15',
    verifiedBy: 'Officer S. Kulkarni (Fee Review Cell)'
  },

  {
    id: 'sch-sunrise-vk',
    name: 'Sunrise Global Public School',
    shortName: 'Sunrise Global VK',
    udiseCode: '07070219804',
    city: 'New Delhi',
    state: 'Delhi',
    area: 'Vasant Kunj Enclave',
    pincode: '110070',
    address: 'Sector B, Institutional Plot 6, Vasant Kunj Enclave, New Delhi - 110070',
    phone: '+91-11-2613-XXXX',
    website: 'https://sunrise-vk-demo.edu.in',
    established: 2011,
    board: 'ICSE',
    affiliationCode: 'DL094-TEMP',
    recognition: {
      status: 'Pending / Under Review',
      registrationNumber: 'DOE/SD/REC/2011/2407',
      validUntil: '2026-06-30',
      educationAct: 'Delhi School Education Act & Rules (DSEAR), 1973',
      authority: 'Directorate of Education & DCPCR Joint Review',
      acceptingAdmissionsWithIssue: true
    },
    levels: ['Nursery/Pre-Primary', 'Primary', 'Secondary'],
    approvedClasses: 'Nursery to Class X',
    advertisedClasses: 'Nursery to Class X',
    unapprovedClassAlert: false,
    alertNote: 'RED SAFETY ALERT: Past POCSO Act (Section 19/21) inquiry record involving delayed reporting of a contractual transport attendant complaint (2024). School recognition renewal is currently under heightened safety review.',
    legalCases: [
      {
        id: 'lc-sg-01',
        type: 'Regulatory Violation',
        title: 'DCPCR Safety Audit Compliance Hearing',
        court: 'Delhi Commission for Protection of Child Rights (DCPCR)',
        referenceNo: 'DCPCR/SA/2024/518',
        date: '2024-11-08',
        status: 'Ongoing',
        summary: 'Management directed to install blind-spot CCTV cameras, overhaul transport vendor vetting, and submit quarterly safety compliance affidavits for 24 months.'
      }
    ],
    safety: {
      pocsoStatus: 'Alert',
      pocsoRecords: [
        {
          id: 'pocso-sg-01',
          caseRef: 'FIR-SD-2024-0318 (District Special Court, Saket)',
          date: '2024-09-14',
          category: 'POCSO Act — Section 19 / 21 (Reporting Compliance Inquiry)',
          status: 'Inquiry Completed — Trial Pending',
          roleInvolved: 'Contractual Bus Helper (Terminated Sept 2024) & Administrative Delay Inquiry',
          summary: 'A parent complaint regarding inappropriate conduct on a school bus led to FIR registration and immediate arrest of the contractual helper. A parallel inquiry cited a 48-hour delay by school administration in filing mandatory Section 19 notification to the Special Juvenile Police Unit.',
          source: 'Public Special Court Cause List & DCPCR Safety Order #518/2024'
        }
      ],
      checklist: {
        cctv: { status: 'Partial', note: 'Campus cameras active; 2 of 8 outsourced school buses still pending live feed integration.' },
        policeVerification: { status: 'Partial', note: 'Teaching staff 100% verified; outsourced transport vendor audit currently underway.' },
        fireNoc: { status: 'Verified', note: 'Fire NOC valid until 22 Feb 2027.' },
        buildingSafety: { status: 'Verified', note: 'Structural safety certificate on file until 2027.' },
        femaleAttendant: { status: 'Verified', note: 'Mandatory female attendant rule enforced post-2024 DCPCR order.' },
        poshCommittee: { status: 'Verified', note: 'Reconstituted with external child-welfare NGO representative (Nov 2024).' }
      }
    },
    fees: {
      tuitionAnnual: 112000,
      developmentAnnual: 16500,
      transportAnnual: 32400,
      booksUniformPolicy: 'Books list published on portal. Uniforms available through two authorized city retailers.',
      feeRegulationNote: 'No active fee hike dispute; renewal conditional on safety audit.'
    },
    academics: {
      studentTeacherRatio: '22:1',
      boardPassRateX: '97.4%',
      boardPassRateXII: 'N/A',
      avgScoreXII: 'N/A',
      totalStudents: 1180,
      totalTeachers: 54
    },
    verifiedTips: [],
    lastVerified: '2026-12-10',
    verifiedBy: 'Child Safety Audit Cell (Central Desk)'
  },

  {
    id: 'sch-st-xaviers-blr',
    name: "St. Xavier's Modern High School",
    shortName: "St. Xavier's HSR",
    udiseCode: '29200105512',
    city: 'Bengaluru',
    state: 'Karnataka',
    area: 'HSR Layout Sector 2',
    pincode: '560102',
    address: '27th Main Road, Sector 2, HSR Layout, Bengaluru, Karnataka - 560102',
    phone: '+91-80-2258-XXXX',
    website: 'https://stxaviers-hsr-demo.edu.in',
    established: 1998,
    board: 'ICSE',
    affiliationCode: 'KA118',
    recognition: {
      status: 'Recognized',
      registrationNumber: 'DDPI/BLR-S/1998/0912',
      validUntil: '2030-05-31',
      educationAct: 'Karnataka Education Act, 1983',
      authority: 'Department of Public Instruction, Karnataka & CISCE',
      acceptingAdmissionsWithIssue: false
    },
    levels: ['Primary', 'Secondary'],
    approvedClasses: 'Class I to Class X',
    advertisedClasses: 'Class I to Class X',
    unapprovedClassAlert: false,
    alertNote: '',
    legalCases: [],
    safety: {
      pocsoStatus: 'Clear',
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Verified', note: '96 IP cameras covering classrooms, play areas, and entry/exit points.' },
        policeVerification: { status: 'Verified', note: '100% staff & bus drivers verified through Karnataka Police Seva Sindhu portal.' },
        fireNoc: { status: 'Verified', note: 'Fire & Emergency Services clearance valid until 19 Aug 2028.' },
        buildingSafety: { status: 'Verified', note: 'BBMP certified structural stability report renewed May 2026.' },
        femaleAttendant: { status: 'Verified', note: 'Female attendant & GPS tracker active on every school bus.' },
        poshCommittee: { status: 'Verified', note: 'Active Child Safety & Anti-Bullying Committee meeting quarterly.' }
      }
    },
    fees: {
      tuitionAnnual: 94000,
      developmentAnnual: 10000,
      transportAnnual: 28000,
      booksUniformPolicy: 'Full ISBN book list shared 30 days prior to session. No mandatory campus purchase.',
      feeRegulationNote: 'Fee schedule displayed transparently on school portal & SATS.'
    },
    academics: {
      studentTeacherRatio: '18:1',
      boardPassRateX: '99.4%',
      boardPassRateXII: 'N/A',
      avgScoreXII: 'N/A',
      totalStudents: 920,
      totalTeachers: 51
    },
    verifiedTips: [],
    lastVerified: '2026-11-22',
    verifiedBy: 'Officer K. Nair (South Zone)'
  },

  {
    id: 'sch-nalanda-pune',
    name: "Nalanda Scholar's Academy",
    shortName: 'Nalanda Pune',
    udiseCode: '27250908821',
    city: 'Pune',
    state: 'Maharashtra',
    area: 'Kothrud',
    pincode: '411038',
    address: 'Survey 42, Paud Road, Kothrud, Pune, Maharashtra - 411038',
    phone: '+91-20-2538-XXXX',
    website: 'https://nalanda-pune-demo.edu.in',
    established: 2012,
    board: 'IB',
    affiliationCode: 'IB-049210 / CBSE-1130988',
    recognition: {
      status: 'Recognized',
      registrationNumber: 'PMC/EDU/2012/4481',
      validUntil: '2031-03-31',
      educationAct: 'Maharashtra Educational Institutions (Regulation of Fee) Act, 2011',
      authority: 'Education Officer, Pune & IB Organization',
      acceptingAdmissionsWithIssue: false
    },
    levels: ['Nursery/Pre-Primary', 'Primary', 'Secondary', 'Senior Secondary'],
    approvedClasses: 'Nursery to Class XII (IB DP & CBSE)',
    advertisedClasses: 'Nursery to Class XII',
    unapprovedClassAlert: false,
    alertNote: '',
    legalCases: [],
    safety: {
      pocsoStatus: 'Clear',
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Verified', note: '180 cameras with automated health monitoring & 45-day retention.' },
        policeVerification: { status: 'Verified', note: 'Biometric access & police background checks updated annually.' },
        fireNoc: { status: 'Verified', note: 'PMRDA Fire NOC renewed valid through 2029.' },
        buildingSafety: { status: 'Verified', note: 'Licensed structural engineer audit completed Mar 2026.' },
        femaleAttendant: { status: 'Verified', note: 'Mandatory female escort + RFID student boarding alerts.' },
        poshCommittee: { status: 'Verified', note: 'Certified child-safeguarding lead & full-time counselor on campus.' }
      }
    },
    fees: {
      tuitionAnnual: 215000,
      developmentAnnual: 25000,
      transportAnnual: 38000,
      booksUniformPolicy: 'Transparent e-list published; families may source uniforms and stationery independently.',
      feeRegulationNote: 'Executive Committee & PTA approved fee calendar posted for 2026–28.'
    },
    academics: {
      studentTeacherRatio: '14:1',
      boardPassRateX: '100%',
      boardPassRateXII: '99.5%',
      avgScoreXII: '89.7%',
      totalStudents: 1120,
      totalTeachers: 80
    },
    verifiedTips: [],
    lastVerified: '2026-12-01',
    verifiedBy: 'Officer P. Deshmukh (West Zone)'
  },

  {
    id: 'sch-bright-future-janakpuri',
    name: 'Bright Future English Medium School',
    shortName: 'Bright Future Janakpuri',
    udiseCode: '07080107741',
    city: 'New Delhi',
    state: 'Delhi',
    area: 'Janakpuri West',
    pincode: '110058',
    address: 'C-2 Block, Pankha Road Service Lane, Janakpuri West, New Delhi - 110058',
    phone: '+91-11-2554-XXXX',
    website: 'Not Listed',
    established: 2013,
    board: 'State Board',
    affiliationCode: 'DOE/W-B/MS/2013/082',
    recognition: {
      status: 'Pending / Under Review',
      registrationNumber: 'DOE/WB/MID/2013/0821',
      validUntil: '2026-03-31',
      educationAct: 'Delhi School Education Act & Rules (DSEAR), 1973',
      authority: 'Directorate of Education (West-B)',
      acceptingAdmissionsWithIssue: true
    },
    levels: ['Nursery/Pre-Primary', 'Primary', 'Secondary'],
    approvedClasses: 'Nursery to Class VIII ONLY',
    advertisedClasses: 'Nursery to Class X (Unapproved IX–X Batches)',
    unapprovedClassAlert: true,
    alertNote: 'WARNING: Official recognition is approved ONLY up to Class VIII (Middle Level), and renewal for 2026+ is pending. Parents reported Class IX–X enrollments routed through external dummy-school exam centers.',
    legalCases: [
      {
        id: 'lc-bf-01',
        type: 'Land/Affiliation Issue',
        title: 'Upgradation Application Rejected — Classroom Area Shortfall',
        court: 'Directorate of Education (Secondary Branch)',
        referenceNo: 'F.DE/WB/UPG/2025/441',
        date: '2025-12-03',
        status: 'Ongoing',
        summary: 'Application to upgrade from Class VIII to Class X was returned due to insufficient laboratory area and playground requirement; appeal currently pending.'
      }
    ],
    safety: {
      pocsoStatus: 'Clear',
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Verified', note: '26 cameras installed at stairs, entry gate, and corridors.' },
        policeVerification: { status: 'Partial', note: 'Verified for 18 permanent staff; 2 part-time sports coaches pending.' },
        fireNoc: { status: 'Verified', note: 'Valid until 30 Sep 2027 (limited to ground + 2 floors).' },
        buildingSafety: { status: 'Partial', note: 'Third-floor temporary shed awaiting municipal compliance clearance.' },
        femaleAttendant: { status: 'Verified', note: 'Assigned to primary wing & van drop-offs.' },
        poshCommittee: { status: 'Verified', note: 'Committee list displayed at administrative office.' }
      }
    },
    fees: {
      tuitionAnnual: 42000,
      developmentAnnual: 9500,
      transportAnnual: 18000,
      booksUniformPolicy: 'Books & uniform sold via local bookstore; parents may opt out per circular.',
      feeRegulationNote: 'Additional Class IX "board registration fee" under audit.'
    },
    academics: {
      studentTeacherRatio: '29:1',
      boardPassRateX: 'Unverified (No Own Code)',
      boardPassRateXII: 'N/A',
      avgScoreXII: 'N/A',
      totalStudents: 640,
      totalTeachers: 22
    },
    verifiedTips: [],
    lastVerified: '2026-11-30',
    verifiedBy: 'Officer A. Mehta (West Zone)'
  },

  {
    id: 'sch-arawali-jaipur',
    name: 'Arawali Heritage Senior Secondary',
    shortName: 'Arawali Jaipur',
    udiseCode: '08120403319',
    city: 'Jaipur',
    state: 'Rajasthan',
    area: 'Vaishali Nagar',
    pincode: '302021',
    address: 'Sector 6, Chitrakoot Scheme, Vaishali Nagar, Jaipur, Rajasthan - 302021',
    phone: '+91-141-244-XXXX',
    website: 'https://arawali-jaipur-demo.edu.in',
    established: 2001,
    board: 'State Board',
    affiliationCode: 'RBSE/JPR/2001/11402',
    recognition: {
      status: 'Recognized',
      registrationNumber: 'EDU/RAJ/JPR/2001/772',
      validUntil: '2030-06-30',
      educationAct: 'Rajasthan Non-Government Educational Institutions Act, 1989',
      authority: 'RBSE Ajmer & DEO Jaipur',
      acceptingAdmissionsWithIssue: false
    },
    levels: ['Primary', 'Secondary', 'Senior Secondary'],
    approvedClasses: 'Class I to Class XII',
    advertisedClasses: 'Class I to Class XII',
    unapprovedClassAlert: false,
    alertNote: '',
    legalCases: [
      {
        id: 'lc-ar-01',
        type: 'Land/Affiliation Issue',
        title: 'Lease Deed Renewal & Land-Use Regularization',
        court: 'Jaipur Development Authority (JDA) Appellate Tribunal',
        referenceNo: 'JDA/AT/2021/882',
        date: '2021-04-12',
        status: 'Closed',
        summary: 'Administrative land-use regularization dispute over adjacent playground lease. Resolved and regularized in favor of the school trust in August 2023.'
      }
    ],
    safety: {
      pocsoStatus: 'Clear',
      pocsoRecords: [],
      checklist: {
        cctv: { status: 'Verified', note: '68 cameras operational across gates, corridors, and computer labs.' },
        policeVerification: { status: 'Verified', note: 'All permanent faculty and bus drivers police-verified.' },
        fireNoc: { status: 'Verified', note: 'Jaipur Nagar Nigam Fire NOC valid until 11 Nov 2028.' },
        buildingSafety: { status: 'Verified', note: 'PWD structural fitness certificate renewed 2025.' },
        femaleAttendant: { status: 'Verified', note: 'Present on school buses.' },
        poshCommittee: { status: 'Verified', note: 'Constituted per Rajasthan State Education circular.' }
      }
    },
    fees: {
      tuitionAnnual: 38400,
      developmentAnnual: 6000,
      transportAnnual: 16800,
      booksUniformPolicy: 'Uses RBSE/NCERT textbooks freely available in open market.',
      feeRegulationNote: 'Compliant with Rajasthan Schools (Regulation of Fee) Act, 2016.'
    },
    academics: {
      studentTeacherRatio: '24:1',
      boardPassRateX: '97.8%',
      boardPassRateXII: '96.5%',
      avgScoreXII: '84.2%',
      totalStudents: 1340,
      totalTeachers: 56
    },
    verifiedTips: [],
    lastVerified: '2026-11-18',
    verifiedBy: 'Officer D. Rathore (Jaipur Desk)'
  }
];

window.SEED_REPORTS = [
  {
    id: 'SC-IND-2026-1042',
    schoolId: 'sch-little-stars-rohini',
    schoolName: 'Little Stars Convent & Play School',
    category: 'Unverified Admissions',
    description: 'Visited campus on 12 Dec 2026. Reception is selling Nursery & Class VI admission brochures claiming CBSE pattern despite expired recognition shown on this portal.',
    reporterName: 'Anonymous Parent',
    reporterContact: 'Not provided',
    anonymous: true,
    evidenceFileName: 'nursery-brochure-2026.jpg',
    evidencePreview: null,
    status: 'Under Verification', // Under Verification | Verified | Rejected
    submittedAt: '2026-12-12',
    adminNote: 'Queued for District Education Officer site visit verification.'
  },
  {
    id: 'SC-IND-2026-1038',
    schoolId: 'sch-svmi-indirapuram',
    schoolName: 'Saraswati Vidya Mandir International',
    category: 'Hidden / Excess Fees',
    description: 'Quarterly fee slip for Q3 includes a ₹3,200 "Digital Innovation Charge" that was not disclosed in the annual fee charter submitted at the time of admission.',
    reporterName: 'Pooja M.',
    reporterContact: 'p.m***@example.com',
    anonymous: false,
    evidenceFileName: 'q3-fee-receipt-redacted.pdf',
    evidencePreview: null,
    status: 'Under Verification',
    submittedAt: '2026-12-09',
    adminNote: 'Cross-checking against WP-C/14822/2025 interim fee cap order.'
  },
  {
    id: 'SC-IND-2026-1021',
    schoolId: 'sch-bright-future-janakpuri',
    schoolName: 'Bright Future English Medium School',
    category: 'Unapproved Classes',
    description: 'Management offered to enroll my nephew in Class IX stating board exams would be conducted via a partner school in Najafgarh. Please verify affiliation.',
    reporterName: 'Vikram S.',
    reporterContact: 'v.s***@example.com',
    anonymous: false,
    evidenceFileName: 'whatsapp-admission-quote.png',
    evidencePreview: null,
    status: 'Verified',
    submittedAt: '2026-11-26',
    adminNote: 'Verified against DoE West-B order F.DE/WB/UPG/2025/441. Warning banner updated on profile.'
  }
];

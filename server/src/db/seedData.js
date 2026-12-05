/**
 * Seed catalogue. Everything here is data — no logic — so it doubles as
 * documentation for the policy JSON contract.
 */

const field = (key, label, type = 'text', extra = {}) => ({ key, label, type, ...extra });
const text = (key, label, extra = {}) => field(key, label, 'text', extra);
const email = (key, label, extra = {}) => field(key, label, 'email', extra);
const tel = (key, label, extra = {}) => field(key, label, 'tel', extra);
const textarea = (key, label, extra = {}) => field(key, label, 'textarea', extra);
const number = (key, label, extra = {}) => field(key, label, 'number', extra);
const date = (key, label, extra = {}) => field(key, label, 'date', extra);
const country = (key, label, extra = {}) => field(key, label, 'country', extra);
const checkbox = (key, label, extra = {}) => field(key, label, 'checkbox', extra);

const select = (key, label, pairs, extra = {}) =>
  field(key, label, 'select', {
    options: pairs.map(([value, optionLabel]) => ({ value, label: optionLabel })),
    ...extra,
  });

const radio = (key, label, pairs, extra = {}) =>
  field(key, label, 'radio', {
    options: pairs.map(([value, optionLabel]) => ({ value, label: optionLabel })),
    ...extra,
  });

const section = (key, title, fields, description) => ({
  key,
  title,
  ...(description ? { description } : {}),
  fields,
});

const doc = (key, label, extra = {}) => ({
  key,
  label,
  accept: ['application/pdf', 'image/jpeg', 'image/png'],
  maxSizeMB: 8,
  required: true,
  ...extra,
});

const YES_NO = [
  ['yes', 'Yes'],
  ['no', 'No'],
];

const identityFields = [
  text('fullName', 'Full name (as on passport)', {
    required: true,
    prefill: 'fullName',
    maxLength: 120,
    placeholder: 'e.g. Ayesha Khan',
  }),
  date('dateOfBirth', 'Date of birth', {
    required: true,
    maxDate: 'today',
    minAge: 18,
  }),
  country('nationality', 'Citizenship', {
    required: true,
    prefill: 'nationality',
    help: 'Select the country that issued your passport.',
  }),
  text('passportNumber', 'Passport number', {
    required: true,
    pattern: '^[A-Z0-9]{6,12}$',
    patternMessage: 'Use 6–12 letters or numbers, without spaces.',
    maxLength: 12,
    placeholder: 'AB1234567',
  }),
  date('passportExpiry', 'Passport expiry date', {
    required: true,
    minDate: 'today',
    help: 'Your passport should usually be valid for 6 months beyond your trip.',
  }),
];

const contactSection = () =>
  section('contact', 'Contact details', [
    email('email', 'Email address', { required: true, prefill: 'email' }),
    tel('phone', 'Mobile number', {
      required: true,
      prefill: 'phone',
      maxLength: 30,
      placeholder: '+92 300 1234567',
    }),
    textarea('homeAddress', 'Home address', {
      required: true,
      minLength: 10,
      maxLength: 300,
      rows: 3,
    }),
  ]);

const personalSection = (extraFields = []) =>
  section('personal', 'Personal details', [...identityFields, ...extraFields]);

/* ===========================================================================
 * Countries (ISO-3166 alpha-2). Extend this list from the admin dashboard.
 * ========================================================================= */
export const COUNTRIES = [
  ['AF', 'Afghanistan', 'Asia'],
  ['AL', 'Albania', 'Europe'],
  ['DZ', 'Algeria', 'Africa'],
  ['AR', 'Argentina', 'Americas'],
  ['AM', 'Armenia', 'Asia'],
  ['AU', 'Australia', 'Oceania'],
  ['AT', 'Austria', 'Europe'],
  ['AZ', 'Azerbaijan', 'Asia'],
  ['BH', 'Bahrain', 'Asia'],
  ['BD', 'Bangladesh', 'Asia'],
  ['BY', 'Belarus', 'Europe'],
  ['BE', 'Belgium', 'Europe'],
  ['BR', 'Brazil', 'Americas'],
  ['BG', 'Bulgaria', 'Europe'],
  ['KH', 'Cambodia', 'Asia'],
  ['CM', 'Cameroon', 'Africa'],
  ['CA', 'Canada', 'Americas'],
  ['CL', 'Chile', 'Americas'],
  ['CN', 'China', 'Asia'],
  ['CO', 'Colombia', 'Americas'],
  ['CR', 'Costa Rica', 'Americas'],
  ['HR', 'Croatia', 'Europe'],
  ['CU', 'Cuba', 'Americas'],
  ['CY', 'Cyprus', 'Europe'],
  ['CZ', 'Czechia', 'Europe'],
  ['DK', 'Denmark', 'Europe'],
  ['EC', 'Ecuador', 'Americas'],
  ['EG', 'Egypt', 'Africa'],
  ['EE', 'Estonia', 'Europe'],
  ['ET', 'Ethiopia', 'Africa'],
  ['FI', 'Finland', 'Europe'],
  ['FR', 'France', 'Europe'],
  ['GE', 'Georgia', 'Asia'],
  ['DE', 'Germany', 'Europe'],
  ['GH', 'Ghana', 'Africa'],
  ['GR', 'Greece', 'Europe'],
  ['HK', 'Hong Kong', 'Asia'],
  ['HU', 'Hungary', 'Europe'],
  ['IS', 'Iceland', 'Europe'],
  ['IN', 'India', 'Asia'],
  ['ID', 'Indonesia', 'Asia'],
  ['IR', 'Iran', 'Asia'],
  ['IQ', 'Iraq', 'Asia'],
  ['IE', 'Ireland', 'Europe'],
  ['IL', 'Israel', 'Asia'],
  ['IT', 'Italy', 'Europe'],
  ['JM', 'Jamaica', 'Americas'],
  ['JP', 'Japan', 'Asia'],
  ['JO', 'Jordan', 'Asia'],
  ['KZ', 'Kazakhstan', 'Asia'],
  ['KE', 'Kenya', 'Africa'],
  ['KW', 'Kuwait', 'Asia'],
  ['KG', 'Kyrgyzstan', 'Asia'],
  ['LA', 'Laos', 'Asia'],
  ['LV', 'Latvia', 'Europe'],
  ['LB', 'Lebanon', 'Asia'],
  ['LT', 'Lithuania', 'Europe'],
  ['LU', 'Luxembourg', 'Europe'],
  ['MY', 'Malaysia', 'Asia'],
  ['MV', 'Maldives', 'Asia'],
  ['MT', 'Malta', 'Europe'],
  ['MX', 'Mexico', 'Americas'],
  ['MD', 'Moldova', 'Europe'],
  ['MN', 'Mongolia', 'Asia'],
  ['MA', 'Morocco', 'Africa'],
  ['MM', 'Myanmar', 'Asia'],
  ['NP', 'Nepal', 'Asia'],
  ['NL', 'Netherlands', 'Europe'],
  ['NZ', 'New Zealand', 'Oceania'],
  ['NG', 'Nigeria', 'Africa'],
  ['KP', 'North Korea', 'Asia'],
  ['MK', 'North Macedonia', 'Europe'],
  ['NO', 'Norway', 'Europe'],
  ['OM', 'Oman', 'Asia'],
  ['PK', 'Pakistan', 'Asia'],
  ['PA', 'Panama', 'Americas'],
  ['PY', 'Paraguay', 'Americas'],
  ['PE', 'Peru', 'Americas'],
  ['PH', 'Philippines', 'Asia'],
  ['PL', 'Poland', 'Europe'],
  ['PT', 'Portugal', 'Europe'],
  ['QA', 'Qatar', 'Asia'],
  ['RO', 'Romania', 'Europe'],
  ['RU', 'Russia', 'Europe'],
  ['SA', 'Saudi Arabia', 'Asia'],
  ['RS', 'Serbia', 'Europe'],
  ['SG', 'Singapore', 'Asia'],
  ['SK', 'Slovakia', 'Europe'],
  ['SI', 'Slovenia', 'Europe'],
  ['ZA', 'South Africa', 'Africa'],
  ['KR', 'South Korea', 'Asia'],
  ['ES', 'Spain', 'Europe'],
  ['LK', 'Sri Lanka', 'Asia'],
  ['SE', 'Sweden', 'Europe'],
  ['CH', 'Switzerland', 'Europe'],
  ['SY', 'Syria', 'Asia'],
  ['TW', 'Taiwan', 'Asia'],
  ['TZ', 'Tanzania', 'Africa'],
  ['TH', 'Thailand', 'Asia'],
  ['TN', 'Tunisia', 'Africa'],
  ['TR', 'Türkiye', 'Asia'],
  ['UG', 'Uganda', 'Africa'],
  ['UA', 'Ukraine', 'Europe'],
  ['AE', 'United Arab Emirates', 'Asia'],
  ['GB', 'United Kingdom', 'Europe'],
  ['US', 'United States', 'Americas'],
  ['UY', 'Uruguay', 'Americas'],
  ['UZ', 'Uzbekistan', 'Asia'],
  ['VE', 'Venezuela', 'Americas'],
  ['VN', 'Vietnam', 'Asia'],
  ['YE', 'Yemen', 'Asia'],
  ['ZW', 'Zimbabwe', 'Africa'],
];

/* ===========================================================================
 * Visa policies — each requirements object is rendered dynamically by React.
 * ========================================================================= */
export const POLICIES = [
  {
    countryCode: 'US',
    visaType: 'tourist',
    name: 'B-1/B-2 Visitor Visa',
    summary:
      'For tourism, family visits, business meetings and short medical treatment in the United States.',
    description:
      'The B-1/B-2 visa is the most common US visitor visa. Most applicants attend an in-person interview at a US embassy or consulate. You will need to show strong ties to your home country, sufficient funds for your trip and a clear travel purpose.',
    processingTimeMinDays: 15,
    processingTimeMaxDays: 45,
    baseFeeCents: 18500,
    serviceFeeCents: 2900,
    currency: 'USD',
    validityDays: 3650,
    maxStayDays: 180,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP', 'IR', 'SY', 'CU'],
      eta: [],
      notes:
        'Eligibility is indicative only. A consular officer makes the final decision at interview.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection([
          select('gender', 'Gender', [
            ['female', 'Female'],
            ['male', 'Male'],
            ['other', 'Other'],
            ['prefer_not_to_say', 'Prefer not to say'],
          ], { required: true }),
          select('maritalStatus', 'Marital status', [
            ['single', 'Single'],
            ['married', 'Married'],
            ['divorced', 'Divorced'],
            ['widowed', 'Widowed'],
          ], { required: true }),
        ]),
        section('travel', 'Trip details', [
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['business', 'Business meetings'],
            ['family', 'Visiting family or friends'],
            ['medical', 'Medical treatment'],
          ], { required: true }),
          date('intendedArrivalDate', 'Intended arrival date', {
            required: true,
            minDate: 'today',
          }),
          date('intendedDepartureDate', 'Intended departure date', {
            required: true,
            minDate: 'today',
          }),
          textarea('usAddress', 'Address you will stay at in the US', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          radio('previousUsVisa', 'Have you held a US visa before?', YES_NO, {
            required: true,
          }),
          text('companyName', 'Company hosting your business visit', {
            required: true,
            maxLength: 160,
            showIf: { field: 'purpose', equals: 'business' },
          }),
        ]),
        section('background', 'Background questions', [
          radio('criminalHistory', 'Have you ever been arrested or convicted of a crime?', YES_NO, {
            required: true,
          }),
          radio('overstay', 'Have you ever overstayed a visa or been deported?', YES_NO, {
            required: true,
          }),
          textarea('criminalDetails', 'Provide details', {
            required: true,
            minLength: 10,
            maxLength: 800,
            rows: 3,
            showIf: { field: 'criminalHistory', equals: 'yes' },
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', {
          description: 'A clear colour scan of the photo page of your passport.',
          maxSizeMB: 5,
        }),
        doc('photo', 'Passport-style photograph', {
          description: 'White background, taken within the last 6 months.',
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('bank_statement', 'Bank statements (last 3 months)', {
          description: 'Stamped statements showing sufficient funds for your trip.',
          maxSizeMB: 10,
        }),
        doc('travel_itinerary', 'Travel itinerary', {
          required: false,
          description: 'Flight reservations or a day-by-day itinerary.',
        }),
        doc('invitation_letter', 'Invitation letter', {
          required: false,
          description: 'Required if visiting family, friends or a business host.',
        }),
      ],
      notes: [
        'Bring the original passport and printed confirmation to your interview.',
        'Processing times vary significantly by embassy and time of year.',
      ],
    },
  },

  {
    countryCode: 'US',
    visaType: 'esta',
    name: 'ESTA — Visa Waiver Program',
    summary:
      'Short online travel authorisation for citizens of Visa Waiver Program countries visiting the US for up to 90 days.',
    description:
      'ESTA is not a visa. It is an electronic authorisation for eligible travellers arriving by air or sea. Most applications are decided within 72 hours and remain valid for two years.',
    processingTimeMinDays: 1,
    processingTimeMaxDays: 3,
    baseFeeCents: 2100,
    serviceFeeCents: 900,
    currency: 'USD',
    validityDays: 730,
    maxStayDays: 90,
    entryType: 'multiple',
    eligibility: {
      default: 'not_eligible',
      excluded: [],
      eta: [
        'GB', 'DE', 'FR', 'IT', 'ES', 'PT', 'NL', 'BE', 'AT', 'CH', 'IE',
        'DK', 'FI', 'NO', 'SE', 'IS', 'LU', 'MT', 'JP', 'AU', 'NZ', 'KR',
        'SG', 'TW', 'BR', 'CL', 'IL', 'QA',
      ],
      notes:
        'Only citizens of Visa Waiver Program countries may use ESTA. Everyone else needs a B-1/B-2 visa.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        section('personal', 'Traveller details', [
          ...identityFields,
          email('email', 'Email address', { required: true, prefill: 'email' }),
          tel('phone', 'Mobile number', { required: true, prefill: 'phone' }),
        ]),
        section('travel', 'Trip details', [
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['business', 'Business'],
            ['transit', 'Transit'],
          ], { required: true }),
          date('intendedArrivalDate', 'Intended arrival date', {
            required: true,
            minDate: 'today',
          }),
          text('usAddress', 'US address where you will stay', {
            required: true,
            maxLength: 200,
          }),
          text('emergencyContactName', 'Emergency contact name', {
            required: true,
            maxLength: 120,
          }),
          tel('emergencyContactPhone', 'Emergency contact phone', {
            required: true,
            maxLength: 30,
          }),
        ]),
        section('eligibility', 'Eligibility questions', [
          radio('previousUsVisa', 'Have you used ESTA or held a US visa before?', YES_NO, {
            required: true,
          }),
          radio('criminalHistory', 'Have you ever been arrested or convicted?', YES_NO, {
            required: true,
          }),
          radio('communicableDisease', 'Do you have a communicable disease of public health significance?', YES_NO, {
            required: true,
          }),
          checkbox('declaration', 'I confirm the information provided is true and complete.', {
            required: true,
            help: 'A false declaration can lead to denial of entry.',
          }),
        ]),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          required: false,
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
      ],
      notes: ['Apply at least 72 hours before departure.', 'ESTA does not guarantee admission at the border.'],
    },
  },

  {
    countryCode: 'GB',
    visaType: 'tourist',
    name: 'Standard Visitor Visa',
    summary:
      'For holidays, family visits, business trips and short study courses of up to 6 months in the UK.',
    description:
      'The UK Standard Visitor route covers tourism, visiting family and friends, business activities and short courses. You usually apply online, provide biometrics and may need to attend an appointment at a visa application centre.',
    processingTimeMinDays: 15,
    processingTimeMaxDays: 30,
    baseFeeCents: 12700,
    serviceFeeCents: 1900,
    currency: 'GBP',
    validityDays: 180,
    maxStayDays: 180,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'Most visitors can stay for up to 6 months per visit.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection([
          select('gender', 'Gender', [
            ['female', 'Female'],
            ['male', 'Male'],
            ['other', 'Other'],
          ], { required: true }),
        ]),
        section('travel', 'Trip details', [
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
            ['study', 'Short study course'],
          ], { required: true }),
          text('accommodationName', 'Accommodation name', {
            required: true,
            maxLength: 160,
          }),
          textarea('accommodationAddress', 'Accommodation address', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          select('fundingSource', 'How will you fund your trip?', [
            ['savings', 'Personal savings'],
            ['salary', 'Employment income'],
            ['sponsor', 'Family or friend sponsor'],
            ['employer', 'Employer funded'],
          ], { required: true }),
        ]),
        section('employment', 'Employment and finances', [
          select('employmentStatus', 'Employment status', [
            ['employed', 'Employed'],
            ['self_employed', 'Self-employed'],
            ['student', 'Student'],
            ['retired', 'Retired'],
            ['unemployed', 'Unemployed'],
          ], { required: true }),
          text('employerName', 'Employer or institution name', {
            required: true,
            maxLength: 160,
            showIf: { field: 'employmentStatus', equals: 'employed' },
          }),
          text('jobTitle', 'Job title', {
            required: true,
            maxLength: 120,
            showIf: { field: 'employmentStatus', equals: 'employed' },
          }),
          number('monthlyIncome', 'Monthly income (GBP)', {
            required: true,
            min: 0,
            max: 1_000_000,
          }),
          radio('previousUkVisits', 'Have you visited the UK before?', YES_NO, {
            required: true,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('bank_statement', 'Bank statements (last 6 months)', { maxSizeMB: 10 }),
        doc('employment_letter', 'Employment letter', {
          description: 'Letter from your employer confirming role, salary and approved leave.',
        }),
        doc('accommodation_booking', 'Accommodation booking', { maxSizeMB: 5 }),
      ],
      notes: ['Do not book non-refundable travel until your visa is approved.'],
    },
  },

  {
    countryCode: 'CA',
    visaType: 'visitor',
    name: 'Temporary Resident Visa (Visitor)',
    summary:
      'For tourism, family visits and business trips to Canada for up to 6 months.',
    description:
      'Most visitors need a Temporary Resident Visa (TRV). Applications are submitted online and require proof of funds, ties to your home country and a clear travel plan. Biometrics are usually required.',
    processingTimeMinDays: 20,
    processingTimeMaxDays: 60,
    baseFeeCents: 10000,
    serviceFeeCents: 2500,
    currency: 'CAD',
    validityDays: 3650,
    maxStayDays: 180,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'US citizens do not need a visitor visa, but may need an eTA.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip details', [
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
          ], { required: true }),
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          number('fundsCad', 'Available funds for trip (CAD)', {
            required: true,
            min: 5000,
            help: 'Show enough funds to cover your stay without working in Canada.',
          }),
          textarea('tiesToHome', 'Describe your ties to your home country', {
            required: true,
            minLength: 20,
            maxLength: 800,
            rows: 4,
            help: 'Family, property, employment and other commitments that show you will return.',
          }),
          radio('hasFamilyInCanada', 'Do you have family in Canada?', YES_NO, {
            required: true,
          }),
          text('hostName', 'Host full name', {
            required: true,
            maxLength: 160,
            showIf: { field: 'hasFamilyInCanada', equals: 'yes' },
          }),
          text('hostRelationship', 'Relationship to host', {
            required: true,
            maxLength: 120,
            showIf: { field: 'hasFamilyInCanada', equals: 'yes' },
          }),
        ]),
        contactSection(),
        section('declaration', 'Declaration', [
          checkbox('declaration', 'I declare that the information provided is truthful and complete.', {
            required: true,
          }),
        ]),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('funds_proof', 'Proof of funds', { maxSizeMB: 10 }),
        doc('travel_history', 'Previous travel history', {
          required: false,
          description: 'Old visas and entry/exit stamps that strengthen your application.',
        }),
        doc('invitation_letter', 'Invitation letter', {
          required: false,
          description: 'Required if visiting family or friends.',
        }),
      ],
      notes: ['Biometrics are valid for 10 years and may be reused for future applications.'],
    },
  },

  {
    countryCode: 'DE',
    visaType: 'tourist',
    name: 'Schengen Short-Stay Tourist Visa',
    summary:
      'Schengen C visa for tourism, family visits and business trips of up to 90 days within a 180-day period.',
    description:
      'Germany issues Schengen short-stay visas valid across the Schengen area. Your main destination must be Germany. Applications require travel medical insurance covering at least €30,000, proof of funds and confirmed travel plans.',
    processingTimeMinDays: 10,
    processingTimeMaxDays: 20,
    baseFeeCents: 9000,
    serviceFeeCents: 1900,
    currency: 'EUR',
    validityDays: 90,
    maxStayDays: 90,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'Apply to the consulate of your main destination if visiting several Schengen countries.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip and insurance', [
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
          ], { required: true }),
          text('accommodationName', 'Hotel or host name', { required: true, maxLength: 160 }),
          textarea('accommodationAddress', 'Accommodation address', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          text('insuranceProvider', 'Travel insurance provider', {
            required: true,
            maxLength: 160,
          }),
          number('insuranceCoverage', 'Medical coverage (EUR)', {
            required: true,
            min: 30000,
            help: 'Schengen rules require at least €30,000 of medical coverage.',
          }),
        ]),
        section('employment', 'Employment and finances', [
          select('employmentStatus', 'Employment status', [
            ['employed', 'Employed'],
            ['self_employed', 'Self-employed'],
            ['student', 'Student'],
            ['retired', 'Retired'],
          ], { required: true }),
          text('employerName', 'Employer or institution', {
            required: true,
            maxLength: 160,
            showIf: { field: 'employmentStatus', equals: 'employed' },
          }),
          number('monthlyIncome', 'Monthly net income (EUR)', {
            required: true,
            min: 0,
            max: 1_000_000,
          }),
          checkbox('declaration', 'I confirm I will not work or overstay during my visit.', {
            required: true,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Biometric photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('travel_insurance', 'Travel medical insurance', { maxSizeMB: 5 }),
        doc('bank_statement', 'Bank statements (last 3 months)', { maxSizeMB: 10 }),
        doc('flight_itinerary', 'Flight itinerary', { maxSizeMB: 5 }),
        doc('accommodation_booking', 'Accommodation booking', { maxSizeMB: 5 }),
        doc('cover_letter', 'Cover letter', {
          required: false,
          description: 'A short letter explaining your travel purpose and itinerary.',
        }),
      ],
      notes: [
        'Schengen visas allow up to 90 days in any 180-day period across the Schengen area.',
        'Travel insurance must cover the full duration of your stay.',
      ],
    },
  },

  {
    countryCode: 'PT',
    visaType: 'digital-nomad',
    name: 'D8 Digital Nomad Visa',
    summary:
      'For remote workers and freelancers who want to live in Portugal while working for non-Portuguese clients.',
    description:
      'The D8 visa is aimed at remote workers with a stable income of at least four times the Portuguese minimum wage. It is usually issued for one year and can be renewed. Applicants must show remote employment, income, accommodation and health insurance.',
    processingTimeMinDays: 30,
    processingTimeMaxDays: 60,
    baseFeeCents: 18000,
    serviceFeeCents: 4900,
    currency: 'EUR',
    validityDays: 365,
    maxStayDays: 365,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'Income requirements are updated periodically. Check the current minimum wage before applying.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('remote_work', 'Remote work and income', [
          text('remoteEmployer', 'Employer or client name', {
            required: true,
            maxLength: 160,
          }),
          country('employerCountry', 'Employer or client country', { required: true }),
          number('monthlyIncome', 'Monthly remote income (EUR)', {
            required: true,
            min: 3480,
            help: 'Must be at least four times the Portuguese minimum wage.',
          }),
          date('contractStartDate', 'Remote contract start date', {
            required: true,
            maxDate: 'today',
          }),
          country('taxResidency', 'Current tax residency', { required: true }),
          text('portfolioUrl', 'Professional profile URL', {
            required: false,
            maxLength: 200,
            pattern: '^https?://.+',
            patternMessage: 'Enter a full URL starting with http:// or https://',
          }),
        ]),
        section('travel', 'Accommodation and insurance', [
          date('arrivalDate', 'Intended arrival date', { required: true, minDate: 'today' }),
          textarea('accommodationAddress', 'Portuguese accommodation address', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          text('insuranceProvider', 'Health insurance provider', {
            required: true,
            maxLength: 160,
          }),
          number('insuranceCoverage', 'Health coverage (EUR)', {
            required: true,
            min: 30000,
          }),
        ]),
        section('background', 'Background and declaration', [
          radio('criminalRecord', 'Do you have a criminal record?', YES_NO, { required: true }),
          textarea('criminalRecordDetails', 'Provide details', {
            required: true,
            minLength: 10,
            maxLength: 800,
            rows: 3,
            showIf: { field: 'criminalRecord', equals: 'yes' },
          }),
          checkbox('declaration', 'I confirm I will maintain remote income and health insurance.', {
            required: true,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('remote_contract', 'Remote employment contract', { maxSizeMB: 8 }),
        doc('income_proof', 'Proof of remote income (last 3 months)', { maxSizeMB: 10 }),
        doc('bank_statement', 'Bank statements (last 3 months)', { maxSizeMB: 10 }),
        doc('health_insurance', 'Health insurance certificate', { maxSizeMB: 5 }),
        doc('accommodation_proof', 'Proof of accommodation', { maxSizeMB: 5 }),
        doc('criminal_record', 'Criminal record certificate', { maxSizeMB: 5 }),
        doc('motivation_letter', 'Motivation letter', {
          required: false,
          description: 'Explain your remote work and why you chose Portugal.',
        }),
      ],
      notes: ['The D8 visa does not grant access to Portuguese social security as an employee.'],
    },
  },

  {
    countryCode: 'JP',
    visaType: 'tourist',
    name: 'Short-Term Tourist Visa',
    summary:
      'For sightseeing, visiting friends and family, or short recreational stays of up to 90 days in Japan.',
    description:
      'Japan issues short-term visitor visas for tourism and family visits. Applications are processed through the Japanese embassy or an authorised visa application centre. A day-by-day itinerary and proof of funds are commonly requested.',
    processingTimeMinDays: 5,
    processingTimeMaxDays: 10,
    baseFeeCents: 300000,
    serviceFeeCents: 1500,
    currency: 'JPY',
    validityDays: 90,
    maxStayDays: 90,
    entryType: 'single',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'Visa-free arrangements depend on nationality and are reviewed regularly.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip details', [
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / sightseeing'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
          ], { required: true }),
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          text('hotelName', 'Hotel or host name', { required: true, maxLength: 160 }),
          textarea('hotelAddress', 'Accommodation address', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          number('fundsJpy', 'Available funds for trip (JPY)', {
            required: true,
            min: 100000,
          }),
          text('guarantorName', 'Guarantor name (if any)', {
            required: false,
            maxLength: 160,
          }),
          tel('guarantorPhone', 'Guarantor phone (if any)', {
            required: false,
            maxLength: 30,
          }),
          checkbox('declaration', 'I confirm my travel purpose and details are accurate.', {
            required: true,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('bank_statement', 'Bank statement', { maxSizeMB: 10 }),
        doc('itinerary', 'Day-by-day itinerary', { maxSizeMB: 5 }),
        doc('guarantor_letter', 'Guarantor letter', {
          required: false,
          description: 'Required if a resident in Japan is sponsoring your stay.',
        }),
      ],
      notes: ['Flight tickets should not be purchased before the visa is issued.'],
    },
  },

  {
    countryCode: 'AE',
    visaType: 'tourist',
    name: 'UAE 30-Day Tourist Visa',
    summary:
      'Single-entry tourist visa for a 30-day visit to the United Arab Emirates.',
    description:
      'The UAE tourist visa is usually processed online within a few working days. Applicants need a passport valid for at least six months, a return ticket and proof of accommodation. Visa validity begins from the date of entry.',
    processingTimeMinDays: 3,
    processingTimeMaxDays: 7,
    baseFeeCents: 35000,
    serviceFeeCents: 4500,
    currency: 'AED',
    validityDays: 60,
    maxStayDays: 30,
    entryType: 'single',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'Eligibility can vary based on residency and previous travel history.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip details', [
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
          ], { required: true }),
          text('hotelName', 'Hotel or host name', { required: true, maxLength: 160 }),
          textarea('hotelAddress', 'Accommodation address', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          radio('hasSponsor', 'Do you have a UAE sponsor?', YES_NO, { required: true }),
          text('sponsorName', 'Sponsor full name', {
            required: true,
            maxLength: 160,
            showIf: { field: 'hasSponsor', equals: 'yes' },
          }),
          tel('sponsorPhone', 'Sponsor phone', {
            required: true,
            maxLength: 30,
            showIf: { field: 'hasSponsor', equals: 'yes' },
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('bank_statement', 'Bank statement', { maxSizeMB: 10 }),
        doc('return_ticket', 'Return flight ticket', { maxSizeMB: 5 }),
      ],
      notes: ['Overstaying results in fines and may lead to an entry ban.'],
    },
  },

  {
    countryCode: 'AU',
    visaType: 'visitor',
    name: 'Visitor Visa (subclass 600)',
    summary:
      'For tourism, visiting family and friends, or business visitor activities in Australia for up to 3 months.',
    description:
      'The subclass 600 visa is Australia’s main visitor visa. Most applications are lodged online and require proof of funds, health insurance and a genuine temporary stay. Some nationalities may be eligible for a faster eVisitor or ETA instead.',
    processingTimeMinDays: 20,
    processingTimeMaxDays: 40,
    baseFeeCents: 19500,
    serviceFeeCents: 3500,
    currency: 'AUD',
    validityDays: 365,
    maxStayDays: 90,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: ['GB', 'US', 'CA', 'JP', 'KR', 'SG', 'MY', 'DE', 'FR', 'IT'],
      notes: 'Citizens of some countries can use the faster eVisitor (651) or ETA (601) instead.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip details', [
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business visitor activity'],
          ], { required: true }),
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          number('fundsAud', 'Available funds for trip (AUD)', {
            required: true,
            min: 5000,
          }),
          radio('visitedAustralia', 'Have you visited Australia before?', YES_NO, {
            required: true,
          }),
          checkbox('healthDeclaration', 'I declare I meet Australia’s health and character requirements.', {
            required: true,
          }),
        ]),
        section('employment', 'Employment', [
          select('employmentStatus', 'Employment status', [
            ['employed', 'Employed'],
            ['self_employed', 'Self-employed'],
            ['student', 'Student'],
            ['retired', 'Retired'],
          ], { required: true }),
          text('employerName', 'Employer name', {
            required: true,
            maxLength: 160,
            showIf: { field: 'employmentStatus', equals: 'employed' },
          }),
          number('monthlyIncome', 'Monthly income (AUD)', {
            required: true,
            min: 0,
            max: 1_000_000,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('bank_statement', 'Bank statements (last 3 months)', { maxSizeMB: 10 }),
        doc('itinerary', 'Travel itinerary', { maxSizeMB: 5 }),
        doc('health_insurance', 'Travel health insurance', {
          required: false,
          maxSizeMB: 5,
        }),
      ],
      notes: ['The visa does not guarantee entry; border officers make the final decision.'],
    },
  },

  {
    countryCode: 'IN',
    visaType: 'tourist',
    name: 'e-Tourist Visa',
    summary:
      'Online tourist visa for short visits to India, available for many nationalities with a fast e-visa process.',
    description:
      'The Indian e-Tourist visa is applied for entirely online and is usually processed within a few working days. It is valid for 90 days per visit and can be used for tourism, sightseeing and visiting friends or family.',
    processingTimeMinDays: 3,
    processingTimeMaxDays: 5,
    baseFeeCents: 2500,
    serviceFeeCents: 1500,
    currency: 'USD',
    validityDays: 365,
    maxStayDays: 90,
    entryType: 'multiple',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'E-visa eligibility and fees vary by nationality. Check the official portal before applying.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip details', [
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          select('portOfArrival', 'Port of arrival', [
            ['DEL', 'Delhi (DEL)'],
            ['BOM', 'Mumbai (BOM)'],
            ['BLR', 'Bengaluru (BLR)'],
            ['MAA', 'Chennai (MAA)'],
            ['CCU', 'Kolkata (CCU)'],
            ['HYD', 'Hyderabad (HYD)'],
          ], { required: true }),
          textarea('addressInIndia', 'Address in India', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / sightseeing'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
          ], { required: true }),
          number('fundsUsd', 'Available funds (USD)', { required: true, min: 500 }),
        ]),
        section('background', 'Background and declaration', [
          radio('criminalHistory', 'Have you ever been convicted of a criminal offence?', YES_NO, {
            required: true,
          }),
          textarea('criminalDetails', 'Provide details', {
            required: true,
            minLength: 10,
            maxLength: 800,
            rows: 3,
            showIf: { field: 'criminalHistory', equals: 'yes' },
          }),
          checkbox('declaration', 'I confirm the information provided is accurate.', {
            required: true,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('return_ticket', 'Return flight ticket', { maxSizeMB: 5 }),
        doc('bank_statement', 'Bank statement', { required: false, maxSizeMB: 10 }),
      ],
      notes: ['Apply at least 4 days before departure.', 'The e-visa must be printed and carried with your passport.'],
    },
  },

  {
    countryCode: 'TH',
    visaType: 'tourist',
    name: 'Tourist Visa',
    summary:
      'For tourism and family visits to Thailand for up to 60 days, with an option to extend locally.',
    description:
      'The Thai tourist visa is suitable for travellers who need to stay longer than the visa-exemption period. Applications require proof of funds, accommodation and onward travel. Processing is usually quick at Thai embassies and consulates.',
    processingTimeMinDays: 5,
    processingTimeMaxDays: 10,
    baseFeeCents: 200000,
    serviceFeeCents: 1000,
    currency: 'THB',
    validityDays: 90,
    maxStayDays: 60,
    entryType: 'single',
    eligibility: {
      default: 'eligible',
      excluded: ['KP'],
      eta: [],
      notes: 'Visa exemption rules change frequently; confirm before booking.',
    },
    requirements: {
      schemaVersion: 1,
      sections: [
        personalSection(),
        section('travel', 'Trip details', [
          date('arrivalDate', 'Arrival date', { required: true, minDate: 'today' }),
          date('departureDate', 'Departure date', { required: true, minDate: 'today' }),
          select('purpose', 'Purpose of visit', [
            ['tourism', 'Tourism / holiday'],
            ['family', 'Visiting family or friends'],
            ['business', 'Business'],
          ], { required: true }),
          text('accommodationName', 'Hotel or host name', { required: true, maxLength: 160 }),
          textarea('accommodationAddress', 'Accommodation address', {
            required: true,
            minLength: 10,
            maxLength: 300,
            rows: 2,
          }),
          number('fundsThb', 'Available funds (THB)', {
            required: true,
            min: 20000,
          }),
          checkbox('declaration', 'I confirm I will comply with Thai immigration rules.', {
            required: true,
          }),
        ]),
        contactSection(),
      ],
      documents: [
        doc('passport_scan', 'Passport bio page', { maxSizeMB: 5 }),
        doc('photo', 'Passport-style photograph', {
          accept: ['image/jpeg', 'image/png'],
          maxSizeMB: 2,
        }),
        doc('bank_statement', 'Bank statement', { maxSizeMB: 10 }),
        doc('return_ticket', 'Return or onward ticket', { maxSizeMB: 5 }),
      ],
      notes: ['Travellers may be asked to show funds and onward travel at the border.'],
    },
  },
];

/* ===========================================================================
 * Demo accounts (development only)
 * ========================================================================= */
export const DEMO_USERS = [
  {
    email: 'admin@visaflow.dev',
    password: 'Admin@12345',
    fullName: 'Amara Okafor',
    nationalityCode: 'NG',
    role: 'admin',
  },
  {
    email: 'agent@visaflow.dev',
    password: 'Agent@12345',
    fullName: 'Daniel Weber',
    nationalityCode: 'DE',
    role: 'agent',
  },
  {
    email: 'applicant@visaflow.dev',
    password: 'Applicant@12345',
    fullName: 'Ayesha Khan',
    nationalityCode: 'PK',
    role: 'applicant',
  },
  {
    email: 'priya@visaflow.dev',
    password: 'Applicant@12345',
    fullName: 'Priya Sharma',
    nationalityCode: 'IN',
    role: 'applicant',
  },
];

const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
const inDays = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const inYears = (years) => {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() + years);
  return date.toISOString().slice(0, 10);
};

export const DEMO_APPLICATIONS = [
  {
    reference: 'VSA-2026-DEMO01',
    userEmail: 'applicant@visaflow.dev',
    countryCode: 'US',
    visaType: 'tourist',
    status: 'under_review',
    assignedAgentEmail: 'agent@visaflow.dev',
    paymentStatus: 'paid',
    payment: {
      method: 'credit_card',
      cardBrand: 'Visa',
      cardLast4: '4242',
      cardholderName: 'Ayesha Khan',
    },
    createdDaysAgo: 6,
    submittedDaysAgo: 5,
    data: {
      fullName: 'Ayesha Khan',
      dateOfBirth: '1994-06-12',
      nationality: 'PK',
      passportNumber: 'AB1234567',
      passportExpiry: inYears(5),
      gender: 'female',
      maritalStatus: 'single',
      purpose: 'tourism',
      intendedArrivalDate: inDays(30),
      intendedDepartureDate: inDays(44),
      usAddress: '1200 Ocean Drive, Miami Beach, FL 33139',
      previousUsVisa: 'no',
      criminalHistory: 'no',
      overstay: 'no',
      email: 'applicant@visaflow.dev',
      phone: '+92 300 1234567',
      homeAddress: 'House 12, Street 4, Clifton, Karachi 75600',
    },
    history: [
      { to: 'draft', daysAgo: 6, note: 'Application started', byEmail: 'applicant@visaflow.dev' },
      { to: 'submitted', daysAgo: 5, note: 'Application submitted for review', byEmail: 'applicant@visaflow.dev' },
      { to: 'under_review', daysAgo: 4, note: 'Documents received — reviewing financial evidence.', byEmail: 'agent@visaflow.dev' },
    ],
    documents: [
      { slotKey: 'passport_scan', status: 'verified' },
      { slotKey: 'photo', status: 'verified' },
      { slotKey: 'bank_statement', status: 'pending' },
    ],
  },
  {
    reference: 'VSA-2026-DEMO02',
    userEmail: 'applicant@visaflow.dev',
    countryCode: 'GB',
    visaType: 'tourist',
    status: 'approved',
    assignedAgentEmail: 'agent@visaflow.dev',
    paymentStatus: 'paid',
    payment: {
      method: 'net_banking',
      bankCode: 'BARC_GB',
      bankName: 'Barclays',
    },
    createdDaysAgo: 24,
    submittedDaysAgo: 23,
    decidedDaysAgo: 6,
    decisionNote: 'Approved. Your passport will be ready for collection within 5 working days.',
    data: {
      fullName: 'Ayesha Khan',
      dateOfBirth: '1994-06-12',
      nationality: 'PK',
      passportNumber: 'AB1234567',
      passportExpiry: inYears(5),
      gender: 'female',
      arrivalDate: inDays(10),
      departureDate: inDays(22),
      purpose: 'tourism',
      accommodationName: 'The Z Hotel Soho',
      accommodationAddress: '17 Moor Street, London W1D 5AP, United Kingdom',
      fundingSource: 'savings',
      employmentStatus: 'employed',
      employerName: 'Northstar Logistics',
      jobTitle: 'Operations Manager',
      monthlyIncome: 3400,
      previousUkVisits: 'no',
      email: 'applicant@visaflow.dev',
      phone: '+92 300 1234567',
      homeAddress: 'House 12, Street 4, Clifton, Karachi 75600',
    },
    history: [
      { to: 'draft', daysAgo: 24, note: 'Application started', byEmail: 'applicant@visaflow.dev' },
      { to: 'submitted', daysAgo: 23, note: 'Application submitted for review', byEmail: 'applicant@visaflow.dev' },
      { to: 'under_review', daysAgo: 21, note: 'Documents verified.', byEmail: 'agent@visaflow.dev' },
      { to: 'approved', daysAgo: 6, note: 'Approved. Your passport will be ready for collection within 5 working days.', byEmail: 'agent@visaflow.dev' },
    ],
    documents: [
      { slotKey: 'passport_scan', status: 'verified' },
      { slotKey: 'photo', status: 'verified' },
      { slotKey: 'bank_statement', status: 'verified' },
      { slotKey: 'employment_letter', status: 'verified' },
      { slotKey: 'accommodation_booking', status: 'verified' },
    ],
  },
  {
    reference: 'VSA-2026-DEMO03',
    userEmail: 'applicant@visaflow.dev',
    countryCode: 'CA',
    visaType: 'visitor',
    status: 'draft',
    paymentStatus: 'unpaid',
    createdDaysAgo: 1,
    data: {
      fullName: 'Ayesha Khan',
      dateOfBirth: '1994-06-12',
      nationality: 'PK',
    },
    history: [
      { to: 'draft', daysAgo: 1, note: 'Application started', byEmail: 'applicant@visaflow.dev' },
    ],
    documents: [],
  },
  {
    reference: 'VSA-2026-DEMO04',
    userEmail: 'priya@visaflow.dev',
    countryCode: 'DE',
    visaType: 'tourist',
    status: 'submitted',
    paymentStatus: 'paid',
    payment: {
      method: 'debit_card',
      cardBrand: 'Mastercard',
      cardLast4: '4444',
      cardholderName: 'Priya Sharma',
    },
    createdDaysAgo: 3,
    submittedDaysAgo: 2,
    data: {
      fullName: 'Priya Sharma',
      dateOfBirth: '1990-02-18',
      nationality: 'IN',
      passportNumber: 'P9876543',
      passportExpiry: inYears(6),
      arrivalDate: inDays(66),
      departureDate: inDays(79),
      purpose: 'tourism',
      accommodationName: 'Hotel Adlon Kempinski',
      accommodationAddress: 'Unter den Linden 77, 10117 Berlin, Germany',
      insuranceProvider: 'SafeTravel Global',
      insuranceCoverage: 50000,
      employmentStatus: 'employed',
      employerName: 'Infosys Limited',
      monthlyIncome: 4200,
      declaration: true,
      email: 'priya@visaflow.dev',
      phone: '+91 98765 43210',
      homeAddress: '42 MG Road, Bengaluru, Karnataka 560001',
    },
    history: [
      { to: 'draft', daysAgo: 3, note: 'Application started', byEmail: 'priya@visaflow.dev' },
      { to: 'submitted', daysAgo: 2, note: 'Application submitted for review', byEmail: 'priya@visaflow.dev' },
    ],
    documents: [
      { slotKey: 'passport_scan', status: 'pending' },
      { slotKey: 'photo', status: 'pending' },
      { slotKey: 'travel_insurance', status: 'pending' },
      { slotKey: 'bank_statement', status: 'pending' },
      { slotKey: 'flight_itinerary', status: 'pending' },
      { slotKey: 'accommodation_booking', status: 'pending' },
    ],
  },
  {
    reference: 'VSA-2026-DEMO05',
    userEmail: 'priya@visaflow.dev',
    countryCode: 'JP',
    visaType: 'tourist',
    status: 'additional_info_required',
    assignedAgentEmail: 'agent@visaflow.dev',
    paymentStatus: 'paid',
    payment: {
      method: 'net_banking',
      bankCode: 'MUFG_JP',
      bankName: 'MUFG Bank',
    },
    createdDaysAgo: 12,
    submittedDaysAgo: 10,
    decisionNote:
      'Please upload a bank statement from the last 30 days and a clearer copy of your passport bio page.',
    data: {
      fullName: 'Priya Sharma',
      dateOfBirth: '1990-02-18',
      nationality: 'IN',
      passportNumber: 'P9876543',
      passportExpiry: inYears(6),
      purpose: 'tourism',
      arrivalDate: inDays(87),
      departureDate: inDays(97),
      hotelName: 'Shiba Park Hotel',
      hotelAddress: '1-5-10 Shibakoen, Minato City, Tokyo 105-0011',
      fundsJpy: 280000,
      declaration: true,
      email: 'priya@visaflow.dev',
      phone: '+91 98765 43210',
      homeAddress: '42 MG Road, Bengaluru, Karnataka 560001',
    },
    history: [
      { to: 'draft', daysAgo: 12, note: 'Application started', byEmail: 'priya@visaflow.dev' },
      { to: 'submitted', daysAgo: 10, note: 'Application submitted for review', byEmail: 'priya@visaflow.dev' },
      { to: 'under_review', daysAgo: 9, note: 'Review started.', byEmail: 'agent@visaflow.dev' },
      { to: 'additional_info_required', daysAgo: 2, note: 'Please upload a bank statement from the last 30 days and a clearer copy of your passport bio page.', byEmail: 'agent@visaflow.dev' },
    ],
    documents: [
      { slotKey: 'passport_scan', status: 'rejected', reason: 'The image is blurry. Upload a clearer colour scan.' },
      { slotKey: 'photo', status: 'verified' },
      { slotKey: 'bank_statement', status: 'rejected', reason: 'Statement is older than 30 days.' },
      { slotKey: 'itinerary', status: 'verified' },
    ],
  },
  {
    // UPI is enabled for India, the UAE and Vietnam. This draft makes the UPI
    // checkout easy to try without creating a new application first.
    reference: 'VSA-2026-DEMO06',
    userEmail: 'priya@visaflow.dev',
    countryCode: 'IN',
    visaType: 'tourist',
    status: 'draft',
    paymentStatus: 'unpaid',
    createdDaysAgo: 0,
    data: {
      fullName: 'Priya Sharma',
      dateOfBirth: '1990-02-18',
      nationality: 'IN',
      passportNumber: 'P9876543',
      passportExpiry: inYears(6),
      gender: 'female',
      maritalStatus: 'single',
      arrivalDate: inDays(20),
      departureDate: inDays(30),
      portOfArrival: 'BLR',
      addressInIndia: '42 MG Road, Bengaluru, Karnataka 560001',
      purpose: 'tourism',
      fundsUsd: 2400,
      criminalHistory: 'no',
      declaration: true,
      email: 'priya@visaflow.dev',
      phone: '+91 98765 43210',
      homeAddress: '42 MG Road, Bengaluru, Karnataka 560001',
    },
    history: [
      { to: 'draft', daysAgo: 0, note: 'Application started', byEmail: 'priya@visaflow.dev' },
    ],
    documents: [
      { slotKey: 'passport_scan', status: 'pending' },
      { slotKey: 'photo', status: 'pending' },
      { slotKey: 'return_ticket', status: 'pending' },
    ],
  },
];

export { daysAgo };

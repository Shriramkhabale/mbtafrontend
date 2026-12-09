export const BIODATA_TYPES = [
  { id: 'matrimonial', label: 'Matrimonial Biodata', desc: 'For marriage proposals (includes religious & partner preference sections)' },
  { id: 'general', label: 'General Biodata', desc: 'For personal and family information' },
  { id: 'professional', label: 'Professional Biodata', desc: 'For career, education, and job applications' }
];

export const BIODATA_TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'Traditional Indian biodata with clean white background and blue section headings.',
    pricing: 'Free',
    mainColor: '#1d4ed8',
    headingColor: '#1d4ed8',
    fontFamily: 'Georgia, serif',
    borderStyle: 'solid'
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'Elegant green header with structured layout and modern typography.',
    pricing: 'Free',
    mainColor: '#15803d',
    headingColor: '#15803d',
    fontFamily: 'Inter, system-ui, sans-serif',
    borderStyle: 'none'
  },
  {
    id: 'royal',
    name: 'Royal',
    description: 'Cream ivory background with maroon & golden accents and decorative borders.',
    pricing: 'Free',
    mainColor: '#7f1d1d',
    headingColor: '#92400e',
    fontFamily: 'Georgia, serif',
    borderStyle: 'double'
  },
  {
    id: 'traditional',
    name: 'Traditional Indian',
    description: 'Classic maroon and gold combination with clearly separated personal & family details.',
    pricing: 'Free',
    mainColor: '#881337',
    headingColor: '#881337',
    fontFamily: 'Palatino Linotype, Georgia, serif',
    borderStyle: 'solid'
  },
  {
    id: 'elegant',
    name: 'Elegant',
    description: 'Minimal premium appearance with refined typography and balanced whitespace.',
    pricing: 'Free',
    mainColor: '#334155',
    headingColor: '#0f172a',
    fontFamily: 'Palatino Linotype, Georgia, serif',
    borderStyle: 'thin'
  },
  {
    id: 'premium-matrimonial',
    name: 'Premium Matrimonial',
    description: 'Attractive matrimonial layout with prominent photo and partner preferences.',
    pricing: 'Free',
    mainColor: '#be123c',
    headingColor: '#be123c',
    fontFamily: 'Inter, system-ui, sans-serif',
    borderStyle: 'solid'
  },
  {
    id: 'simple',
    name: 'Simple One Page',
    description: 'Compact one-page layout with easy-to-read rows and minimal decorations.',
    pricing: 'Free',
    mainColor: '#1e293b',
    headingColor: '#1e293b',
    fontFamily: 'Arial, Helvetica, sans-serif',
    borderStyle: 'none'
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'Modern career-focused layout highlighting education, occupation, and achievements.',
    pricing: 'Free',
    mainColor: '#0369a1',
    headingColor: '#0369a1',
    fontFamily: 'Segoe UI, system-ui, sans-serif',
    borderStyle: 'thin'
  },
  {
    id: 'floral',
    name: 'Floral',
    description: 'Soft floral decorative accents with an elegant rose colour palette.',
    pricing: 'Free',
    mainColor: '#9d174d',
    headingColor: '#9d174d',
    fontFamily: 'Georgia, serif',
    borderStyle: 'double'
  },
  {
    id: 'executive',
    name: 'Executive',
    description: 'Premium formal appearance with structured sections and crisp typography.',
    pricing: 'Free',
    mainColor: '#1e3a8a',
    headingColor: '#1e3a8a',
    fontFamily: 'Inter, system-ui, sans-serif',
    borderStyle: 'solid'
  }
];

export const DEFAULT_BIODATA_SECTIONS = [
  'personal',
  'religious',
  'education',
  'occupation',
  'family',
  'partner',
  'contact',
  'additional'
];

export const DEFAULT_BIODATA_DESIGN = {
  mainColor: '#1d4ed8',
  headingColor: '#1d4ed8',
  fontFamily: 'Georgia, serif',
  fontSize: 'medium', // small | medium | large
  photoSize: 'medium', // small | medium | large
  photoAlign: 'right', // left | right | center
  sectionSpacing: 'normal', // compact | normal | relaxed
  borderStyle: 'solid', // none | thin | solid | double
  sectionOrder: DEFAULT_BIODATA_SECTIONS
};

export const EMPTY_BIODATA_DATA = {
  personal: {
    fullName: '',
    photo: '',
    dob: '',
    age: '',
    gender: '',
    height: '',
    weight: '',
    bloodGroup: '',
    complexion: '',
    maritalStatus: '',
    nationality: 'Indian',
    motherTongue: '',
    languagesKnown: '',
    currentAddress: '',
    contactNumber: '',
    email: ''
  },
  religious: {
    religion: '',
    caste: '',
    subCaste: '',
    gotra: '',
    rashi: '',
    nakshatra: '',
    manglik: '',
    horoscope: ''
  },
  education: [],
  occupation: {
    occupation: '',
    designation: '',
    company: '',
    employmentType: '',
    workLocation: '',
    annualIncome: '',
    businessDetails: ''
  },
  family: {
    fatherName: '',
    fatherOccupation: '',
    motherName: '',
    motherOccupation: '',
    brothers: '',
    sisters: '',
    siblingsMarital: '',
    familyType: '',
    familyValues: '',
    familyBackground: '',
    nativePlace: ''
  },
  partner: {
    ageRange: '',
    heightRange: '',
    education: '',
    profession: '',
    location: '',
    familyBackground: '',
    expectations: ''
  },
  contact: {
    personName: '',
    relationship: '',
    mobile: '',
    altMobile: '',
    email: '',
    address: ''
  },
  additional: {
    hobbies: '',
    interests: '',
    achievements: '',
    personality: '',
    aboutMe: '',
    lifestyle: '',
    languages: '',
    otherInfo: ''
  }
};

export const SAMPLE_BIODATA_DATA = {
  personal: {
    fullName: 'Ananya Deshmukh',
    photo: '',
    dob: '1997-05-14',
    age: '29 Years',
    gender: 'Female',
    height: '5 ft 5 in',
    weight: '',
    bloodGroup: 'O+',
    complexion: 'Fair',
    maritalStatus: 'Unmarried',
    nationality: 'Indian',
    motherTongue: 'Marathi',
    languagesKnown: 'Marathi, English, Hindi',
    currentAddress: 'Kothrud, Pune, Maharashtra',
    contactNumber: '+91 98765 43210',
    email: 'ananya.d@example.com'
  },
  religious: {
    religion: 'Hindu',
    caste: 'Maratha',
    subCaste: '',
    gotra: 'Kashyap',
    rashi: 'Simha',
    nakshatra: 'Magha',
    manglik: 'No',
    horoscope: ''
  },
  education: [
    {
      qualification: 'Post Graduation',
      degree: 'MBA',
      specialization: 'Finance',
      institution: 'Symbiosis Institute of Management',
      university: 'SIU Pune',
      passingYear: '2021',
      score: '8.6 CGPA'
    },
    {
      qualification: 'Graduation',
      degree: 'B.Com',
      specialization: 'Accounting',
      institution: 'Fergusson College',
      university: 'SPPU',
      passingYear: '2019',
      score: '78%'
    }
  ],
  occupation: {
    occupation: 'Private Sector',
    designation: 'Senior Financial Analyst',
    company: 'FinEdge Advisory Pvt. Ltd.',
    employmentType: 'Full-time',
    workLocation: 'Pune',
    annualIncome: '14 LPA',
    businessDetails: ''
  },
  family: {
    fatherName: 'Rajesh Deshmukh',
    fatherOccupation: 'Civil Engineer (Govt. Service)',
    motherName: 'Sunita Deshmukh',
    motherOccupation: 'Homemaker',
    brothers: '1 (Unmarried)',
    sisters: '1 (Married)',
    siblingsMarital: 'Sister married & settled in Mumbai',
    familyType: 'Nuclear',
    familyValues: 'Moderate',
    familyBackground: 'Well-educated, cultured family',
    nativePlace: 'Satara, Maharashtra'
  },
  partner: {
    ageRange: '28 – 32 Years',
    heightRange: '5 ft 8 in – 6 ft 1 in',
    education: 'Graduate / Post Graduate',
    profession: 'Well-settled Engineer / Management / Govt. Officer',
    location: 'Pune / Mumbai / Bengaluru',
    familyBackground: 'Educated and supportive family',
    expectations: 'Understanding, caring, and family-oriented partner.'
  },
  contact: {
    personName: 'Rajesh Deshmukh',
    relationship: 'Father',
    mobile: '+91 98220 11223',
    altMobile: '',
    email: 'rajesh.deshmukh@example.com',
    address: 'Kothrud, Pune, Maharashtra'
  },
  additional: {
    hobbies: 'Classical Music, Reading, Travelling',
    interests: 'Cooking, Yoga',
    achievements: 'University Rank Holder in B.Com',
    personality: '',
    aboutMe: 'Cheerful, family-oriented, and career-focused individual.',
    lifestyle: 'Vegetarian',
    languages: '',
    otherInfo: ''
  }
};

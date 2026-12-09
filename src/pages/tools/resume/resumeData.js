export const RESUME_TEMPLATES = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'Traditional single-column layout with blue accent and clear section rules.',
    pricing: 'Free',
    defaultAccent: '#1d4ed8',
    fontFamily: 'Georgia, serif'
  },
  {
    id: 'modern',
    name: 'Modern',
    description: 'Bold coloured header with a clean two-column sidebar for IT & corporate roles.',
    pricing: 'Free',
    defaultAccent: '#0284c7',
    fontFamily: 'Inter, system-ui, sans-serif'
  },
  {
    id: 'minimal',
    name: 'Minimal',
    description: 'Crisp black-and-white ATS-friendly structure ideal for one-page resumes.',
    pricing: 'Free',
    defaultAccent: '#111827',
    fontFamily: 'Arial, Helvetica, sans-serif'
  },
  {
    id: 'professional',
    name: 'Professional',
    description: 'Corporate two-column hierarchy with a subtle tinted sidebar.',
    pricing: 'Free',
    defaultAccent: '#1e3a8a',
    fontFamily: 'Segoe UI, system-ui, sans-serif'
  },
  {
    id: 'executive',
    name: 'Executive',
    description: 'Premium leadership layout with refined typography and executive summary callout.',
    pricing: 'Free',
    defaultAccent: '#334155',
    fontFamily: 'Georgia, serif'
  },
  {
    id: 'technical',
    name: 'Technical',
    description: 'Developer-focused layout highlighting technical skills and engineering projects.',
    pricing: 'Free',
    defaultAccent: '#0f766e',
    fontFamily: 'Consolas, monospace'
  },
  {
    id: 'fresher',
    name: 'Fresher',
    description: 'Education-first design showcasing academic scores, projects, and internships.',
    pricing: 'Free',
    defaultAccent: '#0369a1',
    fontFamily: 'Inter, system-ui, sans-serif'
  },
  {
    id: 'creative',
    name: 'Creative',
    description: 'Full-height coloured sidebar with balanced visual contrast for creative roles.',
    pricing: 'Free',
    defaultAccent: '#ea580c',
    fontFamily: 'Trebuchet MS, sans-serif'
  },
  {
    id: 'elegant',
    name: 'Elegant',
    description: 'Minimalist luxury typography with generous spacing and fine hairline dividers.',
    pricing: 'Free',
    defaultAccent: '#7c2d12',
    fontFamily: 'Palatino Linotype, Georgia, serif'
  },
  {
    id: 'compact',
    name: 'Compact',
    description: 'Space-efficient 60/40 grid built to fit extensive experience onto fewer pages.',
    pricing: 'Free',
    defaultAccent: '#4338ca',
    fontFamily: 'Arial, sans-serif'
  }
];

export const DEFAULT_SECTION_ORDER = [
  'summary',
  'experience',
  'education',
  'skills',
  'projects',
  'certifications',
  'additional'
];

export const DEFAULT_DESIGN_SETTINGS = {
  accentColor: '#1d4ed8',
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: 'medium', // small | medium | large
  sectionSpacing: 'normal', // compact | normal | relaxed
  showPhoto: true,
  sectionOrder: DEFAULT_SECTION_ORDER
};

export const EMPTY_RESUME_DATA = {
  personal: {
    fullName: '',
    jobTitle: '',
    mobile: '',
    email: '',
    city: '',
    state: '',
    country: '',
    linkedin: '',
    github: '',
    portfolio: '',
    photo: ''
  },
  summary: '',
  experience: [],
  education: [],
  skills: [],
  projects: [],
  certifications: [],
  additional: {
    internships: [],
    achievements: [],
    awards: [],
    languages: [],
    hobbies: [],
    volunteer: [],
    publications: [],
    references: []
  }
};

export const SUMMARY_SUGGESTIONS = [
  'Results-driven Software Engineer with 3+ years of experience building scalable web applications using React, Node.js, and cloud technologies.',
  'Motivated Computer Science graduate with strong foundations in data structures, full-stack development, and hands-on project experience.',
  'Detail-oriented Operations & Customer Support Specialist skilled in process optimization, client communication, and team coordination.'
];

export const SAMPLE_RESUME_DATA = {
  personal: {
    fullName: 'Aarav Sharma',
    jobTitle: 'Senior Software Engineer',
    mobile: '+91 98765 43210',
    email: 'aarav.sharma@example.com',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    linkedin: 'linkedin.com/in/aaravsharma',
    github: 'github.com/aaravsharma',
    portfolio: 'aaravsharma.dev',
    photo: ''
  },
  summary:
    'Full-stack software engineer with 5+ years of experience designing high-availability web platforms, RESTful APIs, and modern React interfaces.',
  experience: [
    {
      company: 'TechNova Solutions',
      jobTitle: 'Senior Software Engineer',
      employmentType: 'Full-time',
      location: 'Bengaluru, IN',
      startDate: 'Jan 2022',
      endDate: 'Present',
      current: true,
      responsibilities: 'Led frontend architecture in React and mentored 4 junior developers.',
      achievements: 'Reduced page load latency by 42% across core customer dashboards.'
    },
    {
      company: 'CloudPulse Systems',
      jobTitle: 'Software Developer',
      employmentType: 'Full-time',
      location: 'Pune, IN',
      startDate: 'Jun 2019',
      endDate: 'Dec 2021',
      current: false,
      responsibilities: 'Built Node.js microservices and automated CI/CD deployment pipelines.',
      achievements: 'Delivered 99.95% uptime for payment webhook processing.'
    }
  ],
  education: [
    {
      institution: 'RV College of Engineering',
      degree: 'B.E. in Computer Science',
      specialization: 'Software Engineering',
      university: 'VTU',
      startYear: '2015',
      passingYear: '2019',
      score: '8.7 CGPA',
      location: 'Bengaluru'
    }
  ],
  skills: [
    { category: 'Frontend', name: 'React.js, TypeScript, HTML5, CSS3', level: 'Expert' },
    { category: 'Backend', name: 'Node.js, Express, MongoDB, PostgreSQL', level: 'Advanced' },
    { category: 'Tools', name: 'Git, Docker, AWS, CI/CD', level: 'Intermediate' }
  ],
  projects: [
    {
      name: 'SmartQueue Portal',
      technologies: 'React, Node.js, Redis',
      description: 'Real-time token and queue management system for service centers.',
      link: 'github.com/aaravsharma/smartqueue',
      contributions: 'Architected WebSocket updates and reduced wait-time reporting lag.'
    }
  ],
  certifications: [
    {
      name: 'AWS Certified Developer – Associate',
      organization: 'Amazon Web Services',
      date: '2023',
      url: ''
    }
  ],
  additional: {
    internships: [],
    achievements: ['Winner – National Smart India Hackathon 2018'],
    awards: [],
    languages: ['English', 'Hindi', 'Kannada'],
    hobbies: ['Open Source', 'Chess'],
    volunteer: [],
    publications: [],
    references: []
  }
};

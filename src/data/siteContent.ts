export const MEDIA = {
  contactVideo: 'https://www.draftly.space/preset-sites/kai-moreno/media/contact.mp4',
  heroVideo: 'https://www.draftly.space/preset-sites/kai-moreno/media/hero.mp4',
  aboutPortrait: 'https://www.draftly.space/preset-sites/kai-moreno/media/about-portrait.jpg',
  contactHand: 'https://www.draftly.space/preset-sites/kai-moreno/media/contact-hand.jpg',
  heroStill: 'https://www.draftly.space/preset-sites/kai-moreno/media/hero-still.jpg',
  labDissolve: 'https://www.draftly.space/preset-sites/kai-moreno/media/lab-dissolve.jpg',
  lily2: 'https://www.draftly.space/preset-sites/kai-moreno/media/lily-2.jpg',
  servicesObjects: 'https://www.draftly.space/preset-sites/kai-moreno/media/services-objects.jpg',
  work01Headphones: 'https://www.draftly.space/preset-sites/kai-moreno/media/work-01-headphones.jpg',
  work02Perfume: 'https://www.draftly.space/preset-sites/kai-moreno/media/work-02-perfume.jpg',
  work03Retro: 'https://www.draftly.space/preset-sites/kai-moreno/media/work-03-retro.jpg',
  work04Koi: 'https://www.draftly.space/preset-sites/kai-moreno/media/work-04-koi.jpg',
} as const;

export type ProjectTag = 'All' | 'Product' | 'Interactive' | 'Installation';

export interface ProjectStep {
  number: string;
  title: string;
  description: string;
}

export interface ProjectMetric {
  value: number;
  decimals?: number;
  suffix: string;
  label: string;
}

export interface ProjectItem {
  slug: string;
  number: string;
  indexLabel: string;
  title: string;
  kind: string;
  tag: Exclude<ProjectTag, 'All'>;
  year: string;
  client: string;
  role: string;
  stack: string;
  image: string;
  imagePos: string;
  imageAlt: string;
  figureLabel: string;
  summary: string;
  brief: string[];
  steps: ProjectStep[];
  results: ProjectMetric[];
  frames: Array<{ src: string; alt: string; caption: string }>;
  quote: {
    text: string;
    author: string;
  };
}

export interface ServiceItem {
  number: string;
  duration: string;
  title: string;
  description: string;
  deliverables: string[];
  price: string;
  objectAlt: string;
  /** Sprite crop offset in services-objects.jpg */
  cropIndex: 0 | 1 | 2;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const SITE_BRAND = {
  name: 'KAI MORENO',
  fullTitle: 'KAI MORENO — Creative Developer Portfolio',
  subtitle: 'KAI MORENO — Creative developer & 3D designer, Lisbon',
  city: 'Lisbon',
  timezone: 'Europe/Lisbon',
  coordinates: '38.7223° N, 9.1393° W',
  emailUser: 'hello@',
  emailDomain: 'kaimoreno.studio',
  emailFull: 'hello@kaimoreno.studio',
  availabilityShort: 'Available Q1',
  availabilityLong: 'Booking Q1 2027',
  copyright: '© 2026 KAI MORENO',
  colophon: 'Built with three.js and too much coffee',
  footerBio: 'Creative developer and 3D designer. Lisbon, working everywhere.',
} as const;

export const HERO_COPY = {
  eyebrow: 'Creative developer — Lisbon — available Q1',
  headlineBefore: 'I build things that',
  headlineAccent: 'feel alive',
  headlinePunctuation: '.',
  subhead:
    'Interactive 3D sites, product visuals and generative systems for brands that want to be remembered. One person, studio standards.',
  ctaPrimary: 'See the work',
  ctaSecondary: 'Say hello',
  objectTag: 'OBJ_01 / LILIUM.CHROME',
  particlesLabel: 'PARTICLES',
  particleTotal: 2400,
  stats: [
    { value: '64', label: 'Launches' },
    { value: '9', label: 'Years' },
    { value: '11', label: 'Awards' },
    { value: '97', label: 'Lighthouse' },
  ],
} as const;

export const WORK_SECTION_COPY = {
  index: '(01)',
  kicker: 'Selected work',
  headingLead: 'Selected',
  headingAccent: 'work',
  subhead:
    'Four projects from the last two years. Hover a row to preview it, click to read the case study.',
  viewAllLabel: 'View all work',
  pageKicker: 'Work',
  pageHeadingLead: 'Work that',
  pageHeadingAccent: 'moves',
  pageSubhead:
    'Launch sites, configurators and installations. Each one started as a sketch and a performance budget.',
  filters: ['All', 'Product', 'Interactive', 'Installation'] as ProjectTag[],
};

export const PROJECTS: ProjectItem[] = [
  {
    slug: 'oto-reverb',
    number: '01',
    indexLabel: '01 / 04',
    title: 'Oto Reverb',
    kind: 'Product launch · WebGL',
    tag: 'Product',
    year: '2026',
    client: 'Oto Audio',
    role: 'Creative dev, 3D, art direction',
    stack: 'three.js, GSAP, Blender, Vite',
    image: MEDIA.work01Headphones,
    imagePos: '50% 50%',
    imageAlt:
      'Oto Reverb: Chrome over-ear headphones wrapped in a liquid-metal ribbon dissolving into bright particles.',
    figureLabel: 'FIG.01 — OTO REVERB',
    summary:
      'A launch site where the headphones unravel into 40,000 particles and re-form to the beat of the track you play.',
    brief: [
      'Oto Audio wanted the launch of its first over-ear headphones to feel like the sound itself, not like another product carousel. The brief: one page, one object, nothing generic.',
      'I modelled the headphones in Blender, drove a liquid-chrome ribbon around them with a curve rig, and rebuilt the whole sequence in the browser as a GPU particle system that listens to the audio analyser.',
    ],
    steps: [
      {
        number: '01',
        title: 'Sketch the feeling',
        description:
          'Two days of loops and mood frames until the team could say what the page should feel like in one word: weightless.',
      },
      {
        number: '02',
        title: 'Model and rig',
        description:
          'Hard-surface model, ribbon on a curve rig, baked to a texture so the browser only plays back positions.',
      },
      {
        number: '03',
        title: 'Build the engine',
        description:
          '40k GPU particles, audio-reactive turbulence, a scroll timeline and a hard 14 ms frame budget on a mid-range phone.',
      },
    ],
    results: [
      { value: 3.2, decimals: 1, suffix: '×', label: 'Longer sessions' },
      { value: 41, suffix: '%', label: 'Hero to cart' },
      { value: 60, suffix: ' fps', label: 'On a mid phone' },
    ],
    frames: [
      {
        src: MEDIA.lily2,
        alt: 'Chrome botanical surface reflection study exploring metallic highlight roll-off',
        caption: 'FRAME 1/2',
      },
      {
        src: MEDIA.labDissolve,
        alt: 'Liquid chrome ribbon dissolving into luminous lime particle turbulence',
        caption: 'FRAME 2/2',
      },
    ],
    quote: {
      text: 'It is the first launch page our audio team actually sat through to the end.',
      author: 'Head of brand, Oto Audio',
    },
  },
  {
    slug: 'vael-no-7',
    number: '02',
    indexLabel: '02 / 04',
    title: 'Vael No. 7',
    kind: '3D configurator · Commerce',
    tag: 'Product',
    year: '2026',
    client: 'Maison Vael',
    role: 'Creative dev, lookdev, UX',
    stack: 'three.js, Blender, Shopify Hydrogen',
    image: MEDIA.work02Perfume,
    imagePos: '50% 40%',
    imageAlt:
      'Vael No. 7: Sculptural glass and molten chrome fragrance flacon lit with subtle lime rim light.',
    figureLabel: 'FIG.02 — VAEL NO. 7',
    summary:
      'A fragrance configurator where the bottle slowly melts as you move through the notes, and sets again when you choose.',
    brief: [
      'Maison Vael sells a small run of fragrances and needed a page that could carry the scent without a single word of smell description. We let the bottle do the talking.',
      'Each note family is a material state: glass, frost, molten chrome. Picking a note reshapes the shader live, and the final choice drops straight into a headless checkout.',
    ],
    steps: [
      {
        number: '01',
        title: 'Material study',
        description:
          'Six lookdev passes to find a molten chrome that still read as perfume glass, not as metal.',
      },
      {
        number: '02',
        title: 'Live shader',
        description:
          'One PBR shader with three blendable states, driven by a single value that follows the note selector.',
      },
      {
        number: '03',
        title: 'Commerce hook',
        description:
          'Headless storefront, variant per note, order summary rendered as the bottle label in 3D.',
      },
    ],
    results: [
      { value: 27, suffix: '%', label: 'Conversion lift' },
      { value: 2.4, decimals: 1, suffix: ' min', label: 'Avg. time on page' },
      { value: 98, suffix: '', label: 'Lighthouse' },
    ],
    frames: [
      {
        src: MEDIA.work01Headphones,
        alt: 'Reflective chrome shader calibration pass',
        caption: 'FRAME 1/2',
      },
      {
        src: MEDIA.work03Retro,
        alt: 'Dark studio specular contrast study',
        caption: 'FRAME 2/2',
      },
    ],
    quote: {
      text: 'Customers say the bottle feels expensive before they have even smelled it.',
      author: 'Founder, Maison Vael',
    },
  },
  {
    slug: 'archive-95',
    number: '03',
    indexLabel: '03 / 04',
    title: 'Archive 95',
    kind: 'Interactive exhibit · Web',
    tag: 'Interactive',
    year: '2025',
    client: 'Pale Foundry',
    role: 'Creative dev, sound direction',
    stack: 'three.js, Web Audio, Astro',
    image: MEDIA.work03Retro,
    imagePos: '50% 60%',
    imageAlt:
      'Archive 95: Polished chrome vintage desktop computer resting on dark volcanic rock with a glowing lime screen.',
    figureLabel: 'FIG.03 — ARCHIVE 95',
    summary:
      'A browser exhibit for a computing museum: a chrome desktop on a volcanic rock that boots, hums and remembers.',
    brief: [
      'Pale Foundry curates the history of early personal computing and wanted visitors to feel the weight of a machine, not scroll past a photograph of one.',
      'The exhibit boots a chrome desktop sitting on volcanic rock. Visitors raise the glow with the cursor; each pulse unlocks an archived memory, narrated and scored with a spatial sound layer.',
    ],
    steps: [
      {
        number: '01',
        title: 'Find the object',
        description:
          'Photographed three real machines, then rebuilt the beige one as a chrome object so it reads as memory, not nostalgia.',
      },
      {
        number: '02',
        title: 'Light and sound',
        description:
          'A single lime emissive screen as the only light source and a 3D audio bed that follows the camera.',
      },
      {
        number: '03',
        title: 'Archive layer',
        description:
          'Eleven archived stories, each triggered by a pulse and tied to a particle burst from the rock.',
      },
    ],
    results: [
      { value: 11, suffix: '', label: 'Archived stories' },
      { value: 74, suffix: '%', label: 'Finish the tour' },
      { value: 180, suffix: 'k', label: 'Visits in month one' },
    ],
    frames: [
      {
        src: MEDIA.work04Koi,
        alt: 'Particle emission test from dark mineral surface',
        caption: 'FRAME 1/2',
      },
      {
        src: MEDIA.work01Headphones,
        alt: 'Chrome specular lighting pass',
        caption: 'FRAME 2/2',
      },
    ],
    quote: {
      text: 'People send it around as an artwork first and an exhibit second.',
      author: 'Curator, Pale Foundry',
    },
  },
  {
    slug: 'koi-orbit',
    number: '04',
    indexLabel: '04 / 04',
    title: 'Koi Orbit',
    kind: 'Generative installation',
    tag: 'Installation',
    year: '2025',
    client: 'Noite Aberta Festival',
    role: 'Creative dev, generative design',
    stack: 'WebGL, GLSL, TouchDesigner',
    image: MEDIA.work04Koi,
    imagePos: '50% 50%',
    imageAlt:
      'Koi Orbit: Two polished chrome koi circling a luminous spiral of generative particles against black.',
    figureLabel: 'FIG.04 — KOI ORBIT',
    summary:
      'Two chrome koi circle a spiral of particles in a 12-metre projection, steered by the crowd below.',
    brief: [
      'Noite Aberta invited me to build a centrepiece for its opening night: something that rewarded a crowd without needing a screen in anyone’s hand.',
      'Two koi chase each other through a fluid field. A depth camera reads the crowd, and the density of bodies bends the spiral, so the room becomes part of the animation.',
    ],
    steps: [
      {
        number: '01',
        title: 'Fluid sketch',
        description:
          'A GPU curl-noise field on a 1080p buffer, tuned until the spiral read as water without simulating it.',
      },
      {
        number: '02',
        title: 'The fish',
        description:
          'Rigged chrome koi on a spline follow-path, with the particle stream emitted from fin tips.',
      },
      {
        number: '03',
        title: 'The room',
        description:
          'Depth-camera input mapped to a repulsion field, calibrated on site and rehearsed over two nights.',
      },
    ],
    results: [
      { value: 12, suffix: ' m', label: 'Projection width' },
      { value: 5400, suffix: '', label: 'People on opening night' },
      { value: 0, suffix: '', label: 'Crashes over three days' },
    ],
    frames: [
      {
        src: MEDIA.work02Perfume,
        alt: 'Refractive fluid turbulence frame',
        caption: 'FRAME 1/2',
      },
      {
        src: MEDIA.work03Retro,
        alt: 'Dark gallery projection lighting test',
        caption: 'FRAME 2/2',
      },
    ],
    quote: {
      text: 'The crowd stopped filming and started playing with it. That is all we asked for.',
      author: 'Programme director, Noite Aberta',
    },
  },
];

export const SERVICES_COPY = {
  index: '(02)',
  kicker: 'Services',
  headingLead: 'Three ways to',
  headingAccent: 'work together',
  subhead: 'Move your cursor over the objects. Each one is a different kind of engagement.',
  items: [
    {
      number: '01',
      duration: '4–6 weeks',
      title: 'Interactive 3D sites',
      description:
        'Launch sites, portfolios and campaign pages built in three.js with a hard performance budget.',
      deliverables: [
        'Concept and motion direction',
        'WebGL build, 60 fps on mid-range phones',
        'CMS handover and docs',
      ],
      price: 'From €18k',
      objectAlt: 'Polished chrome rounded cube with lime particle aura',
      cropIndex: 0,
    },
    {
      number: '02',
      duration: '2–4 weeks',
      title: 'Product visuals & configurators',
      description:
        'Hero renders, loops and real-time configurators, built from your CAD file or a rough sketch.',
      deliverables: [
        'Blender and Houdini lookdev',
        'Real-time viewer with variants',
        'AR-ready GLB and USDZ exports',
      ],
      price: 'From €9k',
      objectAlt: 'Polished chrome sphere framed by a luminous lime orbital halo',
      cropIndex: 1,
    },
    {
      number: '03',
      duration: 'Weekly',
      title: 'Creative direction & R&D',
      description:
        'A week inside your team to find the one interaction that makes the product feel alive.',
      deliverables: [
        'Prototype sprints',
        'Shader and particle systems',
        'Design-to-code handover',
      ],
      price: '€6k / week',
      objectAlt: 'Polished chrome torus knot sculpture catching lime highlights',
      cropIndex: 2,
    },
  ] as ServiceItem[],
};

export const ABOUT_COPY = {
  index: '(03)',
  kicker: 'About',
  headingLead: 'Quietly obsessive about how',
  headingAccent: 'screens feel',
  headingPunctuation: '.',
  paragraphs: [
    'I started as a motion designer, got tired of handing over files that never quite shipped the way they looked, and learned to write the shaders myself. Nine years later I am the person who designs the object, builds the scene and tunes the frame rate.',
    'I work alone on purpose: one conversation, one decision-maker, no hand-offs to lose the feeling in. For bigger builds I bring in a small circle of sound designers and backend engineers I have worked with for years.',
  ],
  figureCaption: 'FIG.01 — Portrait, Lisbon, 2026',
  portraitAlt: 'Kai Moreno, lit by a hard lime rim light against black',
  specs: [
    { label: 'Based in', value: 'Lisbon, Portugal' },
    { label: 'Local time', value: 'dynamic-lisbon-time' },
    { label: 'Currently', value: 'Booking Q1, two slots open' },
    { label: 'Tools', value: 'three.js, GLSL, Blender, Houdini, Astro' },
  ],
  clients: [
    'Oto Audio',
    'Maison Vael',
    'Pale Foundry',
    'Northline',
    'Kuma Labs',
    'Noite Aberta',
  ],
} as const;

export const CONTACT_BAND_COPY = {
  eyebrow: 'Open for Q1 2027',
  headingLead: 'Got something that should',
  headingAccent: 'feel alive',
  headingPunctuation: '?',
  subhead: 'Tell me what you are building. I reply within two working days.',
  copyHint: 'Click the address to copy it',
  copiedLabel: 'Copied to clipboard',
  ctaLabel: 'Open the brief form',
} as const;

export const CONTACT_PAGE_COPY = {
  eyebrow: 'Contact — available Q1',
  headingLead: 'Tell me what you are',
  headingAccent: 'building',
  headingPunctuation: '.',
  subhead:
    'Two slots are open for Q1 2027. A short note is enough: what it is, who it is for and when it needs to ship.',
  briefIndex: '(02)',
  briefKicker: 'Project brief',
  briefHeadingLead: 'Send the',
  briefHeadingAccent: 'short version',
  briefHeadingPunctuation: '.',
  projectTypes: ['Interactive site', 'Product 3D', 'Installation', 'Not sure yet'] as const,
  budgets: ['Under €10k', '€10k – €25k', '€25k – €50k', '€50k +'] as const,
  sidebarDetails: [
    { label: 'Reply time', value: 'Within two working days' },
    { label: 'Working hours', value: 'Mon–Thu, 09:00–17:00 WET' },
    { label: 'Next start', value: 'January 2027' },
    { label: 'Studio', value: 'Lisbon, Portugal' },
  ],
  faqIndex: '(03)',
  faqKicker: 'FAQ',
  faqHeadingLead: 'Before you',
  faqHeadingAccent: 'write',
  faqs: [
    {
      question: 'Do you take on work outside Europe?',
      answer:
        'Yes. About half of my clients are in the US and Asia. I work async-first and overlap with your morning or evening, depending on where you are.',
    },
    {
      question: 'Can you work from an existing design or CAD file?',
      answer:
        'Yes. I can build from Figma, a CAD export or a rough sketch. If there is no design yet, I start with a one-week concept sprint.',
    },
    {
      question: 'How do you price?',
      answer:
        'Fixed scope, fixed price, in three milestones. The ranges on the services section are honest starting points; the brief form gets you an exact quote.',
    },
    {
      question: 'What do I get at the end?',
      answer:
        'A production build, the source, the 3D files and a short handover video, so your team can edit it without me.',
    },
  ] as FaqItem[],
};

export const SOCIAL_LINKS = [
  { label: 'Instagram', href: 'https://instagram.com/' },
  { label: 'Read.cv', href: 'https://read.cv/' },
  { label: 'GitHub', href: 'https://github.com/' },
  { label: 'X', href: 'https://x.com/' },
] as const;

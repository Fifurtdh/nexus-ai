import { PROJECTS, type ProjectItem, type ProjectTag } from '../data/siteContent';

export type AppRoute =
  | { view: 'home'; section?: string }
  | { view: 'work' }
  | { view: 'case'; slug: string }
  | { view: 'contact' };

export interface BriefFormValues {
  name: string;
  email: string;
  projectType: string;
  budget: string;
  message: string;
}

export interface BriefFormErrors {
  name?: string;
  email?: string;
  message?: string;
}

export function parseRoute(hash: string): AppRoute {
  const cleaned = hash.replace(/^#/, '').trim();
  if (!cleaned || cleaned === '/' || cleaned === 'top') {
    return { view: 'home', section: cleaned === 'top' ? 'top' : undefined };
  }
  if (cleaned === '/work' || cleaned === 'work-index') {
    return { view: 'work' };
  }
  if (cleaned.startsWith('/work/')) {
    const slug = cleaned.slice('/work/'.length).replace(/\/+$/, '');
    const match = PROJECTS.find((p) => p.slug === slug);
    if (match) {
      return { view: 'case', slug: match.slug };
    }
    return { view: 'work' };
  }
  if (cleaned === '/contact' || cleaned === 'brief') {
    return { view: 'contact' };
  }
  if (['work', 'services', 'about', 'contact-band'].includes(cleaned)) {
    return { view: 'home', section: cleaned };
  }
  return { view: 'home' };
}

export function filterProjectsByTag(
  projects: ProjectItem[],
  tag: ProjectTag,
): ProjectItem[] {
  if (tag === 'All') {
    return projects;
  }
  return projects.filter((project) => project.tag === tag);
}

export function getProjectAndNext(
  projects: ProjectItem[],
  slug: string,
): { project: ProjectItem; nextProject: ProjectItem } | null {
  const index = projects.findIndex((p) => p.slug === slug);
  if (index === -1) return null;
  const project = projects[index];
  const nextProject = projects[(index + 1) % projects.length];
  return { project, nextProject };
}

export function validateBriefField(
  field: keyof BriefFormErrors,
  value: string,
): string | undefined {
  const trimmed = value.trim();
  if (field === 'name') {
    if (!trimmed) return 'Please enter your name.';
    if (trimmed.length < 2) return 'Please enter at least 2 characters.';
    return undefined;
  }
  if (field === 'email') {
    if (!trimmed) return 'Please enter your email address.';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(trimmed)) {
      return 'Please enter a valid email address.';
    }
    return undefined;
  }
  if (field === 'message') {
    if (!trimmed) return 'Tell me a little about what you are building.';
    if (trimmed.length < 12) {
      return 'Please share at least a short sentence (12+ characters).';
    }
    return undefined;
  }
  return undefined;
}

export function validateBriefForm(values: BriefFormValues): BriefFormErrors {
  const errors: BriefFormErrors = {};
  const nameErr = validateBriefField('name', values.name);
  const emailErr = validateBriefField('email', values.email);
  const messageErr = validateBriefField('message', values.message);

  if (nameErr) errors.name = nameErr;
  if (emailErr) errors.email = emailErr;
  if (messageErr) errors.message = messageErr;
  return errors;
}

export function formatLisbonTime(date: Date): { clock: string; zone: string } {
  try {
    const timeFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Lisbon',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    const zoneFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Lisbon',
      timeZoneName: 'short',
    });
    const parts = zoneFormatter.formatToParts(date);
    const zone = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'WET';
    return {
      clock: timeFormatter.format(date),
      zone: zone.toUpperCase(),
    };
  } catch {
    const hh = String(date.getUTCHours()).padStart(2, '0');
    const mm = String(date.getUTCMinutes()).padStart(2, '0');
    const ss = String(date.getUTCSeconds()).padStart(2, '0');
    return { clock: `${hh}:${mm}:${ss}`, zone: 'WET' };
  }
}

export function formatMetricValue(
  value: number,
  decimals: number | undefined,
  suffix: string,
): string {
  if (decimals && decimals > 0) {
    return `${value.toFixed(decimals)}${suffix}`;
  }
  if (value >= 1000) {
    return `${value.toLocaleString('en-US')}${suffix}`;
  }
  return `${Math.round(value)}${suffix}`;
}

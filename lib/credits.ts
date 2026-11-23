/**
 * Who made the app. Shown on the welcome page and in Settings → About, and kept
 * when the app is renamed in Settings → Customization: the name and logo are
 * the user's, the credit stays with the original author.
 */
export const DEVELOPER = 'Nid Academy';

export const CREDIT_LINKS = [
  { id: 'website', label: 'nidacademy.org', href: 'https://www.nidacademy.org' },
  { id: 'youtube', label: 'YouTube', href: 'https://www.youtube.com/@Nid.Academy' },
  { id: 'github', label: 'GitHub', href: 'https://github.com/nidacademy' },
] as const;

export type CreditLinkId = (typeof CREDIT_LINKS)[number]['id'];

/** The app version, from package.json (set in next.config.ts). */
export const APP_VERSION = process.env.NEXT_PUBLIC_APP_VERSION ?? '';

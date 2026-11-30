import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const PREMIUM_EXTENSION_DAYS = 365;
export const PREMIUM_RENEW_WITHIN_DAYS = 60;

const DAY_MS = 24 * 60 * 60 * 1000;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type SimAccountProfile = {
  slug: string;
  displayName: string;
};

export function simEmail(slug: string): string {
  return `alpha-sim-${slug}@example.com`;
}

export function utcDayKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export function premiumExtensionDue(expiresAt: Date | null, now: Date): boolean {
  if (expiresAt === null) {
    return true;
  }
  return now.getTime() >= expiresAt.getTime() - PREMIUM_RENEW_WITHIN_DAYS * DAY_MS;
}

export function premiumExtensionEnd(now: Date): Date {
  return new Date(now.getTime() + PREMIUM_EXTENSION_DAYS * DAY_MS);
}

export function alphaSimProfilesPath(envPath: string | undefined, cwd: string): string {
  const candidates = [
    envPath,
    '/opt/apps/workers/alpha-sim-profiles.json',
    path.join(cwd, 'tools/alpha-sim-users/profiles.json'),
    path.join(cwd, '../../tools/alpha-sim-users/profiles.json'),
  ].filter((candidate): candidate is string => candidate !== undefined && candidate !== '');
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    'Alpha sim profiles were not found. Set ALPHA_SIM_PROFILES, or run from the repo so tools/alpha-sim-users/profiles.json is readable.'
  );
}

export function readSimProfiles(filePath: string): SimAccountProfile[] {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || !('accounts' in parsed)) {
    throw new Error('Alpha sim profiles must be an object with an accounts array');
  }
  const accounts = parsed.accounts;
  if (!Array.isArray(accounts)) {
    throw new Error('Alpha sim profiles must be an object with an accounts array');
  }
  const seen = new Set<string>();
  return accounts.map((row: unknown) => {
    if (typeof row !== 'object' || row === null) {
      throw new Error('Each alpha sim account must be an object');
    }
    const slug = 'slug' in row && typeof row.slug === 'string' ? row.slug : '';
    const displayName =
      'displayName' in row && typeof row.displayName === 'string' ? row.displayName.trim() : '';
    if (!SLUG.test(slug) || slug.length < 3 || slug.length > 32) {
      throw new Error(`Invalid alpha sim slug: ${slug}`);
    }
    if (seen.has(slug)) {
      throw new Error(`Duplicate alpha sim slug: ${slug}`);
    }
    seen.add(slug);
    if (displayName === '' || displayName.length > 255) {
      throw new Error(`Invalid display name for ${slug}`);
    }
    return { slug, displayName };
  });
}

export function redactSecret(message: string, secret: string): string {
  if (secret === '') {
    return message;
  }
  return message.split(secret).join('[redacted]');
}

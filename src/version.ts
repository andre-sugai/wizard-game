export type ReleaseBump = 'major' | 'minor' | 'patch';

export interface SemverParts {
  major: number;
  minor: number;
  patch: number;
  prerelease: string | null;
  build: string | null;
}

/**
 * Official SemVer 2.0.0 validation regex.
 */
export const SEMVER_REGEX =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export const APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

export function formatVersion(version: string): string {
  const cleaned = version.trim().replace(/^v+/i, '');
  return `v${cleaned}`;
}

export const APP_VERSION_LABEL: string = formatVersion(APP_VERSION);

export function isValidSemver(version: string): boolean {
  return SEMVER_REGEX.test(version);
}

export function parseSemver(version: string): SemverParts {
  const match = SEMVER_REGEX.exec(version);
  if (!match) {
    throw new Error(`Versão SemVer inválida: "${version}"`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? null,
    build: match[5] ?? null,
  };
}

export function bumpSemver(version: string, bump: ReleaseBump): string {
  const { major, minor, patch } = parseSemver(version);
  switch (bump) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
  }
}

const NUMERIC_ID_REGEX = /^\d+$/;

function comparePrerelease(a: string | null, b: string | null): -1 | 0 | 1 {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;

  const aParts = a.split('.');
  const bParts = b.split('.');
  const len = Math.min(aParts.length, bParts.length);

  for (let i = 0; i < len; i += 1) {
    const idA = aParts[i];
    const idB = bParts[i];
    if (idA === idB) continue;

    const aNum = NUMERIC_ID_REGEX.test(idA);
    const bNum = NUMERIC_ID_REGEX.test(idB);

    if (aNum && bNum) {
      return Number(idA) < Number(idB) ? -1 : 1;
    }
    if (aNum !== bNum) {
      return aNum ? -1 : 1;
    }
    return idA < idB ? -1 : 1;
  }

  if (aParts.length === bParts.length) return 0;
  return aParts.length < bParts.length ? -1 : 1;
}

export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);

  if (parsedA.major !== parsedB.major) {
    return parsedA.major < parsedB.major ? -1 : 1;
  }
  if (parsedA.minor !== parsedB.minor) {
    return parsedA.minor < parsedB.minor ? -1 : 1;
  }
  if (parsedA.patch !== parsedB.patch) {
    return parsedA.patch < parsedB.patch ? -1 : 1;
  }
  return comparePrerelease(parsedA.prerelease, parsedB.prerelease);
}

import { describe, expect, it } from 'vitest';
import {
  APP_VERSION,
  APP_VERSION_LABEL,
  bumpSemver,
  compareSemver,
  formatVersion,
  isValidSemver,
  parseSemver,
} from './version';

describe('version (SemVer 2.0.0)', () => {
  it('exposes a valid APP_VERSION injected from package.json', () => {
    expect(isValidSemver(APP_VERSION)).toBe(true);
    expect(APP_VERSION_LABEL).toBe(`v${APP_VERSION}`);
  });

  it('formats version strings with a single v prefix', () => {
    expect(formatVersion('1.2.3')).toBe('v1.2.3');
    expect(formatVersion('v1.2.3')).toBe('v1.2.3');
    expect(formatVersion('  VV2.0.0-alpha.1 ')).toBe('v2.0.0-alpha.1');
  });

  it('validates SemVer 2.0.0 strings', () => {
    expect(isValidSemver('0.0.1')).toBe(true);
    expect(isValidSemver('1.0.0')).toBe(true);
    expect(isValidSemver('1.2.3-alpha.1')).toBe(true);
    expect(isValidSemver('1.2.3+build.2026')).toBe(true);
    expect(isValidSemver('1.2.3-rc.1+exp.sha.5114f85')).toBe(true);

    expect(isValidSemver('1.0')).toBe(false);
    expect(isValidSemver('01.0.0')).toBe(false);
    expect(isValidSemver('v1.0.0')).toBe(false);
    expect(isValidSemver('1.0.0-')).toBe(false);
    expect(isValidSemver('abc')).toBe(false);
  });

  it('parses SemVer parts and throws on invalid input', () => {
    expect(parseSemver('2.4.9-beta.1+meta.7')).toEqual({
      major: 2,
      minor: 4,
      patch: 9,
      prerelease: 'beta.1',
      build: 'meta.7',
    });
    expect(parseSemver('1.0.0')).toEqual({
      major: 1,
      minor: 0,
      patch: 0,
      prerelease: null,
      build: null,
    });
    expect(() => parseSemver('invalid')).toThrow();
  });

  it('bumps patch, minor, and major versions and clears prerelease/build', () => {
    expect(bumpSemver('1.2.3', 'patch')).toBe('1.2.4');
    expect(bumpSemver('1.2.3', 'minor')).toBe('1.3.0');
    expect(bumpSemver('1.2.3', 'major')).toBe('2.0.0');
    expect(bumpSemver('1.2.3-alpha.1+build.5', 'patch')).toBe('1.2.4');
    expect(bumpSemver('1.2.3-beta.2', 'minor')).toBe('1.3.0');
    expect(bumpSemver('1.2.3-rc.1', 'major')).toBe('2.0.0');
  });

  it('compares SemVer versions following SemVer 2.0.0 precedence', () => {
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0+a', '1.0.0+b')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.1')).toBe(-1);
    expect(compareSemver('1.1.0', '1.0.9')).toBe(1);
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1);

    expect(compareSemver('1.0.0-alpha', '1.0.0')).toBe(-1);
    expect(compareSemver('1.0.0', '1.0.0-alpha')).toBe(1);
    expect(compareSemver('1.0.0-alpha', '1.0.0-alpha.1')).toBe(-1);
    expect(compareSemver('1.0.0-alpha.1', '1.0.0-alpha.beta')).toBe(-1);
    expect(compareSemver('1.0.0-alpha.beta', '1.0.0-beta')).toBe(-1);
    expect(compareSemver('1.0.0-beta.2', '1.0.0-beta.11')).toBe(-1);
    expect(compareSemver('1.0.0-beta.11', '1.0.0-rc.1')).toBe(-1);
    expect(compareSemver('1.0.0-rc.1', '1.0.0')).toBe(-1);
  });
});

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SEMVER_REGEX =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

const BUMP_TYPES = new Set(['major', 'minor', 'patch']);

function parseSemver(version) {
  const match = SEMVER_REGEX.exec(version);
  if (!match) {
    throw new Error(`Versão SemVer inválida: "${version}"`);
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
}

function bumpSemver(version, bump) {
  const { major, minor, patch } = parseSemver(version);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  return `${major}.${minor}.${patch + 1}`;
}

function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const target = args.find((arg) => !arg.startsWith('--'));

  if (!target) {
    console.error('Uso: node scripts/bump-version.mjs <patch|minor|major|x.y.z> [--dry-run]');
    process.exit(1);
  }

  const rootDir = resolve(new URL('..', import.meta.url).pathname);
  const pkgPath = resolve(rootDir, 'package.json');
  const lockPath = resolve(rootDir, 'package-lock.json');
  const swPath = resolve(rootDir, 'public/sw.js');
  const changelogPath = resolve(rootDir, 'CHANGELOG.md');

  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'));
  const currentVersion = pkg.version;

  if (!SEMVER_REGEX.test(currentVersion)) {
    throw new Error(`Versão atual em package.json não é SemVer válido: "${currentVersion}"`);
  }

  const nextVersion = BUMP_TYPES.has(target) ? bumpSemver(currentVersion, target) : target;

  if (!SEMVER_REGEX.test(nextVersion)) {
    throw new Error(`Nova versão inválida (use SemVer 2.0.0): "${nextVersion}"`);
  }

  const swContent = readFileSync(swPath, 'utf-8');
  const cacheNameRegex = /const CACHE_NAME = 'wizard-16bit-v[^']*';/;
  if (!cacheNameRegex.test(swContent)) {
    throw new Error('Padrão CACHE_NAME não encontrado em public/sw.js');
  }
  const nextSwContent = swContent.replace(
    cacheNameRegex,
    `const CACHE_NAME = 'wizard-16bit-v${nextVersion}';`,
  );

  const updatedFiles = ['package.json'];

  let nextLockContent = null;
  if (existsSync(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, 'utf-8'));
    lock.version = nextVersion;
    if (lock.packages && lock.packages['']) {
      lock.packages[''].version = nextVersion;
    }
    nextLockContent = `${JSON.stringify(lock, null, 2)}\n`;
    updatedFiles.push('package-lock.json');
  }

  updatedFiles.push('public/sw.js');

  let nextChangelogContent = null;
  if (existsSync(changelogPath)) {
    const changelog = readFileSync(changelogPath, 'utf-8');
    const unreleasedHeading = '## [Não lançado]';
    const releaseHeading = `## [${nextVersion}] - ${getTodayIsoDate()}`;
    if (changelog.includes(unreleasedHeading) && !changelog.includes(`## [${nextVersion}]`)) {
      nextChangelogContent = changelog.replace(
        unreleasedHeading,
        `${unreleasedHeading}\n\n${releaseHeading}`,
      );
      updatedFiles.push('CHANGELOG.md');
    }
  }

  if (dryRun) {
    console.log(`[dry-run] ${currentVersion} -> ${nextVersion}`);
    console.log(`[dry-run] Arquivos que seriam atualizados: ${updatedFiles.join(', ')}`);
    return;
  }

  pkg.version = nextVersion;
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf-8');

  if (nextLockContent !== null) {
    writeFileSync(lockPath, nextLockContent, 'utf-8');
  }

  writeFileSync(swPath, nextSwContent, 'utf-8');

  if (nextChangelogContent !== null) {
    writeFileSync(changelogPath, nextChangelogContent, 'utf-8');
  }

  console.log(`${currentVersion} -> ${nextVersion}`);
  console.log(`Arquivos atualizados: ${updatedFiles.join(', ')}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}

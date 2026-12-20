import { execFileSync, execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'node:url';

const PROJECT_ROOT = path.dirname(fileURLToPath(import.meta.url));
const ASTRO_CLI = path.join(PROJECT_ROOT, 'node_modules', 'astro', 'bin', 'astro.mjs');
const GH_PAGES_CLI = path.join(PROJECT_ROOT, 'node_modules', 'gh-pages', 'bin', 'gh-pages.js');
const DIST_DIR = path.join(PROJECT_ROOT, 'dist');

const options = {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
  env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' },
};

try {
  const args = process.argv.slice(2);
  if (args.some(arg => arg !== '--dry-run')) {
    throw new Error('Usage: node deploy-script.js [--dry-run]');
  }
  const dryRun = args.includes('--dry-run') || process.env.npm_config_dry_run === 'true';
  if (!existsSync(ASTRO_CLI) || !existsSync(GH_PAGES_CLI)) {
    throw new Error('Dependencies are missing. Run `npm ci` before deploying.');
  }

  // validate builds dist/ and checks it. Publish those exact files without rebuilding.
  execSync('npm run validate', options);
  if (!existsSync(path.join(DIST_DIR, '.nojekyll'))) {
    throw new Error('Build output is missing dist/.nojekyll.');
  }

  if (dryRun) {
    console.log('Deployment checks passed. No files published.');
  } else {
    console.log('Publishing dist/ to the gh-pages branch...');
    execFileSync(process.execPath, [GH_PAGES_CLI, '-d', 'dist', '-b', 'gh-pages', '--dotfiles'], options);
    console.log('Deployment completed: https://bridgee.github.io');
  }
} catch (error) {
  console.error('Deployment failed:', error.message);
  process.exitCode = 1;
}

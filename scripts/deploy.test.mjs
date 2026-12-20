import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const stages = ['validate:content', 'validate:preview', 'check', 'build', 'validate:build'];

// Keep the actual npm pipeline and entry point. Replace only the individual
// checks and publisher inside a temporary project with no Git repository.
function runFixture(t, failure = '', command = 'deploy') {
  const cwd = mkdtempSync(join(tmpdir(), 'website-deploy-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const put = (file, text) => writeFileSync(join(cwd, file), text);
  copyFileSync(new URL('../deploy-script.js', import.meta.url), join(cwd, 'deploy-script.js'));
  const fixture = { ...scripts };
  for (const stage of stages) fixture[stage] = 'node stage.cjs';
  put('package.json', JSON.stringify({ type: 'module', scripts: fixture }));
  put('stage.cjs', `
    const fs = require('node:fs');
    const stage = process.env.npm_lifecycle_event;
    fs.appendFileSync('trace', stage + '\\n');
    if (stage === process.env.FAIL_STAGE) process.exit(1);
    if (stage === 'build' && process.env.FAIL_STAGE !== 'marker') fs.writeFileSync('dist/.nojekyll', '');
  `);
  mkdirSync(join(cwd, 'dist'));
  mkdirSync(join(cwd, 'node_modules/astro/bin'), { recursive: true });
  mkdirSync(join(cwd, 'node_modules/gh-pages/bin'), { recursive: true });
  put('node_modules/astro/bin/astro.mjs', "throw Error('Unexpected second build')");
  put('node_modules/gh-pages/bin/gh-pages.js', `
    require('node:fs').appendFileSync('trace', 'publish ' + process.argv.slice(2).join(' ') + '\\n');
  `);
  put('trace', '');
  const result = spawnSync(`npm run ${command}`, {
    cwd, shell: true, encoding: 'utf8', env: { ...process.env, FAIL_STAGE: failure },
  });
  assert.ifError(result.error);
  assert.equal(result.status, failure ? 1 : 0, result.stdout + result.stderr);
  return readFileSync(join(cwd, 'trace'), 'utf8').trim().split('\n');
}

for (const [index, stage] of stages.entries()) {
  test(`stops at failing ${stage}`, t => {
    assert.deepEqual(runFixture(t, stage), stages.slice(0, index + 1));
  });
}

test('missing .nojekyll blocks publication', t => {
  assert.deepEqual(runFixture(t, 'marker'), stages);
});

test('dry run validates without publishing', t => {
  assert.deepEqual(runFixture(t, '', 'deploy:check'), stages);
});

test('only the validated build is passed to the publisher', t => {
  assert.deepEqual(runFixture(t), [...stages, 'publish -d dist -b gh-pages --dotfiles']);
});

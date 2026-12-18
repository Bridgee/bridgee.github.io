import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { modeConfig, personal, projectCardHref, projectCards, publications, research, selectedNews } from '../src/data/index.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distRoot = path.join(repoRoot, 'dist');
const files = [];
const errors = [];

const walk = directory => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    entry.isDirectory() ? walk(target) : files.push(target);
  }
};
walk(distRoot);

const htmlFiles = files.filter(file => file.endsWith('.html'));
const builtText = files
  .filter(file => /\.(?:css|html|js|json|xml)$/.test(file))
  .map(file => fs.readFileSync(file, 'utf8'))
  .join('\n');
const externalReference = /^(?:(?:https?:)?\/\/|mailto:|tel:|data:|javascript:)/;
let localReferencesChecked = 0;

const pageForRoute = route => {
  const clean = route.split('#')[0].split('?')[0];
  if (clean === '/') return path.join(distRoot, 'index.html');
  const target = path.join(distRoot, clean);
  if (path.extname(clean)) return target;
  return path.join(target, 'index.html');
};

for (const file of htmlFiles) {
  const relativeFile = path.relative(distRoot, file);
  const source = fs.readFileSync(file, 'utf8');
  const ids = new Set();

  for (const match of source.matchAll(/\sid="([^"]+)"/g)) {
    if (ids.has(match[1])) errors.push(`${relativeFile} contains duplicate id="${match[1]}".`);
    ids.add(match[1]);
  }

  for (const match of source.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const raw = match[1];
    if (!raw || externalReference.test(raw)) continue;

    if (raw.startsWith('#')) {
      if (raw.length > 1 && !ids.has(decodeURIComponent(raw.slice(1)))) {
        errors.push(`${relativeFile} links to missing in-page anchor ${raw}.`);
      }
      continue;
    }

    localReferencesChecked++;
    const clean = decodeURIComponent(raw.split('#')[0].split('?')[0]);
    const target = clean.startsWith('/') ? path.join(distRoot, clean) : path.resolve(path.dirname(file), clean);
    const candidates = [target];
    if (clean.endsWith('/')) candidates.push(path.join(target, 'index.html'));
    else if (!path.extname(clean)) candidates.push(path.join(target, 'index.html'), `${target}.html`);
    if (!candidates.some(candidate => fs.existsSync(candidate))) {
      errors.push(`${relativeFile} references missing local target ${raw}.`);
    }

    const hash = raw.includes('#') ? decodeURIComponent(raw.split('#')[1]) : '';
    if (hash) {
      const targetPage = pageForRoute(clean || '/');
      if (fs.existsSync(targetPage)) {
        const targetSource = fs.readFileSync(targetPage, 'utf8');
        if (!new RegExp(`\\sid="${hash.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(targetSource)) {
          errors.push(`${relativeFile} links to missing anchor ${raw}.`);
        }
      }
    }
  }

  for (const match of source.matchAll(/<img\b[^>]*>/gi)) {
    if (!/\salt(?:=(?:"[^"]*"|'[^']*'))?(?=\s|>)/i.test(match[0])) {
      errors.push(`${relativeFile} contains an image without alt text.`);
    }
  }


  for (const match of source.matchAll(/<iframe\b[^>]*>/gi)) {
    if (!/\stitle="[^"]+"/i.test(match[0])) {
      errors.push(`${relativeFile} contains an iframe without an accessible title.`);
    }
  }

  for (const match of source.matchAll(/<a\b[^>]*target="_blank"[^>]*>/gi)) {
    if (!/\srel="[^"]*noopener[^"]*"/i.test(match[0])) errors.push(`${relativeFile} contains target="_blank" without rel="noopener".`);
  }

  if (!relativeFile.startsWith('google')) {
    if (!/<title>[^<]+<\/title>/i.test(source)) errors.push(`${relativeFile} is missing a document title.`);
    if (!/<meta name="viewport"/i.test(source)) errors.push(`${relativeFile} is missing a viewport meta tag.`);
    if (!/<meta name="description"/i.test(source)) errors.push(`${relativeFile} is missing a meta description.`);
  }

  if (/[\u3400-\u4DBF\u4E00-\u9FFF]/u.test(source)) {
    errors.push(`${relativeFile} contains non-English CJK text.`);
  }
}

const blogHtml = fs.readFileSync(pageForRoute('/blog'), 'utf8');
const homeHtml = fs.readFileSync(pageForRoute('/'), 'utf8');
const previewHtml = fs.readFileSync(pageForRoute(modeConfig.interactive.path), 'utf8');
const gameHtml = fs.readFileSync(pageForRoute(modeConfig.interactive.classicPath), 'utf8');
const htmlEntities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };
const decodeHtml = value => value.replace(/&(#x[\da-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (_, code) => {
  if (/^#x/i.test(code)) return String.fromCodePoint(Number.parseInt(code.slice(2), 16));
  if (code.startsWith('#')) return String.fromCodePoint(Number(code.slice(1)));
  return htmlEntities[code.toLowerCase()];
});
const linkTargets = html => new Set([...html.matchAll(/<a\b[^>]*\shref="([^"]+)"/gi)].map(([, href]) => decodeHtml(href)));

for (const [id, destination] of [['blogBtn', modeConfig.portfolio.path], ['gameBtn', modeConfig.interactive.path]]) {
  const card = homeHtml.match(new RegExp(`<a\\b[^>]*\\sid="${id}"[^>]*>`))?.[0] ?? '';
  if (!linkTargets(card).has(destination)) errors.push(`Home card ${id} must lead to ${destination}.`);
}
const portfolioLinks = linkTargets(blogHtml);
const previewLinks = linkTargets(previewHtml);
if (!portfolioLinks.has(modeConfig.interactive.path) || !previewLinks.has(modeConfig.portfolio.path)) {
  errors.push('Portfolio and the Three.js district must link to each other.');
}
const districtHeader = previewHtml.match(/<header\b[^>]*>[\s\S]*?<\/header>/i)?.[0] ?? '';
const headerLinks = linkTargets(districtHeader);
if (!headerLinks.has(modeConfig.portfolio.path) || headerLinks.has(modeConfig.interactive.classicPath)) {
  errors.push('Keep Portfolio in the district header and reserve Classic 2D for loading or failure.');
}
for (const id of ['world-loading', 'world-fallback']) {
  const message = previewHtml.match(new RegExp(`<div\\b[^>]*id="${id}"[^>]*>[\\s\\S]*?</div>`))?.[0] ?? '';
  if (!linkTargets(message).has(modeConfig.interactive.classicPath)) errors.push(`${id} needs a Classic 2D fallback.`);
}
for (const file of htmlFiles) {
  if (file === pageForRoute(modeConfig.interactive.path)) continue;
  const links = linkTargets(fs.readFileSync(file, 'utf8'));
  if (links.has(modeConfig.interactive.classicPath) || links.has(modeConfig.interactive.classicPath.slice(0, -1))) {
    errors.push(`${path.relative(distRoot, file)} links directly to Classic 2D.`);
  }
}

const portfolioText = decodeHtml(blogHtml.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
for (const record of [...research.interests, ...research.framework.modules, ...publications, ...projectCards, ...selectedNews]) {
  if (!portfolioText.includes(record.title)) errors.push(`Portfolio is missing the shared entry "${record.title}".`);
}
for (const item of selectedNews) {
  if (!blogHtml.includes(`datetime="${item.date}"`) || !portfolioText.includes(item.description)) {
    errors.push(`Portfolio is missing the shared date or description for "${item.title}".`);
  }
}
const sharedLinks = [
  personal.links.cv, personal.links.googleScholar, ...publications.map(paper => paper.link),
  ...projectCards.map(projectCardHref), ...selectedNews.flatMap(item => item.href ?? []),
];
for (const link of sharedLinks) {
  if (!portfolioLinks.has(link)) errors.push(`Portfolio is missing the canonical link ${link}.`);
}
for (const [label, expected] of [
  ['current role', personal.currentRole.title],
  ['current institution', personal.currentRole.institution],
  ['lab name', research.lab.shortName]
]) {
  if (!blogHtml.includes(expected)) errors.push(`Portfolio output is missing canonical ${label}: ${expected}`);
}

for (const [label, expected] of [
  ['current institution', personal.currentRole.institution],
  ['lab name', research.lab.shortName]
]) {
  if (!gameHtml.includes(expected)) errors.push(`Interactive output is missing canonical ${label}: ${expected}`);
}
if (!builtText.includes('selected publications')) {
  errors.push(`Interactive output is missing its data-driven publication browser for ${publications.length} selected publications.`);
}
if (!gameHtml.includes('id="popup"') || !gameHtml.includes('role="dialog"') || !gameHtml.includes('aria-modal="true"')) {
  errors.push('Interactive output is missing accessible dialog semantics.');
}
if (!gameHtml.includes('id="achievement"') || !gameHtml.includes('role="status"') || !gameHtml.includes('aria-live="polite"')) {
  errors.push('Interactive output is missing accessible notification semantics.');
}
if (gameHtml.includes('onclick=')) {
  errors.push('Interactive output contains inline click handlers instead of the shared action dispatcher.');
}
if (/clustrmaps|visitor_stats/i.test(builtText)) {
  errors.push('Production output still contains the retired visitor-location tracker.');
}
if (!htmlFiles.some(file => path.basename(file) === 'googleb988f0ae90c1aeb8.html')) {
  errors.push('Google Search Console verification file is missing from the production build.');
}

if (errors.length) {
  console.error(`Build validation failed with ${errors.length} issue(s):`);
  errors.forEach(error => console.error(`- ${error}`));
  process.exit(1);
}

console.log(`Build validation passed: ${htmlFiles.length} HTML files and ${localReferencesChecked} local references checked.`);

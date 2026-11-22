const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const failures = [];

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), 'utf8').replace(/\r\n/g, '\n');
}

function assert(condition, message) {
  if (!condition) failures.push(message);
}

const sourceHtml = read('index.html');
const deployedHtml = read('public/index.html');
const sourceAdminHtml = read('admin.html');
const deployedAdminHtml = read('public/admin.html');

for (const [name, html] of [['index.html', sourceHtml], ['public/index.html', deployedHtml]]) {
  assert(!html.includes('\uFFFD'), `${name}: invalid UTF-8 replacement character found`);

  const ids = new Set([...html.matchAll(/\bid=["']([^"']+)["']/g)].map((match) => match[1]));
  const pageTargets = [...html.matchAll(/showPage\(["']([^"']+)["']\)/g)].map((match) => match[1]);
  const missingTargets = [...new Set(pageTargets.filter((target) => !ids.has(target)))];
  assert(missingTargets.length === 0, `${name}: missing page target(s): ${missingTargets.join(', ')}`);

  const openingAnchors = (html.match(/<a\b/gi) || []).length;
  const closingAnchors = (html.match(/<\/a>/gi) || []).length;
  assert(openingAnchors === closingAnchors, `${name}: unbalanced anchors (${openingAnchors} opening, ${closingAnchors} closing)`);
}

assert(sourceHtml === deployedHtml, 'index.html and public/index.html are out of sync');
assert(sourceAdminHtml === deployedAdminHtml, 'admin.html and public/admin.html are out of sync');

for (const requiredId of ['blog-genre-filter', 'blog-status-filter', 'blog-search-input', 'blog-result-count', 'blog-default-notice']) {
  assert(sourceAdminHtml.includes(`id="${requiredId}"`), `admin.html: missing required blog admin control #${requiredId}`);
}

for (const requiredId of [
  'asset-releases-section',
  'asset-settings-editor',
  'asset-catalog-editor',
  'asset-config-preview',
  'asset-manifest-preview',
  'asset-approve-btn',
]) {
  assert(sourceAdminHtml.includes(`id="${requiredId}"`), `admin.html: missing required asset release control #${requiredId}`);
}

assert(
  sourceAdminHtml.includes('components/admin-asset-releases.js'),
  'admin.html: missing asset release admin module',
);

const mirroredFiles = [
  'src/js/auth.js',
  'src/js/firebase.js',
  'src/js/loaders.js',
  'src/js/metaAuth.js',
  'src/js/router.js',
  'src/js/ui.js',
  'src/js/blog.js',
  'src/data/blog-posts.js',
  'src/styles/main.css',
  'src/data/contentCards.json',
  'src/data/siteContent.json',
  'src/data/styleCards.json',
  'lib/whyFeatures.js',
  'admin-blog.js',
  'components/admin-asset-releases.js',
];

for (const relativePath of mirroredFiles) {
  const deployedPath = path.join('public', relativePath);
  assert(read(relativePath) === read(deployedPath), `${relativePath} and ${deployedPath} are out of sync`);
}

for (const relativePath of [
  'src/data/contentCards.json',
  'src/data/siteContent.json',
  'src/data/styleCards.json',
  'public/src/data/contentCards.json',
  'public/src/data/siteContent.json',
  'public/src/data/styleCards.json',
]) {
  try {
    JSON.parse(read(relativePath));
  } catch (error) {
    failures.push(`${relativePath}: invalid JSON (${error.message})`);
  }
}

if (failures.length) {
  console.error(`Site validation failed:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}

console.log('Site validation passed.');

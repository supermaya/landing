"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const functionsRoot = path.resolve(__dirname, "..");
const stageRoot = path.resolve(functionsRoot, "..");
const source = fs.readFileSync(path.join(functionsRoot, "src", "assetReleaseAdmin.ts"), "utf8");
const index = fs.readFileSync(path.join(functionsRoot, "src", "index.ts"), "utf8");
const rules = fs.readFileSync(path.join(stageRoot, "firestore.rules"), "utf8");
const firebaseConfig = JSON.parse(fs.readFileSync(path.join(stageRoot, "firebase.asset-admin.json"), "utf8"));
const packageConfig = JSON.parse(fs.readFileSync(path.join(functionsRoot, "package.json"), "utf8"));

for (const callable of [
  "getAssetReleaseDashboard",
  "saveAssetReleaseDraft",
  "queueAssetReleaseJob",
  "approveAssetRelease",
  "cancelAssetReleaseJob",
]) {
  assert.match(index, new RegExp(`\\b${callable}\\b`), `missing callable export: ${callable}`);
  assert.match(source, new RegExp(`export const ${callable} = onCall`), `missing callable implementation: ${callable}`);
}

for (const contractFragment of [
  'collection("assetReleaseState").doc("draft")',
  'collection("assetReleaseState").doc("current")',
  'collection("assetReleaseRunners")',
  'collection("assetReleaseJobs")',
  '"awaiting_approval"',
  '"upload_queued"',
  'action: "release"',
  'pendingReceipt?.canResume === true',
  'action === "retry_release"',
  'supersededByReleaseJobId',
  'retrySafe === true',
  'retryAction === "release"',
  'externalSideEffectStarted === false',
  'manifest_resume_queued',
  'resumeJobId: jobId',
  'const jobId = randomUUID()',
  'const MAX_DRAFT_CANONICAL_BYTES = 250_000',
  'const RELEASE_APP_ID = "7047676595341307"',
  'const RELEASE_CHANNEL = "alpha"',
  'approvedManifestSha256',
  'approvedConfigSha256',
  'collection("assetReleaseGenerations").doc(generation)',
  'preparedGeneration:',
  'generation: publishedAtMs !== null',
  'timestampMillis(data.leaseExpiresAt)',
  'previewOmitted',
  'logs: safeLogs(data.logs)',
  'targetValid:',
]) {
  assert.ok(source.includes(contractFragment), `missing singleton contract fragment: ${contractFragment}`);
}

for (const legacyFragment of [
  "assetReleaseDrafts",
  "assetReleaseAgents",
  "approvalRequestId",
  "cancellationRequestId",
  '"requestId"',
  '"draftId"',
  'deterministicResumeJobId',
  'MAX_SETTINGS_BYTES',
  'MAX_CATALOG_BYTES',
]) {
  assert.ok(!source.includes(legacyFragment), `legacy backend contract remains: ${legacyFragment}`);
}

assert.ok(!rules.includes("allow write: if signedIn();"), "signed-in users must not receive content write access");
assert.match(rules, /match \/email_signups\/\{id\}[\s\S]*?allow read: if isAssetReleaseAdmin\(\);/);
assert.ok(!/^    match \/\{document=\*\*\}/m.test(rules), "root broad catch-all is forbidden");
for (const collection of [
  "assetReleaseState",
  "assetReleaseRunners",
  "assetReleaseJobs",
  "assetReleaseLocks",
  "assetReleaseGenerations",
  "assetReleaseAudit",
]) {
  assert.match(rules, new RegExp(`match /${collection}/\\{document=\\*\\*\\}`));
}

assert.equal(firebaseConfig.functions.length, 1);
assert.equal(firebaseConfig.functions[0].source, "asset-admin-functions");
assert.equal(firebaseConfig.functions[0].codebase, "asset-admin");
assert.equal(firebaseConfig.functions[0].runtime, "nodejs20");
assert.deepEqual(firebaseConfig.functions[0].predeploy, ['npm --prefix "$RESOURCE_DIR" run build']);
assert.equal(packageConfig.main, "lib/index.js");
assert.equal(packageConfig.dependencies["firebase-admin"], "14.5.0");
assert.equal(packageConfig.dependencies["firebase-functions"], "7.4.0");

console.log("[asset-admin] callable exports and singleton contract: OK");
console.log("[asset-admin] merged Firestore rule guardrails: OK");
console.log("[asset-admin] independent Firebase codebase config: OK");

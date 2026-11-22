import {createHash, randomUUID} from "node:crypto";
import {
  DocumentReference,
  DocumentSnapshot,
  getFirestore,
  Timestamp,
  Transaction,
} from "firebase-admin/firestore";
import {CallableRequest, HttpsError, onCall} from "firebase-functions/v2/https";

const REGION = "us-central1";
const LEGACY_ADMIN_EMAIL = "admin@metamotion.io";
const RELEASE_APP_ID = "7047676595341307";
const RELEASE_CHANNEL = "alpha";
const RECENT_AUTH_SECONDS = 10 * 60;
const MAX_DRAFT_CANONICAL_BYTES = 250_000;
const MAX_NOTE_LENGTH = 500;
const MAX_GENERIC_DEPTH = 20;
const MAX_PREVIEW_BYTES = 96 * 1024;
const DASHBOARD_PREVIEW_BUDGET_BYTES = 128 * 1024;
const MAX_DASHBOARD_LOG_LINES = 8;
const MAX_DASHBOARD_LOG_MESSAGE_LENGTH = 400;
const MAX_STAGING_LIST_ITEMS = 100;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH_PATTERN = /^[0-9a-f]{64}$/i;
const SAFE_SKU_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const GENERATION_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;

type JsonRecord = Record<string, unknown>;

interface AdminIdentity {
  uid: string;
  email: string;
}

interface ValidatedDraft {
  settings: JsonRecord;
  catalog: JsonRecord;
  settingsJson: string;
  catalogJson: string;
  settingsSha256: string;
  catalogSha256: string;
  revision: string;
  bundleCount: number;
  requiredCount: number;
  iapCount: number;
}

interface ResponseBudget {
  previewBytesRemaining: number;
  manifestEntriesRemaining: number;
  catalogEntriesRemaining: number;
  stagingItemsRemaining: number;
}

interface ResumeEvidence {
  schemaVersion: 3;
  state: "awaiting_meta_verification";
  metaAppId: string;
  channel: string;
  metaBuildId: string | null;
  generation: string;
  manifestSha256: string;
  manifestPayloadSha256: string;
  apkSha256: string;
  metaConfigSha256: string;
  entryCount: number;
  metaUploadCompletedAtUtc: string;
}

function db() {
  return getFirestore();
}

function isPlainRecord(value: unknown): value is JsonRecord {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(message: string): never {
  throw new HttpsError("invalid-argument", message);
}

function requireExactObject(
  value: unknown,
  label: string,
  allowedKeys: readonly string[],
  requiredKeys: readonly string[],
): JsonRecord {
  if (!isPlainRecord(value)) fail(`${label}는 객체여야 합니다.`);
  const allowed = new Set(allowedKeys);
  const keys = Object.keys(value);
  const unknown = keys.filter((key) => !allowed.has(key));
  if (unknown.length > 0) fail(`${label}에 허용되지 않은 필드가 있습니다: ${unknown.join(", ")}`);
  const missing = requiredKeys.filter((key) => !Object.prototype.hasOwnProperty.call(value, key));
  if (missing.length > 0) fail(`${label} 필수 필드가 없습니다: ${missing.join(", ")}`);
  return value;
}

function requireString(value: unknown, label: string, maxLength: number, pattern?: RegExp): string {
  if (typeof value !== "string") fail(`${label}는 문자열이어야 합니다.`);
  const normalized = value.trim();
  if (value !== normalized) fail(`${label} 앞뒤에 공백을 사용할 수 없습니다.`);
  if (normalized.length < 1 || normalized.length > maxLength) {
    fail(`${label} 길이가 올바르지 않습니다.`);
  }
  if (pattern && !pattern.test(normalized)) fail(`${label} 형식이 올바르지 않습니다.`);
  return normalized;
}

function optionalString(value: unknown, label: string, maxLength: number): string {
  if (value === undefined) return "";
  if (typeof value !== "string") fail(`${label}는 문자열이어야 합니다.`);
  const normalized = value.trim();
  if (value !== normalized) fail(`${label} 앞뒤에 공백을 사용할 수 없습니다.`);
  if (normalized.length > maxLength) fail(`${label} 길이가 너무 깁니다.`);
  return normalized;
}

function requireBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") fail(`${label}는 boolean이어야 합니다.`);
  return value;
}

function requireStringArray(
  value: unknown,
  label: string,
  maxItems: number,
  maxItemLength: number,
  allowEmpty = true,
): string[] {
  if (!Array.isArray(value) || value.length > maxItems || (!allowEmpty && value.length === 0)) {
    fail(`${label} 배열 크기가 올바르지 않습니다.`);
  }
  const result: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < value.length; index += 1) {
    const item = requireString(value[index], `${label}[${index}]`, maxItemLength);
    const normalizedKey = item.toLocaleLowerCase("en-US");
    if (seen.has(normalizedKey)) fail(`${label}에 중복 값이 있습니다: ${item}`);
    seen.add(normalizedKey);
    result.push(item);
  }
  return result;
}

function assertSafeJson(value: unknown, label: string, depth = 0): void {
  if (depth > MAX_GENERIC_DEPTH) fail(`${label}의 JSON 중첩이 너무 깊습니다.`);
  if (value === null || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail(`${label}에 유한하지 않은 숫자가 있습니다.`);
    return;
  }
  if (typeof value === "string") {
    if (value.length > 16_384 || /[\u0000]/.test(value)) fail(`${label}에 허용되지 않은 문자열이 있습니다.`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 5_000) fail(`${label} 배열이 너무 큽니다.`);
    value.forEach((entry, index) => assertSafeJson(entry, `${label}[${index}]`, depth + 1));
    return;
  }
  if (!isPlainRecord(value)) fail(`${label}에 JSON이 아닌 값이 있습니다.`);
  const keys = Object.keys(value);
  if (keys.length > 1_000) fail(`${label} 객체가 너무 큽니다.`);
  for (const key of keys) {
    if (key === "__proto__" || key === "prototype" || key === "constructor") {
      fail(`${label}에 금지된 속성명이 있습니다.`);
    }
    if (key.length > 200 || /[\u0000]/.test(key)) fail(`${label}에 잘못된 속성명이 있습니다.`);
    assertSafeJson(value[key], `${label}.${key}`, depth + 1);
  }
}

function stableJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((entry) => stableJsonValue(entry));
  if (!isPlainRecord(value)) return value;
  const sorted: JsonRecord = {};
  for (const key of Object.keys(value).sort()) sorted[key] = stableJsonValue(value[key]);
  return sorted;
}

function canonicalJson(value: JsonRecord): string {
  return `${JSON.stringify(stableJsonValue(value), null, 2)}\n`;
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function assertSafeAssetFileName(value: string, label: string): void {
  const normalized = value.toLocaleLowerCase("en-US");
  if (value === "." || value === ".." || normalized === "settings.json" || normalized.endsWith(".manifest")) {
    fail(`${label}은 예약된 Asset 파일명입니다: ${value}`);
  }
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(value) || /[. ]$/.test(value)) {
    fail(`${label}은 Windows에서 안전한 단일 파일명이 아닙니다: ${value}`);
  }
  const windowsBaseName = normalized.split(".", 1)[0];
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(windowsBaseName)) {
    fail(`${label}은 Windows 예약 장치명입니다: ${value}`);
  }
}

function validateSettings(settings: JsonRecord): Map<string, JsonRecord> {
  if (!Object.prototype.hasOwnProperty.call(settings, "bundles") ||
      !Object.prototype.hasOwnProperty.call(settings, "packages")) {
    fail("settings.json에는 bundles와 packages가 필요합니다.");
  }
  if (!Array.isArray(settings.bundles) || settings.bundles.length < 1 || settings.bundles.length > 250) {
    fail("settings.json bundles 배열 크기가 올바르지 않습니다.");
  }

  const bundles = new Map<string, JsonRecord>();
  const skuCaseInsensitive = new Set<string>();
  settings.bundles.forEach((raw, index) => {
    const entry = requireExactObject(
      raw,
      `settings.json bundles[${index}]`,
      ["sku", "available", "fileNames"],
      ["sku", "available", "fileNames"],
    );
    const sku = requireString(entry.sku, `settings.json bundles[${index}].sku`, 128, SAFE_SKU_PATTERN);
    assertSafeAssetFileName(sku, `settings.json bundles[${index}].sku`);
    requireBoolean(entry.available, `settings.json bundles[${index}].available`);
    const fileNames = requireStringArray(
      entry.fileNames,
      `settings.json bundles[${index}].fileNames`,
      1_000,
      256,
      false,
    );
    for (const fileName of fileNames) {
      assertSafeAssetFileName(fileName, `settings.json bundles[${index}].fileNames`);
    }
    const insensitive = sku.toLocaleLowerCase("en-US");
    if (bundles.has(sku) || skuCaseInsensitive.has(insensitive)) fail(`settings.json SKU가 중복됩니다: ${sku}`);
    bundles.set(sku, entry);
    skuCaseInsensitive.add(insensitive);
  });

  if (!Array.isArray(settings.packages) || settings.packages.length > 250) {
    fail("settings.json packages 배열 크기가 올바르지 않습니다.");
  }
  const packageTags = new Set<string>();
  const bundleSkus = new Set<string>();
  settings.packages.forEach((raw, index) => {
    const entry = requireExactObject(
      raw,
      `settings.json packages[${index}]`,
      [
        "packageTag", "available", "tags", "contentTags", "contentLevels", "avatarTags",
        "mapTags", "bundleSku", "noCenter", "contestLocked",
      ],
      [
        "packageTag", "available", "tags", "contentTags", "contentLevels", "avatarTags",
        "mapTags", "bundleSku", "noCenter", "contestLocked",
      ],
    );
    const packageTag = requireString(entry.packageTag, `settings.json packages[${index}].packageTag`, 128, SAFE_SKU_PATTERN);
    const bundleSku = requireString(entry.bundleSku, `settings.json packages[${index}].bundleSku`, 128, SAFE_SKU_PATTERN);
    assertSafeAssetFileName(packageTag, `settings.json packages[${index}].packageTag`);
    assertSafeAssetFileName(bundleSku, `settings.json packages[${index}].bundleSku`);
    if (packageTags.has(packageTag)) fail(`packageTag가 중복됩니다: ${packageTag}`);
    if (bundleSkus.has(bundleSku)) fail(`package bundleSku가 중복됩니다: ${bundleSku}`);
    packageTags.add(packageTag);
    bundleSkus.add(bundleSku);
    requireBoolean(entry.available, `settings.json packages[${index}].available`);
    requireBoolean(entry.noCenter, `settings.json packages[${index}].noCenter`);
    requireBoolean(entry.contestLocked, `settings.json packages[${index}].contestLocked`);
    const contentTags = requireStringArray(entry.contentTags, `settings.json packages[${index}].contentTags`, 250, 128);
    requireStringArray(entry.tags, `settings.json packages[${index}].tags`, 250, 128);
    requireStringArray(entry.avatarTags, `settings.json packages[${index}].avatarTags`, 250, 128);
    requireStringArray(entry.mapTags, `settings.json packages[${index}].mapTags`, 250, 128);
    if (!Array.isArray(entry.contentLevels) || entry.contentLevels.length !== contentTags.length) {
      fail(`settings.json packages[${index}] contentLevels 길이가 contentTags와 다릅니다.`);
    }
    entry.contentLevels.forEach((level, levelIndex) => {
      if (!Number.isSafeInteger(level) || Number(level) < 0 || Number(level) > 100) {
        fail(`settings.json packages[${index}].contentLevels[${levelIndex}] 값이 올바르지 않습니다.`);
      }
    });
  });
  return bundles;
}

function validateCatalog(catalog: JsonRecord, settingsBundles: Map<string, JsonRecord>): {required: number; iap: number} {
  requireExactObject(catalog, "asset_bundle_catalog.json", ["schemaVersion", "bundles"], ["schemaVersion", "bundles"]);
  if (catalog.schemaVersion !== 1) fail("asset_bundle_catalog.json schemaVersion은 1이어야 합니다.");
  if (!Array.isArray(catalog.bundles) || catalog.bundles.length < 1 || catalog.bundles.length > 250) {
    fail("asset_bundle_catalog.json bundles 배열 크기가 올바르지 않습니다.");
  }

  const catalogSkus = new Set<string>();
  const catalogSkuCaseInsensitive = new Set<string>();
  const sourcePaths = new Set<string>();
  let required = 0;
  let iap = 0;
  catalog.bundles.forEach((raw, index) => {
    const entry = requireExactObject(
      raw,
      `asset_bundle_catalog.json bundles[${index}]`,
      ["sku", "sourcePath", "access", "iapSku"],
      ["sku", "sourcePath", "access", "iapSku"],
    );
    const sku = requireString(entry.sku, `catalog bundles[${index}].sku`, 128, SAFE_SKU_PATTERN);
    assertSafeAssetFileName(sku, `catalog bundles[${index}].sku`);
    const sourcePath = requireString(entry.sourcePath, `catalog bundles[${index}].sourcePath`, 512);
    const access = requireString(entry.access, `catalog bundles[${index}].access`, 16);
    const iapSku = optionalString(entry.iapSku, `catalog bundles[${index}].iapSku`, 128);
    if (!sourcePath.startsWith("Assets/") || sourcePath.includes("\\") || /[\u0000\r\n:*?"<>|]/.test(sourcePath)) {
      fail(`catalog sourcePath는 Assets 아래의 정규 상대 경로여야 합니다: ${sourcePath}`);
    }
    const segments = sourcePath.split("/");
    if (segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) {
      fail(`catalog sourcePath에 잘못된 경로 조각이 있습니다: ${sourcePath}`);
    }
    if (access !== "required" && access !== "iap") fail(`catalog access가 잘못되었습니다: ${sku}`);
    if (access === "required") {
      if (iapSku !== "") fail(`필수 번들은 iapSku가 비어 있어야 합니다: ${sku}`);
      required += 1;
    } else {
      if (!SAFE_SKU_PATTERN.test(iapSku) || iapSku !== sku) {
        fail(`유료 번들의 iapSku는 개별 bundle SKU와 같아야 합니다: ${sku}`);
      }
      assertSafeAssetFileName(iapSku, `catalog bundles[${index}].iapSku`);
      iap += 1;
    }
    const insensitive = sku.toLocaleLowerCase("en-US");
    if (catalogSkus.has(sku) || catalogSkuCaseInsensitive.has(insensitive)) fail(`catalog SKU가 중복됩니다: ${sku}`);
    if (sourcePaths.has(sourcePath.toLocaleLowerCase("en-US"))) fail(`catalog sourcePath가 중복됩니다: ${sourcePath}`);
    catalogSkus.add(sku);
    catalogSkuCaseInsensitive.add(insensitive);
    sourcePaths.add(sourcePath.toLocaleLowerCase("en-US"));
  });

  const missingInCatalog = [...settingsBundles.keys()].filter((sku) => !catalogSkus.has(sku));
  const missingInSettings = [...catalogSkus].filter((sku) => !settingsBundles.has(sku));
  if (missingInCatalog.length || missingInSettings.length) {
    fail(
      `settings/catalog SKU가 일치하지 않습니다. catalog 누락=[${missingInCatalog.join(", ")}], ` +
      `settings 누락=[${missingInSettings.join(", ")}]`,
    );
  }
  return {required, iap};
}

function validateDraftDocuments(settingsInput: unknown, catalogInput: unknown): ValidatedDraft {
  if (!isPlainRecord(settingsInput)) fail("settings는 객체여야 합니다.");
  if (!isPlainRecord(catalogInput)) fail("catalog는 객체여야 합니다.");
  assertSafeJson(settingsInput, "settings");
  assertSafeJson(catalogInput, "catalog");
  const settingsJson = canonicalJson(settingsInput);
  const catalogJson = canonicalJson(catalogInput);
  const canonicalBytes = Buffer.byteLength(settingsJson, "utf8") + Buffer.byteLength(catalogJson, "utf8");
  if (canonicalBytes > MAX_DRAFT_CANONICAL_BYTES) {
    fail(`settings와 catalog의 정규화된 합산 크기는 ${MAX_DRAFT_CANONICAL_BYTES} bytes 이하여야 합니다.`);
  }
  const settings = JSON.parse(settingsJson) as JsonRecord;
  const catalog = JSON.parse(catalogJson) as JsonRecord;
  const settingsBundles = validateSettings(settings);
  const counts = validateCatalog(catalog, settingsBundles);
  const settingsSha256 = sha256(settingsJson);
  const catalogSha256 = sha256(catalogJson);
  const revision = sha256(`asset-release-draft-v1\n${settingsSha256}\n${catalogSha256}\n`);
  return {
    settings,
    catalog,
    settingsJson,
    catalogJson,
    settingsSha256,
    catalogSha256,
    revision,
    bundleCount: settingsBundles.size,
    requiredCount: counts.required,
    iapCount: counts.iap,
  };
}

function requireAdmin(request: CallableRequest<unknown>, recentAuth: boolean): AdminIdentity {
  if (!request.auth) throw new HttpsError("unauthenticated", "로그인이 필요합니다.");
  const token = request.auth.token;
  const email = typeof token.email === "string" ? token.email.toLocaleLowerCase("en-US") : "";
  const hasAdminClaim = token.assetReleaseAdmin === true;
  const isVerifiedLegacyAdmin = email === LEGACY_ADMIN_EMAIL && token.email_verified === true;
  if (!hasAdminClaim && !isVerifiedLegacyAdmin) {
    throw new HttpsError("permission-denied", "Asset 릴리스 관리자 권한이 필요합니다.");
  }
  if (recentAuth) {
    const authTime = Number(token.auth_time);
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(authTime) || authTime > nowSeconds + 60 || nowSeconds - authTime > RECENT_AUTH_SECONDS) {
      throw new HttpsError("failed-precondition", "보안을 위해 다시 로그인한 후 작업을 실행하십시오.");
    }
  }
  return {uid: request.auth.uid, email};
}

function timestampMillis(value: unknown): number | null {
  return value instanceof Timestamp ? value.toMillis() : null;
}

function safeStoredString(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000\r]/g, "").slice(0, maxLength);
}

function safeHash(value: unknown): string {
  return typeof value === "string" && HASH_PATTERN.test(value) ? value.toLowerCase() : "";
}

function hasNoReviewReason(value: unknown): boolean {
  return value === undefined || value === null || value === "";
}

function storedContractFailure(message: string): never {
  throw new HttpsError("failed-precondition", message);
}

function requireStoredId(value: unknown, label: string, pattern: RegExp, maxLength: number): string {
  if (typeof value !== "string" || value.length < 1 || value.length > maxLength ||
      value !== value.trim() || !pattern.test(value)) {
    storedContractFailure(`${label} 저장값이 올바르지 않습니다.`);
  }
  return value;
}

function requireStoredHash(value: unknown, label: string): string {
  const normalized = safeHash(value);
  if (!normalized) storedContractFailure(`${label} SHA-256 저장값이 없습니다.`);
  return normalized;
}

function requireReleaseTarget(data: JsonRecord, label: string): void {
  if (data.appId !== RELEASE_APP_ID || data.channel !== RELEASE_CHANNEL) {
    storedContractFailure(`${label} 대상 앱 또는 채널이 승인된 값과 다릅니다.`);
  }
}

function pendingReceiptFromJob(data: JsonRecord): JsonRecord | null {
  if (!isPlainRecord(data.artifacts) || !isPlainRecord(data.artifacts.pendingManifestReceipt)) return null;
  return data.artifacts.pendingManifestReceipt;
}

function isUnresolvedManifestReview(data: JsonRecord): boolean {
  if (data.action !== "release" || data.status !== "requires_review") return false;
  const receipt = pendingReceiptFromJob(data);
  return data.phase === "awaiting_meta_verification" ||
    data.reviewReason === "meta_verification_required" ||
    receipt?.exists === true;
}

function artifactSha256(artifacts: unknown, topLevelKey: string, fileKey: string): string {
  if (!isPlainRecord(artifacts)) return "";
  const topLevel = safeHash(artifacts[topLevelKey]);
  if (topLevel) return topLevel;
  if (!isPlainRecord(artifacts.files) || !isPlainRecord(artifacts.files[fileKey])) return "";
  return safeHash(artifacts.files[fileKey].sha256);
}

function preparedFingerprintSha256(preparedData: JsonRecord): string {
  const result = isPlainRecord(preparedData.result) ? preparedData.result : null;
  const fingerprint = result && isPlainRecord(result.fingerprint) ? result.fingerprint : null;
  if (!fingerprint) storedContractFailure("prepare 작업에 artifact fingerprint가 없습니다.");
  const normalized: JsonRecord = {};
  for (const name of ["settings", "catalog", "policy", "manifest", "metaConfig", "apk"] as const) {
    if (!isPlainRecord(fingerprint[name])) storedContractFailure(`prepare fingerprint에 ${name}가 없습니다.`);
    const fileHash = requireStoredHash(fingerprint[name].sha256, `prepare fingerprint ${name}`);
    const sizeBytes = safeInteger(fingerprint[name].sizeBytes);
    if (sizeBytes === null) storedContractFailure(`prepare fingerprint ${name} 크기가 올바르지 않습니다.`);
    normalized[name] = {sha256: fileHash, sizeBytes};
  }
  const generation = requireStoredId(fingerprint.generation, "prepare fingerprint generation", GENERATION_PATTERN, 64);
  const entryCount = safeInteger(fingerprint.entryCount, 1);
  if (entryCount === null) storedContractFailure("prepare fingerprint entryCount가 올바르지 않습니다.");
  normalized.generation = generation;
  normalized.entryCount = entryCount;
  return sha256(JSON.stringify(normalized));
}

function validateResumeEvidence(
  sourceData: JsonRecord,
  preparedData: JsonRecord,
  generation: string,
): ResumeEvidence {
  const sourceArtifacts = isPlainRecord(sourceData.artifacts) ? sourceData.artifacts : null;
  const preparedArtifacts = isPlainRecord(preparedData.artifacts) ? preparedData.artifacts : null;
  const receipt = sourceArtifacts && isPlainRecord(sourceArtifacts.pendingManifestReceipt)
    ? sourceArtifacts.pendingManifestReceipt
    : null;
  if (!receipt || receipt.exists !== true || receipt.canResume !== true || receipt.schemaVersion !== 3) {
    storedContractFailure("source release 작업에 schemaVersion 3의 재개 가능한 영수증이 없습니다.");
  }
  if (receipt.state !== "awaiting_meta_verification" || receipt.metaAppId !== RELEASE_APP_ID ||
      receipt.channel !== RELEASE_CHANNEL) {
    storedContractFailure("pending receipt의 상태, Meta 앱 또는 채널이 승인된 manifest 대기 값과 다릅니다.");
  }
  const receiptGeneration = requireStoredId(receipt.generation, "pending receipt generation", GENERATION_PATTERN, 64);
  if (receiptGeneration !== generation) {
    storedContractFailure("pending receipt generation이 source release generation과 다릅니다.");
  }
  const entryCount = safeInteger(receipt.entryCount, 1);
  if (entryCount === null) storedContractFailure("pending receipt entryCount가 올바르지 않습니다.");
  const completedAt = typeof receipt.metaUploadCompletedAtUtc === "string"
    ? receipt.metaUploadCompletedAtUtc
    : "";
  if (!completedAt || completedAt !== completedAt.trim() || !Number.isFinite(Date.parse(completedAt))) {
    storedContractFailure("pending receipt 완료 시각이 올바르지 않습니다.");
  }
  const manifestSha256 = requireStoredHash(receipt.manifestSha256, "pending receipt manifest");
  const manifestPayloadSha256 = requireStoredHash(
    receipt.manifestPayloadSha256,
    "pending receipt manifest payload",
  );
  if (manifestPayloadSha256 !== manifestSha256) {
    storedContractFailure("pending receipt의 manifest payload SHA-256이 manifest SHA-256과 다릅니다.");
  }
  let metaBuildId: string | null = null;
  if (receipt.metaBuildId !== undefined && receipt.metaBuildId !== null && receipt.metaBuildId !== "") {
    metaBuildId = requireStoredId(receipt.metaBuildId, "pending receipt Meta build ID", /^[A-Za-z0-9._:-]+$/, 128);
  }
  const evidence: ResumeEvidence = {
    schemaVersion: 3,
    state: "awaiting_meta_verification",
    metaAppId: RELEASE_APP_ID,
    channel: RELEASE_CHANNEL,
    metaBuildId,
    generation,
    manifestSha256,
    manifestPayloadSha256,
    apkSha256: requireStoredHash(receipt.apkSha256, "pending receipt APK"),
    metaConfigSha256: requireStoredHash(receipt.metaConfigSha256, "pending receipt Meta config"),
    entryCount,
    metaUploadCompletedAtUtc: completedAt,
  };
  const preparedResult = isPlainRecord(preparedData.result) ? preparedData.result : null;
  const fingerprint = preparedResult && isPlainRecord(preparedResult.fingerprint)
    ? preparedResult.fingerprint
    : null;
  if (!fingerprint || fingerprint.generation !== generation || fingerprint.entryCount !== evidence.entryCount) {
    storedContractFailure("pending receipt가 prepare fingerprint의 generation/entryCount와 다릅니다.");
  }
  if (!isPlainRecord(fingerprint.manifest) || !isPlainRecord(fingerprint.apk) ||
      !isPlainRecord(fingerprint.metaConfig) ||
      safeHash(fingerprint.manifest.sha256) !== evidence.manifestSha256 ||
      safeHash(fingerprint.apk.sha256) !== evidence.apkSha256 ||
      safeHash(fingerprint.metaConfig.sha256) !== evidence.metaConfigSha256) {
    storedContractFailure("pending receipt hash가 prepare fingerprint와 다릅니다.");
  }
  const expectedHashes: Array<[string, string, string]> = [
    ["manifest", evidence.manifestSha256, artifactSha256(sourceArtifacts, "manifestSha256", "manifest")],
    ["APK", evidence.apkSha256, artifactSha256(sourceArtifacts, "apkSha256", "apk")],
    ["Meta config", evidence.metaConfigSha256, artifactSha256(sourceArtifacts, "configSha256", "metaConfig")],
    ["prepared manifest", evidence.manifestSha256, artifactSha256(preparedArtifacts, "manifestSha256", "manifest")],
    ["prepared APK", evidence.apkSha256, artifactSha256(preparedArtifacts, "apkSha256", "apk")],
    ["prepared Meta config", evidence.metaConfigSha256, artifactSha256(preparedArtifacts, "configSha256", "metaConfig")],
  ];
  for (const [label, expected, actual] of expectedHashes) {
    if (!actual || actual !== expected) {
      storedContractFailure(`pending receipt와 ${label} SHA-256이 일치하지 않습니다.`);
    }
  }
  const approvedManifest = requireStoredHash(preparedData.approvedManifestSha256, "approved manifest");
  const approvedConfig = requireStoredHash(preparedData.approvedConfigSha256, "approved Meta config");
  if (approvedManifest !== evidence.manifestSha256 || approvedConfig !== evidence.metaConfigSha256) {
    storedContractFailure("pending receipt hash가 관리자가 승인한 prepare hash와 다릅니다.");
  }
  const computedFingerprintHash = preparedFingerprintSha256(preparedData);
  const approvedFingerprintHash = requireStoredHash(preparedData.approvedFingerprintSha256, "approved fingerprint");
  const storedFingerprintHash = requireStoredHash(sourceData.preparedFingerprintSha256, "source prepared fingerprint");
  const sourceApprovedFingerprintHash = requireStoredHash(
    sourceData.approvedFingerprintSha256,
    "source approved fingerprint",
  );
  if (storedFingerprintHash !== computedFingerprintHash || approvedFingerprintHash !== computedFingerprintHash ||
      sourceApprovedFingerprintHash !== computedFingerprintHash) {
    storedContractFailure("source release가 검증한 prepare fingerprint가 현재 prepare 작업과 다릅니다.");
  }
  const releaseAttemptStartedAt = timestampMillis(sourceData.releaseAttemptStartedAt);
  const completedAtMs = Date.parse(completedAt);
  if (releaseAttemptStartedAt === null || completedAtMs < releaseAttemptStartedAt ||
      completedAtMs > Date.now() + 5 * 60 * 1_000) {
    storedContractFailure("pending receipt 시각이 source release 시도와 일치하지 않습니다.");
  }
  return evidence;
}

function safeInteger(value: unknown, minimum = 0): number | null {
  return Number.isSafeInteger(value) && Number(value) >= minimum ? Number(value) : null;
}

function safeFileSummary(value: unknown): JsonRecord | null {
  if (!isPlainRecord(value)) return null;
  const result: JsonRecord = {exists: value.exists === true};
  const sizeBytes = safeInteger(value.sizeBytes);
  const hash = safeHash(value.sha256);
  const modifiedAt = safeStoredString(value.modifiedAt, 64);
  if (sizeBytes !== null) result.sizeBytes = sizeBytes;
  if (hash) result.sha256 = hash;
  if (modifiedAt) result.modifiedAt = modifiedAt;
  return result;
}

function safeStringList(value: unknown, maximumItems = MAX_STAGING_LIST_ITEMS): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, Math.min(MAX_STAGING_LIST_ITEMS, Math.max(0, maximumItems)))
    .map((item) => safeStoredString(item, 256))
    .filter((item) => item.length > 0);
}

function safeJsonPreview(value: unknown, budget: ResponseBudget | undefined): string | null {
  if (!budget) return null;
  let textValue: string;
  try {
    if (typeof value === "string") {
      textValue = value;
    } else {
      const serialized = JSON.stringify(value);
      if (typeof serialized !== "string") return null;
      textValue = serialized;
    }
    const parsed = JSON.parse(textValue) as unknown;
    if (!isPlainRecord(parsed)) return null;
  } catch {
    return null;
  }
  const size = Buffer.byteLength(textValue, "utf8");
  if (size > MAX_PREVIEW_BYTES || size > budget.previewBytesRemaining) return null;
  budget.previewBytesRemaining -= size;
  return textValue;
}

function safePendingManifestReceipt(value: unknown): JsonRecord | null {
  if (!isPlainRecord(value)) return null;
  const state = safeStoredString(value.state, 64);
  const metaAppId = safeStoredString(value.metaAppId, 64);
  const channel = safeStoredString(value.channel, 32);
  const metaBuildIdCandidate = safeStoredString(value.metaBuildId, 128);
  const metaBuildIdMissing = value.metaBuildId === undefined || value.metaBuildId === null || value.metaBuildId === "";
  const metaBuildId = typeof value.metaBuildId === "string" && value.metaBuildId === metaBuildIdCandidate &&
    /^[A-Za-z0-9._:-]{1,128}$/.test(metaBuildIdCandidate) ? metaBuildIdCandidate : "";
  const metaBuildIdValid = metaBuildIdMissing || Boolean(metaBuildId);
  const generation = safeStoredString(value.generation, 64);
  const manifestSha256 = safeHash(value.manifestSha256);
  const manifestPayloadSha256 = safeHash(value.manifestPayloadSha256);
  const apkSha256 = safeHash(value.apkSha256);
  const metaConfigSha256 = safeHash(value.metaConfigSha256 ?? value.configSha256);
  const completedAt = safeStoredString(value.metaUploadCompletedAtUtc, 64);
  const entryCount = safeInteger(value.entryCount, 1);
  const schemaVersion = safeInteger(value.schemaVersion, 1);
  const receipt: JsonRecord = {
    exists: value.exists === true,
    canResume: value.exists === true && value.canResume === true && schemaVersion === 3 && entryCount !== null &&
      state === "awaiting_meta_verification" && metaAppId === RELEASE_APP_ID && channel === RELEASE_CHANNEL &&
      metaBuildIdValid &&
      GENERATION_PATTERN.test(generation) && Boolean(manifestSha256 && manifestPayloadSha256 && apkSha256 &&
        metaConfigSha256 && completedAt) && manifestPayloadSha256 === manifestSha256 &&
      Number.isFinite(Date.parse(completedAt)),
  };
  if (state) receipt.state = state;
  if (metaAppId) receipt.metaAppId = metaAppId;
  if (channel) receipt.channel = channel;
  receipt.metaBuildId = metaBuildId || null;
  if (GENERATION_PATTERN.test(generation)) receipt.generation = generation;
  if (manifestSha256) receipt.manifestSha256 = manifestSha256;
  if (manifestPayloadSha256) receipt.manifestPayloadSha256 = manifestPayloadSha256;
  if (apkSha256) receipt.apkSha256 = apkSha256;
  if (metaConfigSha256) receipt.metaConfigSha256 = metaConfigSha256;
  if (completedAt) receipt.metaUploadCompletedAtUtc = completedAt;
  if (entryCount !== null) receipt.entryCount = entryCount;
  if (schemaVersion !== null) receipt.schemaVersion = schemaVersion;
  const baseRemoteExists = value.baseRemoteExists;
  if (typeof baseRemoteExists === "boolean") receipt.baseRemoteExists = baseRemoteExists;
  const baseRemoteSha256 = safeHash(value.baseRemoteSha256);
  const baseRemoteGeneration = safeStoredString(value.baseRemoteGeneration, 64);
  if (baseRemoteSha256) receipt.baseRemoteSha256 = baseRemoteSha256;
  if (baseRemoteGeneration && GENERATION_PATTERN.test(baseRemoteGeneration)) {
    receipt.baseRemoteGeneration = baseRemoteGeneration;
  }
  return receipt;
}

function safeManifestSummary(value: unknown, budget: ResponseBudget | undefined): JsonRecord | null {
  if (!isPlainRecord(value)) return null;
  const summary: JsonRecord = {};
  const schemaVersion = safeInteger(value.schemaVersion);
  const generation = safeStoredString(value.generation, 64);
  const generatedAtUtc = safeStoredString(value.generatedAtUtc, 64);
  const applicationIdentifier = safeStoredString(value.applicationIdentifier, 256);
  const minimumAppVersion = safeStoredString(value.minimumAppVersion, 64);
  if (schemaVersion !== null) summary.schemaVersion = schemaVersion;
  if (generation && GENERATION_PATTERN.test(generation)) summary.generation = generation;
  if (generatedAtUtc) summary.generatedAtUtc = generatedAtUtc;
  if (applicationIdentifier) summary.applicationIdentifier = applicationIdentifier;
  if (minimumAppVersion) summary.minimumAppVersion = minimumAppVersion;
  const androidVersionCode = safeInteger(value.androidVersionCode);
  if (androidVersionCode !== null) summary.androidVersionCode = androidVersionCode;
  const androidTargetSdkVersion = safeInteger(value.androidTargetSdkVersion);
  if (androidTargetSdkVersion !== null) summary.androidTargetSdkVersion = androidTargetSdkVersion;
  for (const key of ["entryCount", "requiredCount", "optionalCount", "totalSizeBytes"] as const) {
    const normalized = safeInteger(value[key]);
    if (normalized !== null) summary[key] = normalized;
  }
  const entries = Array.isArray(value.entries) ? value.entries : [];
  const limit = budget ? Math.min(100, budget.manifestEntriesRemaining) : 0;
  summary.entries = entries.slice(0, limit).flatMap((entry): JsonRecord[] => {
    if (!isPlainRecord(entry)) return [];
    const normalized: JsonRecord = {
      sku: safeStoredString(entry.sku, 128),
      fileName: safeStoredString(entry.fileName, 256),
      version: safeStoredString(entry.version, 128),
      kind: safeStoredString(entry.kind, 40),
      required: entry.required === true,
      iapSku: safeStoredString(entry.iapSku, 128),
    };
    const sizeBytes = safeInteger(entry.sizeBytes);
    const unityCrc = safeInteger(entry.unityCrc);
    const hash = safeHash(entry.sha256);
    if (sizeBytes !== null) normalized.sizeBytes = sizeBytes;
    if (unityCrc !== null) normalized.unityCrc = unityCrc;
    if (hash) normalized.sha256 = hash;
    return [normalized];
  });
  if (budget) budget.manifestEntriesRemaining -= (summary.entries as JsonRecord[]).length;
  const totalEntries = safeInteger(value.entryCount) ?? entries.length;
  summary.entriesOmitted = Math.max(0, totalEntries - (summary.entries as JsonRecord[]).length);
  return summary;
}

function safeCatalogSummary(value: unknown, budget: ResponseBudget | undefined): JsonRecord | null {
  if (!isPlainRecord(value)) return null;
  const summary: JsonRecord = {};
  for (const key of ["schemaVersion", "bundleCount", "requiredCount", "iapCount"] as const) {
    const normalized = safeInteger(value[key]);
    if (normalized !== null) summary[key] = normalized;
  }
  const bundles = Array.isArray(value.bundles) ? value.bundles : [];
  const limit = budget ? Math.min(100, budget.catalogEntriesRemaining) : 0;
  summary.bundles = bundles.slice(0, limit).flatMap((entry): JsonRecord[] => {
    if (!isPlainRecord(entry)) return [];
    return [{
      sku: safeStoredString(entry.sku, 128),
      sourcePath: safeStoredString(entry.sourcePath, 512),
      access: safeStoredString(entry.access, 16),
      iapSku: safeStoredString(entry.iapSku, 128),
    }];
  });
  if (budget) budget.catalogEntriesRemaining -= (summary.bundles as JsonRecord[]).length;
  const totalBundles = safeInteger(value.bundleCount) ?? bundles.length;
  summary.bundlesOmitted = Math.max(0, totalBundles - (summary.bundles as JsonRecord[]).length);
  return summary;
}

function safeArtifacts(
  value: unknown,
  budget?: ResponseBudget,
  includePreviews = false,
): JsonRecord | null {
  if (!isPlainRecord(value)) return null;
  const result: JsonRecord = {};
  const files = isPlainRecord(value.files) ? value.files : {};
  const fileNames = ["settings", "catalog", "policy", "manifest", "metaConfig", "apk"] as const;
  const safeFiles: JsonRecord = {};
  for (const fileName of fileNames) {
    const summary = safeFileSummary(files[fileName]);
    if (summary) safeFiles[fileName] = summary;
  }
  if (Object.keys(safeFiles).length > 0) result.files = safeFiles;

  const hashSources: Array<[string, unknown, string]> = [
    ["manifestSha256", files.manifest, "sha256"],
    ["configSha256", files.metaConfig, "sha256"],
    ["settingsSha256", files.settings, "sha256"],
    ["catalogSha256", files.catalog, "sha256"],
    ["policySha256", files.policy, "sha256"],
    ["apkSha256", files.apk, "sha256"],
  ];
  for (const [key, fileValue, fileHashKey] of hashSources) {
    const topLevelHash = safeHash(value[key]);
    const nestedHash = isPlainRecord(fileValue) ? safeHash(fileValue[fileHashKey]) : "";
    const normalized = topLevelHash || nestedHash;
    if (normalized) result[key] = normalized;
  }

  const manifestJson = safeJsonPreview(value.manifestJson, includePreviews ? budget : undefined);
  const configJson = safeJsonPreview(value.configJson, includePreviews ? budget : undefined);
  if (manifestJson !== null) result.manifestJson = manifestJson;
  if (configJson !== null) result.configJson = configJson;
  result.previewOmitted = {
    manifest: value.manifestJsonOmitted === true ||
      (value.manifestJson !== null && value.manifestJson !== undefined && manifestJson === null),
    config: value.configJsonOmitted === true ||
      (value.configJson !== null && value.configJson !== undefined && configJson === null),
  };

  const manifest = safeManifestSummary(value.manifest, budget);
  const catalog = safeCatalogSummary(value.catalog, budget);
  if (manifest) result.manifest = manifest;
  if (catalog) result.catalog = catalog;
  result.summaryOmitted = {
    manifestEntries: value.manifestEntriesTruncated === true || Number(manifest?.entriesOmitted ?? 0) > 0,
    catalogBundles: value.catalogBundlesTruncated === true || Number(catalog?.bundlesOmitted ?? 0) > 0,
    stagingFiles: value.stagingFilesTruncated === true,
  };

  if (isPlainRecord(value.staging)) {
    const missingFiles = safeStringList(value.staging.missingFiles, budget?.stagingItemsRemaining ?? 0);
    if (budget) budget.stagingItemsRemaining -= missingFiles.length;
    const unexpectedFiles = safeStringList(value.staging.unexpectedFiles, budget?.stagingItemsRemaining ?? 0);
    if (budget) budget.stagingItemsRemaining -= unexpectedFiles.length;
    result.staging = {
      fileCount: safeInteger(value.staging.fileCount),
      missingFiles,
      unexpectedFiles,
    };
  }
  if (isPlainRecord(value.bundleOutput)) {
    result.bundleOutput = {fileCount: safeInteger(value.bundleOutput.fileCount)};
  }
  const pendingManifestReceipt = safePendingManifestReceipt(value.pendingManifestReceipt);
  if (pendingManifestReceipt) result.pendingManifestReceipt = pendingManifestReceipt;
  return result;
}

function safeLogs(value: unknown): JsonRecord {
  if (!isPlainRecord(value)) return {lines: [], droppedLines: 0};
  const inputLines = Array.isArray(value.lines) ? value.lines : [];
  const visibleLines = inputLines.slice(-MAX_DASHBOARD_LOG_LINES);
  const lines = visibleLines.flatMap((entry): JsonRecord[] => {
    if (!isPlainRecord(entry)) return [];
    const source = entry.source === "stderr" ? "stderr" : entry.source === "runner" ? "runner" : "stdout";
    const at = safeStoredString(entry.at, 64);
    const message = safeStoredString(entry.message, MAX_DASHBOARD_LOG_MESSAGE_LENGTH)
      .replace(/(--app-secret(?:=|\s+))["']?[^\s"']+["']?/gi, "$1[REDACTED]")
      .replace(/(--token(?:=|\s+))["']?[^\s"']+["']?/gi, "$1[REDACTED]")
      .replace(/OC\|\d+\|[A-Za-z0-9._~-]+/g, "OC|[REDACTED]")
      .replace(/("private_key"\s*:\s*")[^"]+("?)/gi, "$1[REDACTED]$2");
    if (!message) return [];
    return [{at, source, message}];
  });
  const storedDropped = safeInteger(value.droppedLines) ?? 0;
  return {
    lines,
    droppedLines: storedDropped + Math.max(0, inputLines.length - visibleLines.length),
  };
}

function draftView(data: JsonRecord | undefined): JsonRecord | null {
  if (!data) return null;
  let settings: JsonRecord | null = isPlainRecord(data.settings) ? data.settings : null;
  let catalog: JsonRecord | null = isPlainRecord(data.catalog) ? data.catalog : null;
  let contentOmitted = settings === null || catalog === null;
  if (settings && catalog) {
    const combinedBytes = Buffer.byteLength(JSON.stringify(settings), "utf8") +
      Buffer.byteLength(JSON.stringify(catalog), "utf8");
    if (combinedBytes > MAX_DRAFT_CANONICAL_BYTES) {
      settings = null;
      catalog = null;
      contentOmitted = true;
    }
  }
  return {
    revision: safeStoredString(data.revision, 128),
    baseRevision: safeStoredString(data.baseRevision, 128),
    status: safeStoredString(data.status, 40) || "draft",
    note: safeStoredString(data.note, MAX_NOTE_LENGTH),
    settings,
    catalog,
    contentOmitted,
    settingsSha256: safeHash(data.settingsSha256),
    catalogSha256: safeHash(data.catalogSha256),
    bundleCount: Number.isSafeInteger(data.bundleCount) ? data.bundleCount : 0,
    requiredCount: Number.isSafeInteger(data.requiredCount) ? data.requiredCount : 0,
    iapCount: Number.isSafeInteger(data.iapCount) ? data.iapCount : 0,
    createdBy: safeStoredString(data.createdBy, 200),
    updatedBy: safeStoredString(data.updatedBy, 200),
    createdAtMs: timestampMillis(data.createdAt),
    updatedAtMs: timestampMillis(data.updatedAt),
  };
}

function jobView(id: string, data: JsonRecord, budget: ResponseBudget): JsonRecord {
  const runnerId = safeStoredString(data.runnerId ?? data.agentId, 128);
  const status = safeStoredString(data.status, 40) || "unknown";
  const artifactsSource = isPlainRecord(data.artifacts)
    ? data.artifacts
    : isPlainRecord(data.result) && isPlainRecord(data.result.artifacts) ? data.result.artifacts : null;
  const includePreviews = status === "awaiting_approval" || status === "upload_queued" || status === "requires_review";
  const artifacts = safeArtifacts(artifactsSource, budget, includePreviews);
  const pendingReceipt = artifacts && isPlainRecord(artifacts.pendingManifestReceipt)
    ? artifacts.pendingManifestReceipt
    : null;
  const error = isPlainRecord(data.error) ? {
    code: safeStoredString(data.error.code, 100),
    message: safeStoredString(data.error.message, 1_000),
  } : null;
  return {
    jobId: id,
    draftRevision: safeStoredString(data.draftRevision, 128),
    generation: safeStoredString(data.generation, 64),
    appId: data.appId === RELEASE_APP_ID ? RELEASE_APP_ID : "",
    channel: safeStoredString(data.channel, 32),
    action: safeStoredString(data.action, 32),
    status,
    phase: safeStoredString(data.phase, 64) || "unknown",
    progressPercent: typeof data.progressPercent === "number" && Number.isFinite(data.progressPercent)
      ? data.progressPercent
      : 0,
    safeMessage: safeStoredString(data.safeMessage, 1_000),
    errorCode: safeStoredString(data.errorCode, 100),
    requestedBy: safeStoredString(data.requestedBy, 200),
    requestedByEmail: safeStoredString(data.requestedByEmail, 320),
    approvedBy: safeStoredString(data.approvedBy, 200),
    approvedByEmail: safeStoredString(data.approvedByEmail, 320),
    runnerId,
    preparedJobId: safeStoredString(data.preparedJobId, 36),
    releaseJobId: safeStoredString(data.releaseJobId, 36),
    sourceJobId: safeStoredString(data.sourceJobId, 36),
    resumeJobId: safeStoredString(data.resumeJobId, 36),
    retriedFromJobId: safeStoredString(data.retriedFromJobId, 36),
    supersededByReleaseJobId: safeStoredString(data.supersededByReleaseJobId, 36),
    pruneStaging: data.pruneStaging === true,
    artifacts,
    logs: safeLogs(data.logs),
    error,
    reviewReason: safeStoredString(data.reviewReason, 200),
    failureStage: safeStoredString(data.failureStage, 64),
    externalSideEffectStarted: data.externalSideEffectStarted === true,
    retryable: data.retryable === true,
    retrySafe: data.retrySafe === true,
    retryAction: data.retryAction === "release" ? "release" : "",
    canRetryRelease: data.action === "release" && status === "failed" &&
      hasNoReviewReason(data.reviewReason) && data.failureStage === "preflight" &&
      data.externalSideEffectStarted === false && data.retryable === true && data.retrySafe === true &&
      data.retryAction === "release" &&
      !(typeof data.supersededByReleaseJobId === "string" && data.supersededByReleaseJobId.length > 0),
    canResumeManifest: data.action === "release" && status === "requires_review" &&
      data.phase === "awaiting_meta_verification" && data.appId === RELEASE_APP_ID &&
      data.channel === RELEASE_CHANNEL && pendingReceipt?.canResume === true &&
      pendingReceipt.schemaVersion === 3 && pendingReceipt.state === "awaiting_meta_verification" &&
      pendingReceipt.metaAppId === RELEASE_APP_ID && pendingReceipt.channel === RELEASE_CHANNEL &&
      pendingReceipt.manifestPayloadSha256 === pendingReceipt.manifestSha256 &&
      pendingReceipt.generation === data.generation,
    createdAtMs: timestampMillis(data.createdAt),
    updatedAtMs: timestampMillis(data.updatedAt),
    startedAtMs: timestampMillis(data.startedAt),
    completedAtMs: timestampMillis(data.completedAt) ?? timestampMillis(data.finishedAt),
    leaseUntilMs: timestampMillis(data.leaseExpiresAt),
  };
}

function pendingManifestReviewView(id: string, data: JsonRecord): JsonRecord {
  const receipt = safePendingManifestReceipt(pendingReceiptFromJob(data));
  return {
    blocked: true,
    jobId: id,
    generation: safeStoredString(data.generation, 64),
    phase: safeStoredString(data.phase, 64),
    reviewReason: safeStoredString(data.reviewReason, 200),
    receipt,
  };
}

function runnerView(id: string, data: JsonRecord): JsonRecord {
  const appId = data.targetAppId === RELEASE_APP_ID || data.appId === RELEASE_APP_ID ? RELEASE_APP_ID : "";
  const channel = data.channel === RELEASE_CHANNEL ? RELEASE_CHANNEL : "";
  return {
    runnerId: id,
    displayName: safeStoredString(data.displayName, 128) || id,
    status: safeStoredString(data.status, 40) || "unknown",
    version: safeStoredString(data.version, 64),
    currentJobId: safeStoredString(data.currentJobId, 36),
    appId,
    channel,
    targetValid: appId === RELEASE_APP_ID && channel === RELEASE_CHANNEL,
    lastHeartbeatAtMs: timestampMillis(data.lastHeartbeatAt),
  };
}

function currentReleaseView(data: JsonRecord | undefined, budget: ResponseBudget): JsonRecord | null {
  if (!data) return null;
  const publishedAtMs = timestampMillis(data.publishedAt);
  return {
    generation: publishedAtMs !== null ? safeStoredString(data.generation, 64) : "",
    preparedGeneration: safeStoredString(data.preparedGeneration, 64),
    channel: safeStoredString(data.channel, 32),
    jobId: safeStoredString(data.jobId ?? data.lastJobId, 36),
    draftRevision: safeStoredString(data.draftRevision ?? data.appliedDraftRevision, 128),
    lastAction: safeStoredString(data.lastAction, 32),
    artifacts: safeArtifacts(data.artifacts, budget, true),
    publishedAtMs,
    updatedAtMs: timestampMillis(data.updatedAt),
  };
}

async function writeAudit(
  transaction: Transaction,
  action: string,
  identity: AdminIdentity,
  details: JsonRecord,
  now: Timestamp,
): Promise<void> {
  const auditRef = db().collection("assetReleaseAudit").doc(randomUUID());
  transaction.create(auditRef, {
    action,
    actorUid: identity.uid,
    actorEmail: identity.email,
    details,
    createdAt: now,
  });
}

export const getAssetReleaseDashboard = onCall(
  {region: REGION},
  async (request) => {
    requireAdmin(request, false);
    requireExactObject(request.data ?? {}, "request", [], []);
    const database = db();
    const [draft, current, runners, jobs, pendingManifestReviews] = await Promise.all([
      database.collection("assetReleaseState").doc("draft").get(),
      database.collection("assetReleaseState").doc("current").get(),
      database.collection("assetReleaseRunners").limit(20).get(),
      database.collection("assetReleaseJobs").orderBy("updatedAt", "desc").limit(25).get(),
      database.collection("assetReleaseJobs").where("status", "==", "requires_review").get(),
    ]);
    const responseBudget: ResponseBudget = {
      previewBytesRemaining: DASHBOARD_PREVIEW_BUDGET_BYTES,
      manifestEntriesRemaining: 60,
      catalogEntriesRemaining: 60,
      stagingItemsRemaining: 100,
    };
    const jobViews = jobs.docs.map((document) => jobView(
      document.id,
      document.data() as JsonRecord,
      responseBudget,
    ));
    const pendingManifestReview = pendingManifestReviews.docs.find((document) =>
      isUnresolvedManifestReview(document.data() as JsonRecord),
    );
    return {
      ok: true,
      draft: draftView(draft.exists ? draft.data() as JsonRecord : undefined),
      currentRelease: currentReleaseView(
        current.exists ? current.data() as JsonRecord : undefined,
        responseBudget,
      ),
      jobs: jobViews,
      pendingManifestReview: pendingManifestReview
        ? pendingManifestReviewView(pendingManifestReview.id, pendingManifestReview.data() as JsonRecord)
        : null,
      runners: runners.docs.map((document) => runnerView(document.id, document.data() as JsonRecord)),
      serverTimeMs: Date.now(),
    };
  },
);

export const saveAssetReleaseDraft = onCall(
  {region: REGION},
  async (request) => {
    const identity = requireAdmin(request, true);
    const input = requireExactObject(
      request.data,
      "request",
      ["baseRevision", "catalog", "settings", "note"],
      ["baseRevision", "catalog", "settings"],
    );
    const baseRevision = requireString(input.baseRevision, "baseRevision", 128, /^[A-Za-z0-9._:-]+$/);
    const note = optionalString(input.note, "note", MAX_NOTE_LENGTH);
    const validated = validateDraftDocuments(input.settings, input.catalog);
    const draftRef = db().collection("assetReleaseState").doc("draft");
    const now = Timestamp.now();

    await db().runTransaction(async (transaction) => {
      const existing = await transaction.get(draftRef);
      let createdAt = now;
      let createdBy = identity.uid;
      if (existing.exists) {
        const existingData = existing.data() as JsonRecord;
        const existingStatus = typeof existingData.status === "string" ? existingData.status : "draft";
        if (existingStatus !== "draft" && existingStatus !== "validation_failed") {
          throw new HttpsError("failed-precondition", "대기 또는 실행 중인 draft는 수정할 수 없습니다.");
        }
        if (existingData.revision !== baseRevision) {
          throw new HttpsError("aborted", "다른 관리자가 draft를 변경했습니다. 최신 내용을 다시 불러오십시오.");
        }
        if (existingData.createdAt instanceof Timestamp) createdAt = existingData.createdAt;
        if (typeof existingData.createdBy === "string") createdBy = existingData.createdBy;
      } else if (baseRevision !== "initial") {
        const current = await transaction.get(db().collection("assetReleaseState").doc("current"));
        const currentRevision = current.exists && typeof (current.data() as JsonRecord).draftRevision === "string"
          ? String((current.data() as JsonRecord).draftRevision)
          : "initial";
        if (baseRevision !== currentRevision) {
          throw new HttpsError("aborted", "현재 릴리스 기준 revision과 일치하지 않습니다. 대시보드를 새로 고치십시오.");
        }
      }
      transaction.set(draftRef, {
        baseRevision: existing.exists ? (existing.data() as JsonRecord).baseRevision ?? baseRevision : baseRevision,
        revision: validated.revision,
        status: "draft",
        note,
        settings: validated.settings,
        catalog: validated.catalog,
        settingsSha256: validated.settingsSha256,
        catalogSha256: validated.catalogSha256,
        bundleCount: validated.bundleCount,
        requiredCount: validated.requiredCount,
        iapCount: validated.iapCount,
        createdAt,
        createdBy,
        updatedAt: now,
        updatedBy: identity.uid,
      });
      await writeAudit(transaction, existing.exists ? "draft.updated" : "draft.created", identity, {
        revision: validated.revision,
        settingsSha256: validated.settingsSha256,
        catalogSha256: validated.catalogSha256,
      }, now);
    });

    return {
      ok: true,
      revision: validated.revision,
      status: "draft",
      settingsSha256: validated.settingsSha256,
      catalogSha256: validated.catalogSha256,
      bundleCount: validated.bundleCount,
      requiredCount: validated.requiredCount,
      iapCount: validated.iapCount,
    };
  },
);

export const queueAssetReleaseJob = onCall(
  {region: REGION},
  async (request) => {
    const identity = requireAdmin(request, true);
    const input = requireExactObject(
      request.data,
      "request",
      ["action", "draftRevision", "generation", "pruneStaging", "sourceJobId", "metaVerificationConfirmed"],
      ["action"],
    );
    const action = requireString(input.action, "action", 32);
    if (!["refresh", "validate", "prepare", "resume_manifest", "retry_release"].includes(action)) {
      fail("지원하지 않는 작업 action입니다.");
    }
    const needsDraft = action === "validate" || action === "prepare";
    const needsSource = action === "resume_manifest" || action === "retry_release";
    const draftRevision = needsDraft
      ? requireString(input.draftRevision, "draftRevision", 64, HASH_PATTERN).toLowerCase()
      : "";
    const generation = action === "prepare"
      ? requireString(input.generation, "generation", 64, GENERATION_PATTERN)
      : "";
    const pruneStaging = input.pruneStaging === undefined ? false : requireBoolean(input.pruneStaging, "pruneStaging");
    const sourceJobId = needsSource
      ? requireString(input.sourceJobId, "sourceJobId", 36, UUID_PATTERN)
      : "";
    const metaVerificationConfirmed = input.metaVerificationConfirmed === undefined
      ? false
      : requireBoolean(input.metaVerificationConfirmed, "metaVerificationConfirmed");
    if (action !== "prepare" && (input.generation !== undefined || input.pruneStaging !== undefined)) {
      fail("generation과 pruneStaging은 prepare 작업에만 사용할 수 있습니다.");
    }
    if (!needsDraft && input.draftRevision !== undefined) {
      fail("draftRevision은 validate 또는 prepare 작업에만 사용할 수 있습니다.");
    }
    if (!needsSource && input.sourceJobId !== undefined) {
      fail("sourceJobId는 resume_manifest 또는 retry_release 작업에만 사용할 수 있습니다.");
    }
    if (action === "resume_manifest" && !metaVerificationConfirmed) {
      fail("Meta Dashboard의 처리/보안 검사/alpha Asset File 연결 확인이 필요합니다.");
    }
    if (action !== "resume_manifest" && input.metaVerificationConfirmed !== undefined) {
      fail("metaVerificationConfirmed는 resume_manifest 작업에만 사용할 수 있습니다.");
    }

    const database = db();
    const draftRef = database.collection("assetReleaseState").doc("draft");
    const jobId = randomUUID();
    const jobRef = database.collection("assetReleaseJobs").doc(jobId);
    const now = Timestamp.now();
    let responseStatus = "queued";
    let responseAction = action;
    let responseJobId: string = jobId;

    await database.runTransaction(async (transaction) => {
      if (needsDraft) {
        const generationRef = action === "prepare"
          ? database.collection("assetReleaseGenerations").doc(generation)
          : null;
        const pendingManifestReviewQuery = database.collection("assetReleaseJobs")
          .where("status", "==", "requires_review");
        const [draft, generationReservation, pendingManifestReviews] = await Promise.all([
          transaction.get(draftRef),
          generationRef ? transaction.get(generationRef) : Promise.resolve(null),
          transaction.get(pendingManifestReviewQuery),
        ]);
        if (!draft.exists) throw new HttpsError("not-found", "Asset release draft를 찾을 수 없습니다.");
        const unresolvedManifestReview = pendingManifestReviews.docs.find((document) =>
          isUnresolvedManifestReview(document.data() as JsonRecord),
        );
        if (unresolvedManifestReview) {
          const blockedData = unresolvedManifestReview.data() as JsonRecord;
          const blockedGeneration = safeStoredString(blockedData.generation, 64) || unresolvedManifestReview.id;
          throw new HttpsError(
            "failed-precondition",
            `Generation ${blockedGeneration}의 Meta 확인/manifest 게시 대기가 해결되기 전에는 ${action} 작업을 시작할 수 없습니다.`,
          );
        }
        const storedRevision = requireString((draft.data() as JsonRecord).revision, "stored draft revision", 64, HASH_PATTERN);
        if (storedRevision.toLowerCase() !== draftRevision) {
          throw new HttpsError("aborted", "draft revision이 변경되었습니다. 대시보드를 새로 고치십시오.");
        }
        if (generationReservation?.exists) {
          throw new HttpsError("already-exists", "이 generation은 이전 작업에서 이미 사용되었습니다. 새 generation을 입력하십시오.");
        }
        if (generationRef) {
          transaction.create(generationRef, {
            generation,
            prepareJobId: jobId,
            draftRevision,
            status: "queued",
            appId: RELEASE_APP_ID,
            channel: RELEASE_CHANNEL,
            createdAt: now,
            updatedAt: now,
          });
        }
      } else if (action === "resume_manifest") {
        const sourceJobRef = database.collection("assetReleaseJobs").doc(sourceJobId);
        const sourceJob = await transaction.get(sourceJobRef);
        if (!sourceJob.exists) throw new HttpsError("not-found", "복구할 release job을 찾을 수 없습니다.");
        const sourceData = sourceJob.data() as JsonRecord;
        if (sourceData.action !== "release" || sourceData.status !== "requires_review" ||
            sourceData.phase !== "awaiting_meta_verification") {
          throw new HttpsError(
            "failed-precondition",
            "수동 검토 상태이고 재개 영수증이 있는 release 작업만 manifest 게시를 재개할 수 있습니다.",
          );
        }
        requireReleaseTarget(sourceData, "source release");
        const preparedJobId = requireStoredId(sourceData.preparedJobId, "source preparedJobId", UUID_PATTERN, 36);
        const sourceGeneration = requireStoredId(sourceData.generation, "source generation", GENERATION_PATTERN, 64);
        const sourceDraftRevision = requireStoredId(sourceData.draftRevision, "source draftRevision", HASH_PATTERN, 64).toLowerCase();
        const generationRef = database.collection("assetReleaseGenerations").doc(sourceGeneration);
        const preparedJobRef = database.collection("assetReleaseJobs").doc(preparedJobId);
        const rawResumeId = sourceData.resumeJobId;
        if (rawResumeId !== undefined && rawResumeId !== null && rawResumeId !== "" &&
            (typeof rawResumeId !== "string" || !UUID_PATTERN.test(rawResumeId))) {
          storedContractFailure("source release의 resumeJobId가 올바르지 않습니다.");
        }
        const existingResumeId = typeof rawResumeId === "string" ? rawResumeId : "";
        const [preparedJob, generationReservation, existingResume] = await Promise.all([
          transaction.get(preparedJobRef),
          transaction.get(generationRef),
          existingResumeId
            ? transaction.get(database.collection("assetReleaseJobs").doc(existingResumeId))
            : Promise.resolve(null),
        ]);
        if (!preparedJob.exists) storedContractFailure("source release와 연결된 prepare 작업이 없습니다.");
        if (!generationReservation.exists) storedContractFailure("source release의 generation 예약이 없습니다.");
        const preparedData = preparedJob.data() as JsonRecord;
        const generationData = generationReservation.data() as JsonRecord;
        requireReleaseTarget(preparedData, "prepared job");
        if (preparedData.action !== "prepare" || !["upload_queued", "released"].includes(String(preparedData.status)) ||
            preparedData.generation !== sourceGeneration || preparedData.draftRevision !== sourceDraftRevision) {
          storedContractFailure("source release와 prepare 작업의 연결 정보가 일치하지 않습니다.");
        }
        if (generationData.prepareJobId !== preparedJobId || generationData.releaseJobId !== sourceJobId ||
            generationData.draftRevision !== sourceDraftRevision ||
            generationData.appId !== RELEASE_APP_ID || generationData.channel !== RELEASE_CHANNEL ||
            !["requires_review", "manifest_resume_queued", "manifest_resuming", "manifest_resume_failed",
              "manifest_resume_cancelled"].includes(String(generationData.status)) ||
            (generationData.sourceReleaseJobId !== undefined && generationData.sourceReleaseJobId !== sourceJobId)) {
          storedContractFailure("generation 예약이 source release/prepare 작업과 일치하지 않습니다.");
        }
        const resumeEvidence = validateResumeEvidence(sourceData, preparedData, sourceGeneration);
        if (existingResumeId && !existingResume?.exists) {
          storedContractFailure("source release가 가리키는 manifest 재개 attempt를 찾을 수 없습니다.");
        }
        if (existingResume?.exists) {
          const existingData = existingResume.data() as JsonRecord;
          if (existingData.action !== "resume_manifest" || existingData.sourceJobId !== sourceJobId ||
              existingData.preparedJobId !== preparedJobId || existingData.generation !== sourceGeneration ||
              existingData.draftRevision !== sourceDraftRevision || existingData.appId !== RELEASE_APP_ID ||
              existingData.channel !== RELEASE_CHANNEL || generationData.resumeJobId !== existingResumeId) {
            storedContractFailure("기존 manifest 재개 attempt의 연결 정보가 일치하지 않습니다.");
          }
          const existingStatus = typeof existingData.status === "string" ? existingData.status : "";
          const expectedGenerationStatus: Record<string, string> = {
            queued: "manifest_resume_queued",
            claimed: "manifest_resume_queued",
            running: "manifest_resuming",
            failed: "manifest_resume_failed",
            cancelled: "manifest_resume_cancelled",
            requires_review: "requires_review",
          };
          if (expectedGenerationStatus[existingStatus] &&
              generationData.status !== expectedGenerationStatus[existingStatus]) {
            storedContractFailure("manifest 재개 attempt와 generation 상태가 일치하지 않습니다.");
          }
          if (["queued", "claimed", "running", "completed"].includes(existingStatus)) {
            responseJobId = existingResumeId;
            responseStatus = existingStatus;
            return;
          }
          if (existingStatus === "requires_review") {
            throw new HttpsError("failed-precondition", "기존 manifest 재개 attempt도 수동 검토가 필요합니다. 자동 재시도할 수 없습니다.");
          }
          if (!["failed", "cancelled"].includes(existingStatus)) {
            storedContractFailure("기존 manifest 재개 attempt 상태를 안전하게 재시도할 수 없습니다.");
          }
        } else if (!["requires_review", "manifest_resume_failed", "manifest_resume_cancelled"]
          .includes(String(generationData.status))) {
          storedContractFailure("generation 상태가 새 manifest 재개 attempt를 만들 수 있는 상태가 아닙니다.");
        }
        transaction.update(sourceJobRef, {
          resumeJobId: jobId,
          resumeRequestedAt: now,
          resumeRequestedBy: identity.uid,
          updatedAt: now,
        });
        transaction.update(generationRef, {
          status: "manifest_resume_queued",
          resumeJobId: jobId,
          sourceReleaseJobId: sourceJobId,
          retryable: false,
          retrySafe: false,
          retryAction: null,
          failedJobId: null,
          errorCode: null,
          errorMessage: null,
          failureStage: null,
          externalSideEffectStarted: false,
          updatedAt: now,
        });
        transaction.create(jobRef, {
          jobId,
          draftRevision: sourceDraftRevision,
          generation: sourceGeneration,
          appId: RELEASE_APP_ID,
          channel: RELEASE_CHANNEL,
          action: "resume_manifest",
          sourceJobId,
          preparedJobId,
          status: "queued",
          phase: "queued",
          progressPercent: 0,
          pruneStaging: false,
          metaVerificationConfirmed: true,
          resumeEvidence,
          requestedBy: identity.uid,
          requestedByEmail: identity.email,
          artifacts: null,
          safeMessage: "Meta 확인 완료 - Firebase manifest 게시 대기 중",
          errorCode: "",
          createdAt: now,
          updatedAt: now,
        });
        await writeAudit(transaction, "manifest_resume.queued", identity, {
          jobId,
          sourceJobId,
          preparedJobId,
          draftRevision: sourceDraftRevision,
          generation: sourceGeneration,
          receiptManifestSha256: resumeEvidence.manifestSha256,
        }, now);
        return;
      } else if (action === "retry_release") {
        const sourceJobRef = database.collection("assetReleaseJobs").doc(sourceJobId);
        const sourceJob = await transaction.get(sourceJobRef);
        if (!sourceJob.exists) throw new HttpsError("not-found", "재시도할 release job을 찾을 수 없습니다.");
        const sourceData = sourceJob.data() as JsonRecord;
        if (sourceData.action !== "release" || sourceData.status !== "failed" ||
            !hasNoReviewReason(sourceData.reviewReason) ||
            sourceData.failureStage !== "preflight" || sourceData.externalSideEffectStarted !== false ||
            sourceData.retryable !== true || sourceData.retrySafe !== true || sourceData.retryAction !== "release") {
          throw new HttpsError(
            "failed-precondition",
            "외부 업로드가 시작되지 않았고 worker가 명시적으로 안전하다고 기록한 failed release만 재시도할 수 있습니다.",
          );
        }
        requireReleaseTarget(sourceData, "failed release");
        const preparedJobId = requireStoredId(sourceData.preparedJobId, "source preparedJobId", UUID_PATTERN, 36);
        const sourceGeneration = requireStoredId(sourceData.generation, "source generation", GENERATION_PATTERN, 64);
        const sourceDraftRevision = requireStoredId(sourceData.draftRevision, "source draftRevision", HASH_PATTERN, 64).toLowerCase();
        const preparedJobRef = database.collection("assetReleaseJobs").doc(preparedJobId);
        const generationRef = database.collection("assetReleaseGenerations").doc(sourceGeneration);
        const rawSupersedingId = sourceData.supersededByReleaseJobId;
        if (rawSupersedingId !== undefined && rawSupersedingId !== null && rawSupersedingId !== "" &&
            (typeof rawSupersedingId !== "string" || !UUID_PATTERN.test(rawSupersedingId))) {
          storedContractFailure("failed release의 supersededByReleaseJobId가 올바르지 않습니다.");
        }
        const supersedingId = typeof rawSupersedingId === "string" ? rawSupersedingId : "";
        const [preparedJob, generationReservation, supersedingJob] = await Promise.all([
          transaction.get(preparedJobRef),
          transaction.get(generationRef),
          supersedingId
            ? transaction.get(database.collection("assetReleaseJobs").doc(supersedingId))
            : Promise.resolve(null),
        ]);
        if (!preparedJob.exists || !generationReservation.exists) {
          storedContractFailure("failed release와 연결된 prepare/generation 문서가 없습니다.");
        }
        const preparedData = preparedJob.data() as JsonRecord;
        const generationData = generationReservation.data() as JsonRecord;
        requireReleaseTarget(preparedData, "prepared job");
        if (preparedData.action !== "prepare" || !["upload_queued", "released"].includes(String(preparedData.status)) ||
            preparedData.generation !== sourceGeneration ||
            preparedData.draftRevision !== sourceDraftRevision) {
          storedContractFailure("failed release와 prepare 작업의 연결 정보가 일치하지 않습니다.");
        }
        if (generationData.prepareJobId !== preparedJobId || generationData.draftRevision !== sourceDraftRevision ||
            generationData.appId !== RELEASE_APP_ID || generationData.channel !== RELEASE_CHANNEL ||
            preparedData.appId !== RELEASE_APP_ID || preparedData.channel !== RELEASE_CHANNEL) {
          storedContractFailure("generation 예약이 failed release/prepare 작업과 일치하지 않습니다.");
        }
        const approvedManifestSha256 = requireStoredHash(preparedData.approvedManifestSha256, "approved manifest");
        const approvedConfigSha256 = requireStoredHash(preparedData.approvedConfigSha256, "approved Meta config");
        const approvedFingerprintSha256 = requireStoredHash(
          preparedData.approvedFingerprintSha256,
          "approved fingerprint",
        );
        if (approvedFingerprintSha256 !== preparedFingerprintSha256(preparedData)) {
          storedContractFailure("prepare 작업의 승인 fingerprint가 현재 fingerprint와 다릅니다.");
        }
        if (requireStoredHash(sourceData.approvedManifestSha256, "source approved manifest") !== approvedManifestSha256 ||
            requireStoredHash(sourceData.approvedConfigSha256, "source approved Meta config") !== approvedConfigSha256 ||
            requireStoredHash(sourceData.approvedFingerprintSha256, "source approved fingerprint") !==
              approvedFingerprintSha256) {
          storedContractFailure("failed release와 prepare 작업의 승인 hash가 다릅니다.");
        }
        if (supersedingId && !supersedingJob?.exists) {
          storedContractFailure("failed release가 가리키는 후속 release attempt를 찾을 수 없습니다.");
        }
        if (supersedingJob?.exists) {
          const existingData = supersedingJob.data() as JsonRecord;
          if (existingData.action !== "release" || existingData.preparedJobId !== preparedJobId ||
              existingData.generation !== sourceGeneration || existingData.draftRevision !== sourceDraftRevision ||
              existingData.appId !== RELEASE_APP_ID || existingData.channel !== RELEASE_CHANNEL ||
              safeHash(existingData.approvedManifestSha256) !== approvedManifestSha256 ||
              safeHash(existingData.approvedConfigSha256) !== approvedConfigSha256 ||
              safeHash(existingData.approvedFingerprintSha256) !== approvedFingerprintSha256 ||
              preparedData.releaseJobId !== supersedingId || generationData.releaseJobId !== supersedingId) {
            storedContractFailure("기존 release 재시도 attempt의 연결 정보가 일치하지 않습니다.");
          }
          const existingStatus = typeof existingData.status === "string" ? existingData.status : "";
          const expectedGenerationStatus: Record<string, string> = {
            upload_queued: "upload_queued",
            claimed: "upload_queued",
            running: "releasing",
            completed: "published",
            failed: "release_preflight_failed",
            requires_review: "requires_review",
            cancelled: "cancelled",
          };
          if (expectedGenerationStatus[existingStatus] &&
              generationData.status !== expectedGenerationStatus[existingStatus]) {
            storedContractFailure("후속 release attempt와 generation 상태가 일치하지 않습니다.");
          }
          const expectedPreparedStatus = existingStatus === "completed" ? "released" : "upload_queued";
          if (preparedData.status !== expectedPreparedStatus) {
            storedContractFailure("후속 release attempt와 prepare 상태가 일치하지 않습니다.");
          }
          if (["upload_queued", "claimed", "running", "completed"].includes(existingStatus)) {
            responseJobId = supersedingId;
            responseStatus = existingStatus;
            responseAction = "release";
            return;
          }
          if (existingStatus === "requires_review") {
            throw new HttpsError("failed-precondition", "후속 release attempt는 수동 검토가 필요하여 자동 재시도할 수 없습니다.");
          }
          throw new HttpsError("failed-precondition", "최신 failed release attempt를 sourceJobId로 선택해 다시 요청하십시오.");
        }
        if (preparedData.status !== "upload_queued" || preparedData.releaseJobId !== sourceJobId ||
            generationData.releaseJobId !== sourceJobId || generationData.failedJobId !== sourceJobId ||
            generationData.status !== "release_preflight_failed" || generationData.failureStage !== "preflight" ||
            generationData.externalSideEffectStarted !== false || generationData.retryable !== true ||
            generationData.retrySafe !== true || generationData.retryAction !== "release") {
          storedContractFailure("generation 예약에 안전한 최신 preflight 실패 상태가 기록되어 있지 않습니다.");
        }
        const artifacts = safeArtifacts(preparedData.artifacts);
        if (!artifacts) storedContractFailure("prepare 작업의 검증 artifact가 없습니다.");
        responseAction = "release";
        responseStatus = "upload_queued";
        transaction.update(sourceJobRef, {
          supersededByReleaseJobId: jobId,
          retriedAt: now,
          retriedBy: identity.uid,
          updatedAt: now,
        });
        transaction.update(preparedJobRef, {releaseJobId: jobId, updatedAt: now});
        transaction.update(generationRef, {
          status: "upload_queued",
          releaseJobId: jobId,
          retryable: false,
          retrySafe: false,
          retryAction: null,
          failedJobId: null,
          errorCode: null,
          errorMessage: null,
          failureStage: null,
          externalSideEffectStarted: false,
          releaseAttempt: (safeInteger(generationData.releaseAttempt) ?? 1) + 1,
          updatedAt: now,
        });
        transaction.create(jobRef, {
          jobId,
          action: "release",
          status: "upload_queued",
          phase: "upload_queued",
          progressPercent: 0,
          preparedJobId,
          retriedFromJobId: sourceJobId,
          draftRevision: sourceDraftRevision,
          generation: sourceGeneration,
          appId: RELEASE_APP_ID,
          channel: RELEASE_CHANNEL,
          pruneStaging: false,
          approvedManifestSha256,
          approvedConfigSha256,
          approvedFingerprintSha256,
          retryable: false,
          retrySafe: false,
          retryAction: null,
          failureStage: null,
          externalSideEffectStarted: false,
          artifacts,
          requestedBy: identity.uid,
          requestedByEmail: identity.email,
          approvedBy: identity.uid,
          approvedByEmail: identity.email,
          approvedAt: now,
          safeMessage: "Meta 업로드 재시도 대기 중",
          errorCode: "",
          createdAt: now,
          updatedAt: now,
        });
        await writeAudit(transaction, "release.retried", identity, {
          sourceJobId,
          releaseJobId: jobId,
          preparedJobId,
          generation: sourceGeneration,
        }, now);
        return;
      }

      transaction.create(jobRef, {
        jobId,
        draftRevision,
        generation,
        appId: RELEASE_APP_ID,
        channel: RELEASE_CHANNEL,
        action,
        sourceJobId: "",
        status: "queued",
        phase: "queued",
        progressPercent: 0,
        pruneStaging,
        requestedBy: identity.uid,
        requestedByEmail: identity.email,
        artifacts: null,
        safeMessage: `${action} 작업 대기 중`,
        errorCode: "",
        createdAt: now,
        updatedAt: now,
      });
      await writeAudit(transaction, "job.queued", identity, {
        jobId,
        action,
        draftRevision,
        generation,
        pruneStaging,
      }, now);
    });

    return {
      ok: true,
      jobId: responseJobId,
      action: responseAction,
      status: responseStatus,
      ...(action === "retry_release" ? {retriedFromJobId: sourceJobId} : {}),
    };
  },
);

export const approveAssetRelease = onCall(
  {region: REGION},
  async (request) => {
    const identity = requireAdmin(request, true);
    const input = requireExactObject(
      request.data,
      "request",
      ["preparedJobId", "expectedManifestSha256", "expectedConfigSha256"],
      ["preparedJobId", "expectedManifestSha256", "expectedConfigSha256"],
    );
    const preparedJobId = requireString(input.preparedJobId, "preparedJobId", 36, UUID_PATTERN);
    const expectedManifestSha256 = requireString(input.expectedManifestSha256, "expectedManifestSha256", 64, HASH_PATTERN).toLowerCase();
    const expectedConfigSha256 = requireString(input.expectedConfigSha256, "expectedConfigSha256", 64, HASH_PATTERN).toLowerCase();
    const database = db();
    const preparedJobRef = database.collection("assetReleaseJobs").doc(preparedJobId);
    const releaseJobId = randomUUID();
    const releaseJobRef = database.collection("assetReleaseJobs").doc(releaseJobId);
    const draftRef = database.collection("assetReleaseState").doc("draft");
    const now = Timestamp.now();
    let responseJobId: string = releaseJobId;
    let responseStatus = "upload_queued";

    await database.runTransaction(async (transaction) => {
      const preparedJob = await transaction.get(preparedJobRef);
      if (!preparedJob.exists) throw new HttpsError("not-found", "준비된 Asset release job을 찾을 수 없습니다.");
      const data = preparedJob.data() as JsonRecord;
      if (data.action !== "prepare") {
        throw new HttpsError("failed-precondition", "prepare 작업만 Meta 업로드 승인할 수 있습니다.");
      }
      requireReleaseTarget(data, "prepared job");
      if (["upload_queued", "released"].includes(String(data.status)) && typeof data.releaseJobId === "string") {
        const approvedFingerprintHash = preparedFingerprintSha256(data);
        if (safeHash(data.approvedManifestSha256) !== expectedManifestSha256 ||
            safeHash(data.approvedConfigSha256) !== expectedConfigSha256 ||
            safeHash(data.approvedFingerprintSha256) !== approvedFingerprintHash) {
          throw new HttpsError("aborted", "이 prepare 작업은 다른 artifact hash로 이미 승인되었습니다.");
        }
        responseJobId = requireString(data.releaseJobId, "stored releaseJobId", 36, UUID_PATTERN);
        const storedGeneration = requireStoredId(data.generation, "stored generation", GENERATION_PATTERN, 64);
        const storedDraftRevision = requireStoredId(data.draftRevision, "stored draftRevision", HASH_PATTERN, 64)
          .toLowerCase();
        const [existingRelease, generationReservation] = await Promise.all([
          transaction.get(database.collection("assetReleaseJobs").doc(responseJobId)),
          transaction.get(database.collection("assetReleaseGenerations").doc(storedGeneration)),
        ]);
        if (!existingRelease.exists) storedContractFailure("승인된 release 작업 문서가 없습니다.");
        if (!generationReservation.exists) storedContractFailure("승인된 generation 예약 문서가 없습니다.");
        const existingData = existingRelease.data() as JsonRecord;
        const reservationData = generationReservation.data() as JsonRecord;
        requireReleaseTarget(existingData, "release job");
        if (existingData.action !== "release" || existingData.preparedJobId !== preparedJobId ||
            existingData.generation !== storedGeneration || existingData.draftRevision !== storedDraftRevision ||
            safeHash(existingData.approvedManifestSha256) !== expectedManifestSha256 ||
            safeHash(existingData.approvedConfigSha256) !== expectedConfigSha256 ||
            safeHash(existingData.approvedFingerprintSha256) !== approvedFingerprintHash ||
            reservationData.prepareJobId !== preparedJobId || reservationData.releaseJobId !== responseJobId ||
            reservationData.appId !== RELEASE_APP_ID || reservationData.channel !== RELEASE_CHANNEL) {
          storedContractFailure("기존 release 작업의 승인 계약이 prepare 작업과 다릅니다.");
        }
        responseStatus = typeof existingData.status === "string" ? existingData.status : "upload_queued";
        return;
      }
      if (data.status !== "awaiting_approval") {
        throw new HttpsError("failed-precondition", "검증이 끝나 승인 대기 중인 작업만 업로드 승인할 수 있습니다.");
      }
      const artifacts = safeArtifacts(data.artifacts);
      if (!artifacts || artifacts.manifestSha256 !== expectedManifestSha256 || artifacts.configSha256 !== expectedConfigSha256) {
        throw new HttpsError("aborted", "검증 결과 hash가 변경되었습니다. 대시보드를 새로 고친 뒤 다시 확인하십시오.");
      }
      const draftRevision = requireString(data.draftRevision, "stored draftRevision", 64, HASH_PATTERN).toLowerCase();
      const generation = requireString(data.generation, "stored generation", 64, GENERATION_PATTERN);
      const preparedFingerprintHash = preparedFingerprintSha256(data);

      const generationRef = database.collection("assetReleaseGenerations").doc(generation);
      const [draft, generationReservation] = await Promise.all([
        transaction.get(draftRef),
        transaction.get(generationRef),
      ]);
      if (!draft.exists || (draft.data() as JsonRecord).revision !== draftRevision) {
        throw new HttpsError("aborted", "승인 전 draft가 변경되었거나 삭제되었습니다. 다시 prepare 하십시오.");
      }
      if (!generationReservation.exists) {
        throw new HttpsError("failed-precondition", "generation 예약이 없습니다. 새 generation으로 다시 prepare 하십시오.");
      }
      const reservationData = generationReservation.data() as JsonRecord;
      if (reservationData.prepareJobId !== preparedJobId || reservationData.draftRevision !== draftRevision ||
          reservationData.status !== "awaiting_approval" || reservationData.appId !== RELEASE_APP_ID ||
          reservationData.channel !== RELEASE_CHANNEL) {
        throw new HttpsError("aborted", "generation 예약이 다른 prepare 작업과 연결되어 있습니다.");
      }

      transaction.update(preparedJobRef, {
        status: "upload_queued",
        phase: "upload_queued",
        progressPercent: 0,
        releaseJobId,
        approvedBy: identity.uid,
        approvedByEmail: identity.email,
        approvedAt: now,
        approvedManifestSha256: expectedManifestSha256,
        approvedConfigSha256: expectedConfigSha256,
        approvedFingerprintSha256: preparedFingerprintHash,
        safeMessage: "Meta 업로드 작업 생성됨",
        updatedAt: now,
      });
      transaction.update(generationRef, {
        status: "upload_queued",
        releaseJobId,
        appId: RELEASE_APP_ID,
        channel: RELEASE_CHANNEL,
        approvedManifestSha256: expectedManifestSha256,
        approvedConfigSha256: expectedConfigSha256,
        approvedFingerprintSha256: preparedFingerprintHash,
        releaseAttempt: 1,
        retryable: false,
        retrySafe: false,
        retryAction: null,
        failureStage: null,
        externalSideEffectStarted: false,
        approvedBy: identity.uid,
        approvedAt: now,
        updatedAt: now,
      });
      transaction.create(releaseJobRef, {
        jobId: releaseJobId,
        action: "release",
        status: "upload_queued",
        phase: "upload_queued",
        progressPercent: 0,
        preparedJobId,
        draftRevision,
        generation,
        appId: RELEASE_APP_ID,
        channel: RELEASE_CHANNEL,
        pruneStaging: false,
        approvedManifestSha256: expectedManifestSha256,
        approvedConfigSha256: expectedConfigSha256,
        approvedFingerprintSha256: preparedFingerprintHash,
        retryable: false,
        retrySafe: false,
        retryAction: null,
        failureStage: null,
        externalSideEffectStarted: false,
        artifacts,
        requestedBy: identity.uid,
        requestedByEmail: identity.email,
        approvedBy: identity.uid,
        approvedByEmail: identity.email,
        approvedAt: now,
        safeMessage: "Meta 업로드 대기 중",
        errorCode: "",
        createdAt: now,
        updatedAt: now,
      });
      await writeAudit(transaction, "job.approved", identity, {
        preparedJobId,
        releaseJobId,
        manifestSha256: expectedManifestSha256,
        configSha256: expectedConfigSha256,
      }, now);
    });
    return {ok: true, preparedJobId, jobId: responseJobId, status: responseStatus};
  },
);

export const cancelAssetReleaseJob = onCall(
  {region: REGION},
  async (request) => {
    const identity = requireAdmin(request, true);
    const input = requireExactObject(
      request.data,
      "request",
      ["jobId", "reason"],
      ["jobId"],
    );
    const jobId = requireString(input.jobId, "jobId", 36, UUID_PATTERN);
    const reason = optionalString(input.reason, "reason", MAX_NOTE_LENGTH);
    const database = db();
    const jobRef = database.collection("assetReleaseJobs").doc(jobId);
    const now = Timestamp.now();

    await database.runTransaction(async (transaction) => {
      const job = await transaction.get(jobRef);
      if (!job.exists) throw new HttpsError("not-found", "Asset release job을 찾을 수 없습니다.");
      const data = job.data() as JsonRecord;
      if (data.status === "cancelled") return;
      if (data.status !== "queued" && data.status !== "awaiting_approval" && data.status !== "upload_queued") {
        throw new HttpsError("failed-precondition", "실행 중이거나 완료된 작업은 관리자 페이지에서 취소할 수 없습니다.");
      }

      let linkedJobRef: DocumentReference | null = null;
      let linkedJob: DocumentSnapshot | null = null;
      if (data.action === "release" && typeof data.preparedJobId === "string") {
        const preparedJobId = requireString(data.preparedJobId, "stored preparedJobId", 36, UUID_PATTERN);
        linkedJobRef = database.collection("assetReleaseJobs").doc(preparedJobId);
      } else if (data.action === "prepare" && data.status === "upload_queued" && typeof data.releaseJobId === "string") {
        const releaseJobId = requireString(data.releaseJobId, "stored releaseJobId", 36, UUID_PATTERN);
        linkedJobRef = database.collection("assetReleaseJobs").doc(releaseJobId);
      }
      if (linkedJobRef) linkedJob = await transaction.get(linkedJobRef);

      let generationRef: DocumentReference | null = null;
      let generationReservation: DocumentSnapshot | null = null;
      let generationPrepareJobId = "";
      if (["prepare", "release", "resume_manifest"].includes(String(data.action)) && typeof data.generation === "string") {
        const generation = requireString(data.generation, "stored generation", 64, GENERATION_PATTERN);
        generationPrepareJobId = data.action === "prepare"
          ? jobId
          : requireString(data.preparedJobId, "stored preparedJobId", 36, UUID_PATTERN);
        generationRef = database.collection("assetReleaseGenerations").doc(generation);
        generationReservation = await transaction.get(generationRef);
      }

      if (linkedJob?.exists) {
        const linkedData = linkedJob.data() as JsonRecord;
        if (linkedData.status !== "cancelled" && linkedData.status !== "upload_queued") {
          throw new HttpsError("failed-precondition", "연결된 작업이 이미 실행 중이어서 취소할 수 없습니다.");
        }
      }
      if (generationRef && !generationReservation?.exists) {
        throw new HttpsError("failed-precondition", "generation 예약이 없어 작업을 안전하게 취소할 수 없습니다.");
      }
      if (generationReservation?.exists &&
          ((generationReservation.data() as JsonRecord).prepareJobId !== generationPrepareJobId ||
           (generationReservation.data() as JsonRecord).appId !== RELEASE_APP_ID ||
           (generationReservation.data() as JsonRecord).channel !== RELEASE_CHANNEL)) {
        throw new HttpsError("aborted", "generation 예약이 다른 prepare 작업과 연결되어 있습니다.");
      }
      if (data.action === "resume_manifest" && generationReservation?.exists) {
        const generationData = generationReservation.data() as JsonRecord;
        if (generationData.resumeJobId !== jobId || generationData.sourceReleaseJobId !== data.sourceJobId) {
          throw new HttpsError("aborted", "generation 예약이 다른 manifest 재개 작업과 연결되어 있습니다.");
        }
      }

      const cancellation = {
        status: "cancelled",
        phase: "cancelled",
        progressPercent: 0,
        cancelledBy: identity.uid,
        cancelledByEmail: identity.email,
        cancelledAt: now,
        completedAt: now,
        safeMessage: reason || "관리자가 작업을 취소했습니다.",
        updatedAt: now,
      };
      transaction.update(jobRef, {
        ...cancellation,
      });
      if (linkedJobRef && linkedJob?.exists) {
        const linkedData = linkedJob.data() as JsonRecord;
        if (linkedData.status === "upload_queued") transaction.update(linkedJobRef, cancellation);
      }
      if (generationRef) {
        const generationCancellation = {
          prepareJobId: generationPrepareJobId,
          releaseJobId: data.action === "release" ? jobId : data.action === "resume_manifest"
            ? (typeof data.sourceJobId === "string" ? data.sourceJobId : "")
            : typeof data.releaseJobId === "string" ? data.releaseJobId : "",
          ...(data.action === "resume_manifest" ? {
            resumeJobId: jobId,
            sourceReleaseJobId: typeof data.sourceJobId === "string" ? data.sourceJobId : "",
          } : {}),
          draftRevision: typeof data.draftRevision === "string" ? data.draftRevision : "",
          status: data.action === "resume_manifest" ? "manifest_resume_cancelled" : "cancelled",
          cancelledBy: identity.uid,
          cancelledAt: now,
          updatedAt: now,
        };
        transaction.update(generationRef, generationCancellation);
      }
      await writeAudit(transaction, "job.cancelled", identity, {jobId, reason}, now);
    });
    return {ok: true, jobId, status: "cancelled"};
  },
);

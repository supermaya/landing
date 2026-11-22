import { getApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-functions.js';

const ADMIN_EMAIL = 'admin@metamotion.io';
const META_APP_ID = '7047676595341307';
const RELEASE_CHANNEL = 'alpha';
const POLL_INTERVAL_MS = 8000;
const TERMINAL_JOB_STATUSES = new Set(['completed', 'succeeded', 'failed', 'cancelled', 'canceled', 'requires_review', 'released']);
const APPROVAL_JOB_STATUSES = new Set(['awaiting_approval']);
const CANCELLABLE_JOB_STATUSES = new Set(['queued', 'awaiting_approval', 'upload_queued']);
const STATUS_LABELS = Object.freeze({
  queued: '대기', claimed: 'Runner 할당', validating: '검증', preparing: '준비',
  building: '빌드', building_bundles: '번들 빌드', building_apk: 'APK 빌드',
  staging: '스테이징', awaiting_approval: '승인 대기', approval_pending: '승인 대기',
  prepared: '준비 완료', ready_for_approval: '승인 대기', approved: '승인 완료',
  upload_queued: '업로드 대기', released: '릴리스 작업 생성',
  uploading_meta: 'Meta 업로드', publishing_manifest: 'Manifest 게시',
  completed: '완료', succeeded: '완료', failed: '실패', requires_review: '검토 필요',
  cancelled: '취소', canceled: '취소',
});

const state = {
  functions: null,
  dashboard: null,
  draft: null,
  jobs: [],
  runners: [],
  selectedJobId: '',
  baseRevision: '',
  dirty: false,
  remoteRevisionChanged: false,
  initializedEditors: false,
  loading: false,
  writing: false,
  authorized: false,
  sourceAvailable: false,
  pendingManifestReview: null,
  pollTimer: null,
};

const elements = {};
const elementIds = [
  'asset-releases-section', 'asset-refresh-btn', 'asset-release-message',
  'asset-release-nav-item',
  'asset-runner-status', 'asset-runner-detail', 'asset-draft-status', 'asset-draft-detail',
  'asset-job-status', 'asset-job-detail', 'asset-release-generation', 'asset-release-detail',
  'asset-generation-input', 'asset-channel-select', 'asset-sync-source-btn', 'asset-reload-draft-btn',
  'asset-save-draft-btn', 'asset-queue-btn', 'asset-prepare-guidance',
  'asset-draft-note', 'asset-prune-staging-check', 'asset-prune-confirmation-panel',
  'asset-prune-confirmation', 'asset-settings-editor', 'asset-catalog-editor',
  'asset-format-settings-btn', 'asset-format-catalog-btn', 'asset-settings-validation',
  'asset-catalog-validation', 'asset-config-hash', 'asset-manifest-hash',
  'asset-config-preview', 'asset-manifest-preview', 'asset-copy-config-btn',
  'asset-copy-manifest-btn', 'asset-job-count', 'asset-job-list', 'asset-approval-summary',
  'asset-staging-unexpected',
  'asset-approval-check', 'asset-approval-generation', 'asset-approve-btn',
  'asset-cancel-btn', 'asset-retry-release-btn', 'asset-retry-guidance',
  'asset-resume-manifest-btn', 'asset-resume-guidance',
  'asset-log-caption', 'asset-job-log',
];

function cacheElements() {
  for (const id of elementIds) elements[id] = document.getElementById(id);
  return Boolean(elements['asset-releases-section']);
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function text(value, fallback = '') {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return fallback;
  return String(value);
}

function first(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '');
}

function idOf(value, ...keys) {
  const item = record(value);
  return text(first(...keys.map((key) => item[key])), '');
}

function normalizeStatus(value) {
  return text(value, 'unknown').trim().toLowerCase().replaceAll('-', '_').replaceAll(' ', '_');
}

function statusLabel(value) {
  const normalized = normalizeStatus(value);
  return STATUS_LABELS[normalized] || text(value, '알 수 없음');
}

function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number') {
    const millis = value < 100000000000 ? value * 1000 : value;
    const result = new Date(millis);
    return Number.isNaN(result.getTime()) ? null : result;
  }
  if (typeof value === 'string') {
    const result = new Date(value);
    return Number.isNaN(result.getTime()) ? null : result;
  }
  const item = record(value);
  const seconds = first(item.seconds, item._seconds);
  if (Number.isFinite(Number(seconds))) return new Date(Number(seconds) * 1000);
  if (typeof item.toDate === 'function') return item.toDate();
  return null;
}

function formatDate(value) {
  const date = toDate(value);
  return date ? date.toLocaleString('ko-KR') : '-';
}

function formatHash(value) {
  const hash = text(value, '').trim().toLowerCase();
  return /^[a-f0-9]{64}$/.test(hash) ? hash : '';
}

function jsonText(value, fallback = '') {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    try { return JSON.stringify(JSON.parse(trimmed), null, 2); }
    catch { return value; }
  }
  if (value && typeof value === 'object') {
    try { return JSON.stringify(value, null, 2); }
    catch { return fallback; }
  }
  return fallback;
}

function setMessage(message, kind = 'info') {
  const box = elements['asset-release-message'];
  if (!box) return;
  if (!message) {
    box.textContent = '';
    box.className = 'hidden mb-5 rounded-md border px-4 py-3 text-sm';
    return;
  }
  const styles = {
    info: 'border-blue-200 bg-blue-50 text-blue-800',
    success: 'border-green-200 bg-green-50 text-green-800',
    error: 'border-red-200 bg-red-50 text-red-800',
    warning: 'border-amber-200 bg-amber-50 text-amber-800',
  };
  box.textContent = message;
  box.className = `mb-5 rounded-md border px-4 py-3 text-sm ${styles[kind] || styles.info}`;
}

function errorMessage(error) {
  const code = text(error?.code, '').replace(/^functions\//, '');
  const message = text(error?.message, '알 수 없는 오류').replace(/^Firebase:\s*/i, '');
  if (code === 'unauthenticated') return '로그인이 만료되었습니다. 다시 로그인해 주세요.';
  if (code === 'permission-denied') return '에셋 배포 관리자 권한이 없습니다.';
  if (code === 'failed-precondition') return `요청 조건을 확인해 주세요. ${message}`;
  if (code === 'aborted') return '다른 관리자가 먼저 변경했습니다. 상태를 새로고침한 후 다시 시도하세요.';
  if (code === 'already-exists') return '동일한 요청이 이미 처리되었습니다.';
  if (code === 'resource-exhausted') return '현재 처리 중인 작업이 있습니다. 완료 후 다시 시도하세요.';
  return message;
}

function setWriting(writing) {
  state.writing = writing;
  updateActionAvailability();
}

function currentUser() {
  return window.firebaseAuth?.currentUser || null;
}

async function verifyAdminUiAccess(forceRefresh = false) {
  const user = currentUser();
  if (!user) return false;
  try {
    const token = await user.getIdTokenResult(forceRefresh);
    const tokenEmail = text(token.claims?.email, '').toLowerCase();
    return token.claims?.assetReleaseAdmin === true || (
      tokenEmail === ADMIN_EMAIL && token.claims?.email_verified === true
    );
  } catch (error) {
    console.error('[Asset Release Admin] token 확인 실패', error);
    return false;
  }
}

function setAssetTabVisible(visible) {
  elements['asset-release-nav-item']?.classList.toggle('hidden', !visible);
  if (!visible && elements['asset-releases-section']?.classList.contains('active')) {
    elements['asset-releases-section'].classList.remove('active');
    const fallback = document.getElementById('email-section');
    fallback?.classList.add('active');
    document.querySelector('[data-page="asset-releases-section"]')?.classList.remove('active');
    document.querySelector('[data-page="email-section"]')?.classList.add('active');
  }
}

async function callFunction(name, payload = {}) {
  if (!state.functions) throw new Error('Firebase Functions가 초기화되지 않았습니다.');
  if (!currentUser()) throw Object.assign(new Error('로그인이 필요합니다.'), { code: 'functions/unauthenticated' });
  const result = await httpsCallable(state.functions, name)(payload);
  return record(result?.data);
}

function parseEditor(element, label) {
  const raw = element?.value ?? '';
  if (!raw.trim()) throw new Error(`${label}이 비어 있습니다.`);
  let value;
  try { value = JSON.parse(raw); }
  catch (error) { throw new Error(`${label} JSON 오류: ${error.message}`); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`${label} 최상위 값은 객체여야 합니다.`);
  return value;
}

function exactTrimmedString(value, label, allowEmpty = false, maxLength = 16384) {
  if (typeof value !== 'string') throw new Error(`${label}는 문자열이어야 합니다.`);
  if (value !== value.trim()) throw new Error(`${label}에 앞뒤 공백을 사용할 수 없습니다.`);
  if (!allowEmpty && !value) throw new Error(`${label}이 비어 있습니다.`);
  if (value.length > maxLength) throw new Error(`${label} 길이가 ${maxLength}자를 초과했습니다.`);
  return value;
}

function validateStringArray(value, label, allowEmpty = true, maxItems = 250, maxItemLength = 128) {
  if (!Array.isArray(value) || value.length > maxItems || (!allowEmpty && !value.length)) throw new Error(`${label}는 ${allowEmpty ? '' : '비어 있지 않은 '}${maxItems}개 이하 배열이어야 합니다.`);
  const seen = new Set();
  return value.map((entry, index) => {
    const normalized = exactTrimmedString(entry, `${label}[${index}]`, false, maxItemLength);
    const key = normalized.toLowerCase();
    if (seen.has(key)) throw new Error(`${label}에 중복 값이 있습니다: ${normalized}`);
    seen.add(key);
    return normalized;
  });
}

function validateFlatSku(value, label) {
  const sku = exactTrimmedString(value, label, false, 128);
  if (!/^[A-Za-z0-9._-]+$/.test(sku)) throw new Error(`${label} 형식이 잘못되었습니다.`);
  if (sku === '.' || sku === '..' || sku.toLowerCase() === 'settings.json' || sku.toLowerCase().endsWith('.manifest')) {
    throw new Error(`${label}가 예약 이름과 충돌합니다: ${sku}`);
  }
  if (/[. ]$/.test(sku)) throw new Error(`${label}가 Windows에서 안전한 파일명이 아닙니다: ${sku}`);
  if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(sku)) {
    throw new Error(`${label}가 Windows 예약 이름과 충돌합니다: ${sku}`);
  }
  return sku;
}

function validateCatalog(catalog) {
  if (catalog.schemaVersion !== 1) throw new Error('catalog schemaVersion은 숫자 1이어야 합니다.');
  const bundles = array(catalog.bundles);
  if (!bundles.length || bundles.length > 250) throw new Error('catalog bundles는 1~250개여야 합니다.');
  const skus = new Set();
  const skuKeys = new Set();
  const sourcePaths = new Set();
  let required = 0;
  let iap = 0;

  for (const [index, rawBundle] of bundles.entries()) {
    const bundle = record(rawBundle);
    const sku = validateFlatSku(bundle.sku, `catalog bundles[${index}] SKU`);
    const sourcePath = exactTrimmedString(bundle.sourcePath, `catalog ${sku} sourcePath`, false, 512);
    const access = exactTrimmedString(bundle.access, `catalog ${sku} access`, false, 16);
    const iapSku = exactTrimmedString(bundle.iapSku, `catalog ${sku} iapSku`, true, 128);
    const skuKey = sku.toLowerCase();
    if (skuKeys.has(skuKey)) throw new Error(`catalog SKU가 중복됩니다: ${sku}`);
    skuKeys.add(skuKey);
    skus.add(sku);
    if (!sourcePath.startsWith('Assets/') || sourcePath.includes('\\') || /[\u0000\r\n:*?"<>|]/.test(sourcePath) || sourcePath.split('/').some((part) => !part || part === '.' || part === '..')) {
      throw new Error(`catalog ${sku} sourcePath는 Assets/ 아래의 안전한 Unity 상대 경로여야 합니다.`);
    }
    const sourceKey = sourcePath.toLowerCase();
    if (sourcePaths.has(sourceKey)) throw new Error(`catalog sourcePath가 중복됩니다: ${sourcePath}`);
    sourcePaths.add(sourceKey);
    if (access === 'required') {
      required += 1;
      if (iapSku) throw new Error(`required 번들에는 iapSku를 지정할 수 없습니다: ${sku}`);
    } else if (access === 'iap') {
      iap += 1;
      if (!/^[A-Za-z0-9._-]+$/.test(iapSku)) throw new Error(`catalog ${sku} iapSku가 잘못되었습니다.`);
      if (iapSku !== sku) throw new Error(`현재 파이프라인은 bundle SKU와 같은 iapSku를 요구합니다: ${sku}`);
    } else {
      throw new Error(`catalog ${sku} access는 required 또는 iap이어야 합니다.`);
    }
  }
  return { bundles, skus, required, iap };
}

function validateSettings(settings, catalogResult) {
  const bundles = array(settings.bundles);
  if (!bundles.length || bundles.length > 250) throw new Error('settings bundles는 1~250개여야 합니다.');
  const skus = new Set();
  const skuKeys = new Set();
  for (const [index, rawBundle] of bundles.entries()) {
    const bundle = record(rawBundle);
    const sku = validateFlatSku(bundle.sku, `settings bundles[${index}] SKU`);
    const key = sku.toLowerCase();
    if (skuKeys.has(key)) throw new Error(`settings SKU가 중복됩니다: ${sku}`);
    skuKeys.add(key);
    skus.add(sku);
    if (typeof bundle.available !== 'boolean') throw new Error(`settings ${sku} available은 필수 boolean이어야 합니다.`);
    const fileNames = bundle.fileNames;
    if (!Array.isArray(fileNames) || !fileNames.length || fileNames.length > 1000) throw new Error(`settings ${sku} fileNames는 1~1000개 배열이어야 합니다.`);
    const seenFileNames = new Set();
    for (const [fileIndex, fileNameValue] of fileNames.entries()) {
      const fileName = exactTrimmedString(fileNameValue, `settings ${sku} fileNames[${fileIndex}]`, false, 256);
      const normalizedFileName = fileName.toLowerCase();
      if (fileName === '.' || fileName === '..' || normalizedFileName === 'settings.json' || normalizedFileName.endsWith('.manifest')) {
        throw new Error(`settings ${sku} fileName이 예약 이름과 충돌합니다: ${fileName}`);
      }
      if (/[\\/\r\n\u0000:*?"<>|]/.test(fileName) || /[. ]$/.test(fileName)) throw new Error(`settings ${sku} fileName은 안전한 평면 파일명이어야 합니다: ${fileName}`);
      if (/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(fileName)) throw new Error(`settings ${sku} fileName이 Windows 예약 이름과 충돌합니다: ${fileName}`);
      const fileNameKey = fileName.toLowerCase();
      if (seenFileNames.has(fileNameKey)) throw new Error(`settings ${sku} fileName이 중복됩니다: ${fileName}`);
      seenFileNames.add(fileNameKey);
    }
  }
  const missingCatalog = [...skus].filter((sku) => !catalogResult.skus.has(sku));
  const missingSettings = [...catalogResult.skus].filter((sku) => !skus.has(sku));
  if (missingCatalog.length) throw new Error(`settings에만 있는 bundle: ${missingCatalog.join(', ')}`);
  if (missingSettings.length) throw new Error(`catalog에만 있는 bundle: ${missingSettings.join(', ')}`);

  const packages = array(settings.packages);
  if (!Array.isArray(settings.packages) || packages.length > 250) throw new Error('settings packages는 250개 이하 배열이어야 합니다.');
  const packageTags = new Set();
  const packageSkus = new Set();
  for (const [index, rawPackage] of packages.entries()) {
    const item = record(rawPackage);
    const packageTag = validateFlatSku(item.packageTag, `settings packages[${index}] packageTag`);
    const bundleSku = validateFlatSku(item.bundleSku, `settings ${packageTag} bundleSku`);
    if (packageTags.has(packageTag.toLowerCase())) throw new Error(`settings packageTag가 중복됩니다: ${packageTag}`);
    packageTags.add(packageTag.toLowerCase());
    if (packageSkus.has(bundleSku.toLowerCase())) throw new Error(`settings package bundleSku가 중복됩니다: ${bundleSku}`);
    packageSkus.add(bundleSku.toLowerCase());
    if (typeof item.available !== 'boolean' || typeof item.noCenter !== 'boolean' || typeof item.contestLocked !== 'boolean') {
      throw new Error(`settings ${packageTag} available/noCenter/contestLocked는 boolean이어야 합니다.`);
    }
    validateStringArray(item.tags, `settings ${packageTag} tags`);
    const contentTags = validateStringArray(item.contentTags, `settings ${packageTag} contentTags`, false);
    validateStringArray(item.avatarTags, `settings ${packageTag} avatarTags`);
    validateStringArray(item.mapTags, `settings ${packageTag} mapTags`);
    if (!Array.isArray(item.contentLevels) || item.contentLevels.length !== contentTags.length ||
      item.contentLevels.some((level) => !Number.isSafeInteger(level) || level < 0 || level > 100)) {
      throw new Error(`settings ${packageTag} contentLevels는 contentTags와 같은 길이의 0~100 정수 배열이어야 합니다.`);
    }
  }
  return { bundles, packages, skus };
}

function validateEditors(showGlobalError = false) {
  try {
    const catalog = parseEditor(elements['asset-catalog-editor'], 'asset_bundle_catalog.json');
    const catalogResult = validateCatalog(catalog);
    const settings = parseEditor(elements['asset-settings-editor'], 'settings.json');
    const settingsResult = validateSettings(settings, catalogResult);
    elements['asset-catalog-validation'].textContent = `정상 · ${catalogResult.bundles.length}개 (required ${catalogResult.required}, IAP ${catalogResult.iap})`;
    elements['asset-catalog-validation'].className = 'mt-2 text-xs text-green-700';
    elements['asset-settings-validation'].textContent = `정상 · bundle ${settingsResult.bundles.length}개 · package ${settingsResult.packages.length}개`;
    elements['asset-settings-validation'].className = 'mt-2 text-xs text-green-700';
    return { catalog, settings, catalogResult, settingsResult };
  } catch (error) {
    const message = errorMessage(error);
    const isCatalog = message.startsWith('catalog') || message.startsWith('asset_bundle_catalog');
    const target = isCatalog ? elements['asset-catalog-validation'] : elements['asset-settings-validation'];
    target.textContent = message;
    target.className = 'mt-2 text-xs text-red-700';
    if (showGlobalError) setMessage(message, 'error');
    return null;
  }
}

function formatEditor(key) {
  const element = elements[key];
  const label = key.includes('settings') ? 'settings.json' : 'asset_bundle_catalog.json';
  try {
    element.value = JSON.stringify(parseEditor(element, label), null, 2);
    state.dirty = true;
    validateEditors();
    updateActionAvailability();
  } catch (error) {
    setMessage(errorMessage(error), 'error');
  }
}

function dashboardSource(dashboard) {
  const draft = record(dashboard.draft);
  return {
    settings: draft.settings,
    catalog: draft.catalog,
  };
}

function jobIdOf(item) {
  return idOf(item, 'jobId', 'id');
}

function updatedValue(item) {
  const value = record(item);
  return first(
    value.updatedAt, value.updatedAtMs, value.completedAt, value.completedAtMs,
    value.createdAt, value.createdAtMs, value.requestedAt, value.requestedAtMs,
    value.publishedAt, value.publishedAtMs, value.lastHeartbeatAt, value.lastHeartbeatAtMs,
  );
}

function sortedByUpdated(values) {
  return [...array(values)].sort((left, right) => (toDate(updatedValue(right))?.getTime() || 0) - (toDate(updatedValue(left))?.getTime() || 0));
}

function generationOf(item) {
  const value = record(item);
  return text(first(value.generation, record(value.request).generation, record(value.result).generation), '');
}

function artifactsOf(item) {
  const value = record(item);
  return record(first(value.artifacts, record(value.result).artifacts, value.generated));
}

function manifestHashOf(item) {
  const value = record(item);
  const artifacts = artifactsOf(value);
  const files = record(artifacts.files);
  return formatHash(first(
    record(files.manifest).sha256,
    artifacts.manifestSha256,
    artifacts.assetManifestSha256,
    value.manifestSha256,
    value.expectedManifestSha256,
  ));
}

function configHashOf(item) {
  const value = record(item);
  const artifacts = artifactsOf(value);
  const files = record(artifacts.files);
  return formatHash(first(
    record(files.metaConfig).sha256,
    artifacts.configSha256,
    artifacts.metaConfigSha256,
    value.configSha256,
    value.expectedConfigSha256,
  ));
}

function generatedJson(item, kind) {
  const artifacts = artifactsOf(item);
  return kind === 'manifest' ? artifacts.manifestJson : artifacts.configJson;
}

function stagingUnexpectedFilesOf(item) {
  const staging = record(artifactsOf(item).staging);
  return array(staging.unexpectedFiles)
    .filter((value) => typeof value === 'string' && value.trim())
    .slice(0, 200);
}

function canResumeManifest(item) {
  const job = record(item);
  const receipt = record(artifactsOf(job).pendingManifestReceipt);
  const sourceIsRecoverable = normalizeStatus(job.action) === 'release' &&
    normalizeStatus(job.status) === 'requires_review' &&
    normalizeStatus(job.phase) === 'awaiting_meta_verification' &&
    text(job.appId, '') === META_APP_ID && text(job.channel, '') === RELEASE_CHANNEL &&
    job.canResumeManifest === true &&
    receipt.canResume === true && receipt.schemaVersion === 3 &&
    normalizeStatus(receipt.state) === 'awaiting_meta_verification' &&
    text(receipt.metaAppId, '') === META_APP_ID && text(receipt.channel, '') === RELEASE_CHANNEL &&
    formatHash(receipt.manifestPayloadSha256) !== '' &&
    formatHash(receipt.manifestPayloadSha256) === formatHash(receipt.manifestSha256);
  if (!sourceIsRecoverable) return false;
  const attempt = resumeAttemptFor(job);
  if (!attempt && text(job.resumeJobId, '')) return false;
  if (!attempt) return true;
  return ['failed', 'cancelled', 'canceled'].includes(normalizeStatus(attempt.status));
}

function unresolvedManifestReview() {
  const review = record(state.pendingManifestReview);
  return review.blocked === true ? review : null;
}

function canRetryRelease(item) {
  const job = record(item);
  return normalizeStatus(job.action) === 'release' &&
    normalizeStatus(job.status) === 'failed' &&
    job.canRetryRelease === true &&
    !text(job.supersededByReleaseJobId, '');
}

function latestRelatedAttempt(sourceJobId, action) {
  if (!sourceJobId) return null;
  return state.jobs.find((item) =>
    normalizeStatus(item.action) === action && text(item.sourceJobId, '') === sourceJobId
  ) || null;
}

function resumeAttemptFor(job) {
  const item = record(job);
  const attemptId = text(item.resumeJobId, '');
  if (attemptId) return state.jobs.find((candidate) => jobIdOf(candidate) === attemptId) || null;
  return latestRelatedAttempt(jobIdOf(item), 'resume_manifest');
}

function supersedingReleaseFor(job) {
  const attemptId = text(record(job).supersededByReleaseJobId, '');
  return attemptId ? state.jobs.find((candidate) => jobIdOf(candidate) === attemptId) || null : null;
}

function retryGuidance(job) {
  const item = record(job);
  if (normalizeStatus(item.action) !== 'release' || normalizeStatus(item.status) !== 'failed') {
    return '외부 부수 효과가 시작되지 않은 preflight 실패로 서버가 판정한 release job만 재시도할 수 있습니다.';
  }
  if (canRetryRelease(item)) {
    return '서버가 이 실패를 외부 부수 효과가 시작되지 않은 preflight 단계로 확인했습니다. 새 release job으로 안전하게 재시도할 수 있습니다.';
  }
  const supersedingId = text(item.supersededByReleaseJobId, '');
  if (supersedingId) {
    const attempt = supersedingReleaseFor(item);
    if (!attempt) return '후속 release attempt가 있지만 현재 대시보드에서 상태를 확인할 수 없습니다. 새로고침 후 수동 확인하세요.';
    const attemptStatus = normalizeStatus(attempt.status);
    if (['failed', 'cancelled', 'canceled'].includes(attemptStatus)) {
      return `후속 release attempt가 ${statusLabel(attempt.status)} 상태입니다. 최신 실패 작업 행을 선택해 서버의 안전 재시도 판정을 확인하세요.`;
    }
    if (attemptStatus === 'requires_review') {
      return '후속 release attempt가 검토 필요 상태입니다. 자동 재업로드하지 말고 로그와 Meta 상태를 수동 확인하세요.';
    }
    if (['completed', 'succeeded'].includes(attemptStatus)) {
      return '후속 release attempt가 이미 완료되었습니다. 다시 요청할 수 없습니다.';
    }
    return `후속 release attempt가 이미 ${statusLabel(attempt.status)} 상태입니다. 완료될 때까지 기다리세요.`;
  }
  return '이 release 실패는 안전 재시도 조건이 확인되지 않았습니다. 자동 재업로드하지 말고 로그를 검토한 뒤 새 prepare부터 진행하세요.';
}

function resumeGuidance(job) {
  const item = record(job);
  const receipt = record(artifactsOf(item).pendingManifestReceipt);
  if (normalizeStatus(item.action) !== 'release' || normalizeStatus(item.status) !== 'requires_review') {
    return 'Meta 업로드 성공과 pending receipt가 명시적으로 확인된 release job에서만 재개할 수 있습니다.';
  }
  if (receipt.canResume !== true || item.canResumeManifest !== true) {
    return '복구 영수증의 schema/state/Meta App/channel/manifest payload 증거가 명확하지 않습니다. 자동 재업로드하지 말고 수동 검토하세요.';
  }
  const attempt = resumeAttemptFor(item);
  if (!attempt && text(item.resumeJobId, '')) {
    return '기존 Manifest 재개 작업의 상태가 현재 대시보드에 없습니다. 자동 반복하지 말고 새로고침 후 수동 확인하세요.';
  }
  if (!attempt) {
    const metaBuildId = text(receipt.metaBuildId, '미기록');
    return `Meta 업로드 접수가 완료되었습니다. App ${text(receipt.metaAppId, '-')} · ${text(receipt.channel, '-')} · Build ${metaBuildId}. Dashboard의 처리·보안 검사·alpha Asset File 연결을 확인한 뒤 Firebase manifest를 게시하세요.`;
  }
  const attemptStatus = normalizeStatus(attempt.status);
  if (['failed', 'cancelled', 'canceled'].includes(attemptStatus)) {
    return `이전 Manifest 재개 시도가 ${statusLabel(attempt.status)} 상태입니다. 보존된 receipt로 안전하게 다시 시도할 수 있습니다.`;
  }
  if (['completed', 'succeeded'].includes(attemptStatus)) {
    return 'Manifest 게시 재개가 이미 완료되었습니다. 다시 요청할 수 없습니다.';
  }
  if (attemptStatus === 'requires_review') {
    return 'Manifest 게시 재개 시도도 검토 필요 상태입니다. 자동 반복하지 말고 로그와 원격 manifest를 수동 확인하세요.';
  }
  return `Manifest 게시 재개 작업이 이미 ${statusLabel(attempt.status)} 상태입니다. 완료될 때까지 기다리세요.`;
}

function isOnlineRunner(runner) {
  const item = record(runner);
  const status = normalizeStatus(first(item.status, item.state));
  if (!['online', 'idle', 'busy', 'running', 'claimed'].includes(status)) return false;
  const seen = toDate(first(
    item.lastSeenAt, item.lastSeenAtMs, item.heartbeatAt, item.heartbeatAtMs,
    item.lastHeartbeatAt, item.lastHeartbeatAtMs, item.updatedAt, item.updatedAtMs,
  ));
  return !seen || Date.now() - seen.getTime() < 2 * 60 * 1000;
}

function renderSummary() {
  const dashboard = record(state.dashboard);
  const onlineRunners = state.runners.filter(isOnlineRunner);
  const busyRunner = onlineRunners.find((runner) => ['busy', 'running', 'claimed'].includes(normalizeStatus(first(runner.status, runner.state))));
  elements['asset-runner-status'].textContent = onlineRunners.length ? (busyRunner ? '작업 중' : '온라인') : '오프라인';
  elements['asset-runner-detail'].textContent = onlineRunners.length
    ? `${onlineRunners.length}대 연결 · 최근 ${formatDate(updatedValue(onlineRunners[0]))}`
    : (state.runners.length ? `최근 ${formatDate(updatedValue(state.runners[0]))}` : '등록된 runner 없음');

  const draft = state.draft;
  elements['asset-draft-status'].textContent = draft ? statusLabel(first(draft.status, 'draft')) : '없음';
  elements['asset-draft-detail'].textContent = draft
    ? `revision ${text(draft.revision, '-')}`
    : '저장된 초안 없음';

  const activeJob = state.jobs.find((item) => !TERMINAL_JOB_STATUSES.has(normalizeStatus(item.status)));
  elements['asset-job-status'].textContent = activeJob ? statusLabel(activeJob.status) : '없음';
  elements['asset-job-detail'].textContent = activeJob
    ? `${generationOf(activeJob) || '-'} · ${text(first(activeJob.phase, activeJob.stage, activeJob.progress?.stage), '-')}`
    : '진행 중인 작업 없음';

  const currentRelease = record(dashboard.currentRelease);
  elements['asset-release-generation'].textContent = generationOf(currentRelease) || '없음';
  elements['asset-release-detail'].textContent = generationOf(currentRelease)
    ? `${statusLabel(first(currentRelease.status, 'completed'))} · ${formatDate(updatedValue(currentRelease))}`
    : '게시 이력 없음';
}

function addCell(row, value, className = 'p-2') {
  const cell = document.createElement('td');
  cell.className = className;
  cell.textContent = text(value, '-');
  row.appendChild(cell);
  return cell;
}

function renderJobs() {
  const body = elements['asset-job-list'];
  body.replaceChildren();
  elements['asset-job-count'].textContent = `${state.jobs.length.toLocaleString('ko-KR')}개`;
  if (!state.jobs.length) {
    const row = document.createElement('tr');
    const cell = addCell(row, '등록된 배포 작업이 없습니다.', 'p-8 text-center text-muted-foreground');
    cell.colSpan = 5;
    body.appendChild(row);
    return;
  }

  for (const job of state.jobs) {
    const jobId = jobIdOf(job);
    const row = document.createElement('tr');
    row.className = `border-b hover:bg-muted/50 ${jobId === state.selectedJobId ? 'bg-blue-50' : ''}`;
    const generationCell = document.createElement('td');
    generationCell.className = 'p-2';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'max-w-56 break-all text-left font-mono text-xs text-blue-700 hover:underline';
    button.textContent = generationOf(job) || jobId || '-';
    button.addEventListener('click', () => selectJob(jobId));
    generationCell.appendChild(button);
    row.appendChild(generationCell);
    addCell(row, statusLabel(job.status));
    addCell(row, first(job.phase, job.stage, job.progress?.stage, '-'));
    addCell(row, first(job.requestedByEmail, job.createdByEmail, job.requestedBy, '-'), 'p-2 text-xs');
    addCell(row, formatDate(updatedValue(job)), 'p-2 whitespace-nowrap text-xs text-muted-foreground');
    body.appendChild(row);
  }
}

function formatLogEntry(entry) {
  if (typeof entry === 'string') return entry;
  const item = record(entry);
  const timestamp = formatDate(first(item.at, item.createdAt, item.timestamp));
  const level = text(first(item.level, item.source), '').toUpperCase();
  const message = text(first(item.message, item.text), '');
  if (message) return `${timestamp === '-' ? '' : `[${timestamp}] `}${level ? `${level} ` : ''}${message}`;
  try { return JSON.stringify(entry); }
  catch { return String(entry); }
}

function selectedJob() {
  return state.jobs.find((item) => jobIdOf(item) === state.selectedJobId) || null;
}

function renderSelectedJob() {
  const job = selectedJob();
  const fallback = record(state.dashboard?.currentRelease);
  const previewSource = job || fallback;
  const configHash = configHashOf(previewSource);
  const manifestHash = manifestHashOf(previewSource);
  const configJson = generatedJson(previewSource, 'config');
  const manifestJson = generatedJson(previewSource, 'manifest');
  const previewOmitted = record(artifactsOf(previewSource).previewOmitted);
  const configPreviewAvailable = Boolean(configJson) && previewOmitted.config !== true;
  const manifestPreviewAvailable = Boolean(manifestJson) && previewOmitted.manifest !== true;
  const unexpectedFiles = stagingUnexpectedFilesOf(previewSource);
  const manifestSummary = record(artifactsOf(previewSource).manifest);
  const appVersion = text(manifestSummary.minimumAppVersion, '');
  const versionCode = Number.isSafeInteger(manifestSummary.androidVersionCode)
    ? manifestSummary.androidVersionCode : null;
  const versionSummary = appVersion && versionCode !== null ? ` · 앱 ${appVersion} (${versionCode})` : '';
  elements['asset-config-hash'].textContent = `SHA-256: ${configHash || '-'}`;
  elements['asset-manifest-hash'].textContent = `SHA-256: ${manifestHash || '-'}`;
  elements['asset-config-preview'].textContent = configPreviewAvailable
    ? jsonText(configJson, '생성 config.json을 표시할 수 없습니다.')
    : (previewOmitted.config === true
      ? '미리보기 생략(해시로 검증): 생성 config.json이 대시보드 크기 제한을 초과했습니다.'
      : '준비 작업 후 생성 결과가 표시됩니다.');
  elements['asset-manifest-preview'].textContent = manifestPreviewAvailable
    ? jsonText(manifestJson, '생성 asset_manifest.json을 표시할 수 없습니다.')
    : (previewOmitted.manifest === true
      ? '미리보기 생략(해시로 검증): 생성 asset_manifest.json이 대시보드 크기 제한을 초과했습니다.'
      : '준비 작업 후 생성 결과가 표시됩니다.');
  elements['asset-copy-config-btn'].disabled = !configPreviewAvailable;
  elements['asset-copy-manifest-btn'].disabled = !manifestPreviewAvailable;
  elements['asset-staging-unexpected'].textContent = unexpectedFiles.length
    ? unexpectedFiles.join('\n')
    : (job ? '예상 밖 파일이 없습니다.' : '작업을 선택하세요.');

  if (!job) {
    elements['asset-approval-summary'].textContent = '승인 대기 작업을 선택하세요.';
    elements['asset-retry-guidance'].textContent = '외부 부수 효과가 시작되지 않은 preflight 실패로 서버가 판정한 release job만 재시도할 수 있습니다.';
    elements['asset-resume-guidance'].textContent = 'Meta 업로드 receipt가 있는 작업은 Dashboard 처리를 확인한 뒤 manifest를 게시할 수 있습니다.';
    elements['asset-log-caption'].textContent = '-';
    elements['asset-job-log'].textContent = '작업을 선택하세요.';
    elements['asset-approval-check'].checked = false;
    elements['asset-approval-generation'].value = '';
    updateActionAvailability();
    return;
  }

  const jobStatus = normalizeStatus(job.status);
  const generation = generationOf(job);
  elements['asset-approval-summary'].textContent = APPROVAL_JOB_STATUSES.has(jobStatus)
    ? `Generation ${generation || '-'}${versionSummary} · manifest ${manifestHash ? manifestHash.slice(0, 12) + '…' : '해시 없음'} · config ${configHash ? configHash.slice(0, 12) + '…' : '해시 없음'}`
    : `${statusLabel(job.status)} 작업입니다. 준비 완료 후 승인할 수 있습니다.`;
  elements['asset-approval-generation'].placeholder = generation ? `${generation} 입력` : '선택한 generation 입력';
  elements['asset-log-caption'].textContent = `${generation || jobIdOf(job)} · ${statusLabel(job.status)}`;
  elements['asset-retry-guidance'].textContent = retryGuidance(job);
  elements['asset-resume-guidance'].textContent = resumeGuidance(job);
  const logDocument = record(job.logs);
  const logs = array(logDocument.lines).length
    ? array(logDocument.lines)
    : (Array.isArray(job.logs) ? job.logs : array(record(job.progress).logs));
  const droppedLines = Number.isSafeInteger(logDocument.droppedLines) && logDocument.droppedLines > 0
    ? `[이전 로그 ${logDocument.droppedLines}행 생략]\n`
    : '';
  elements['asset-job-log'].textContent = logs.length
    ? `${droppedLines}${logs.slice(-500).map(formatLogEntry).join('\n')}`
    : text(first(job.safeMessage, job.error?.message, job.errorMessage, job.message, job.errorCode), '기록된 로그가 없습니다.');
  updateActionAvailability();
}

function selectJob(jobId) {
  state.selectedJobId = jobId;
  elements['asset-approval-check'].checked = false;
  elements['asset-approval-generation'].value = '';
  renderJobs();
  renderSelectedJob();
}

function updateActionAvailability() {
  const adminReady = state.authorized && !state.loading && !state.writing;
  const draftReady = adminReady && state.sourceAvailable && !state.remoteRevisionChanged;
  const job = selectedJob();
  const status = normalizeStatus(job?.status);
  const generation = generationOf(job);
  const hashesReady = Boolean(manifestHashOf(job) && configHashOf(job));
  const confirmationReady = Boolean(
    job && APPROVAL_JOB_STATUSES.has(status) && hashesReady &&
    elements['asset-approval-check']?.checked &&
    elements['asset-approval-generation']?.value.trim() === generation
  );
  elements['asset-refresh-btn'].disabled = state.loading || state.writing;
  elements['asset-sync-source-btn'].disabled = !adminReady;
  elements['asset-reload-draft-btn'].disabled = !adminReady || !state.sourceAvailable;
  elements['asset-save-draft-btn'].disabled = !draftReady;
  const prepareGeneration = elements['asset-generation-input']?.value.trim() || '';
  const pruneRequested = elements['asset-prune-staging-check']?.checked === true;
  const pruneConfirmed = !pruneRequested || elements['asset-prune-confirmation']?.value.trim() === `PRUNE ${prepareGeneration}`;
  const pendingReview = unresolvedManifestReview();
  elements['asset-queue-btn'].disabled = !draftReady || !pruneConfirmed || Boolean(pendingReview);
  elements['asset-prepare-guidance'].textContent = pendingReview
    ? `Generation ${text(pendingReview.generation, pendingReview.jobId || '-')}의 Meta 확인/manifest 게시 대기가 해결될 때까지 새 validate/prepare를 시작할 수 없습니다.`
    : '준비 단계는 업로드하지 않습니다. Runner가 config와 manifest를 생성하고 해시를 반환합니다. 승인 후 Meta 업로드가 진행되며, Meta Dashboard 확인 후 manifest를 별도로 게시합니다.';
  elements['asset-approve-btn'].disabled = !adminReady || !confirmationReady;
  elements['asset-cancel-btn'].disabled = !adminReady || !job || !CANCELLABLE_JOB_STATUSES.has(status);
  elements['asset-retry-release-btn'].disabled = !adminReady || !canRetryRelease(job);
  elements['asset-resume-manifest-btn'].disabled = !adminReady || !canResumeManifest(job);
}

function initializeEditors(dashboard) {
  const draft = record(dashboard.draft);
  const source = dashboardSource(dashboard);
  const remoteRevision = text(draft.revision, '');
  const sourceAvailable = Boolean(source.settings && source.catalog && remoteRevision);
  state.sourceAvailable = sourceAvailable;
  if (state.dirty) {
    state.remoteRevisionChanged = Boolean(
      sourceAvailable && remoteRevision !== state.baseRevision
    );
    return;
  }
  if (state.initializedEditors && remoteRevision === state.baseRevision) {
    state.remoteRevisionChanged = false;
    return;
  }
  elements['asset-settings-editor'].disabled = !sourceAvailable;
  elements['asset-catalog-editor'].disabled = !sourceAvailable;
  elements['asset-draft-note'].disabled = !sourceAvailable;
  elements['asset-format-settings-btn'].disabled = !sourceAvailable;
  elements['asset-format-catalog-btn'].disabled = !sourceAvailable;
  if (!sourceAvailable) {
    elements['asset-settings-editor'].value = '';
    elements['asset-catalog-editor'].value = '';
    elements['asset-settings-editor'].placeholder = 'Runner가 현재 settings.json을 동기화하면 편집할 수 있습니다.';
    elements['asset-catalog-editor'].placeholder = 'Runner가 현재 asset_bundle_catalog.json을 동기화하면 편집할 수 있습니다.';
    elements['asset-settings-validation'].textContent = '초기 원본이 없습니다. Runner를 시작해 현재 프로젝트 상태를 먼저 동기화하세요.';
    elements['asset-settings-validation'].className = 'mt-2 text-xs text-amber-700';
    elements['asset-catalog-validation'].textContent = '초기 원본이 없습니다. 빈 JSON으로 새 릴리스를 만들 수 없습니다.';
    elements['asset-catalog-validation'].className = 'mt-2 text-xs text-amber-700';
    state.baseRevision = '';
    state.remoteRevisionChanged = false;
    state.initializedEditors = false;
    return;
  }
  elements['asset-settings-editor'].value = jsonText(source.settings, '{}');
  elements['asset-catalog-editor'].value = jsonText(source.catalog, '{\n  "schemaVersion": 1,\n  "bundles": []\n}');
  elements['asset-draft-note'].value = text(draft.note, '');
  state.baseRevision = text(draft.revision, '');
  state.remoteRevisionChanged = false;
  state.initializedEditors = true;
  validateEditors();
}

function chooseSelectedJob() {
  if (state.jobs.some((item) => jobIdOf(item) === state.selectedJobId)) return;
  const approvalJob = state.jobs.find((item) => APPROVAL_JOB_STATUSES.has(normalizeStatus(item.status)));
  const activeJob = state.jobs.find((item) => !TERMINAL_JOB_STATUSES.has(normalizeStatus(item.status)));
  state.selectedJobId = jobIdOf(approvalJob || activeJob || state.jobs[0]);
}

async function loadDashboard(options = {}) {
  if (state.loading) return;
  if (!state.authorized) {
    state.authorized = await verifyAdminUiAccess();
    if (!state.authorized) {
      setMessage('에셋 배포 관리자 권한을 확인할 수 없습니다.', 'error');
      updateActionAvailability();
      return;
    }
  }
  state.loading = true;
  updateActionAvailability();
  if (!options.silent) setMessage('에셋 배포 상태를 불러오는 중입니다.', 'info');
  try {
    const dashboard = await callFunction('getAssetReleaseDashboard');
    if (dashboard.ok === false) throw new Error(text(dashboard.error, '대시보드 조회에 실패했습니다.'));
    state.dashboard = dashboard;
    state.draft = dashboard.draft ? record(dashboard.draft) : null;
    state.jobs = sortedByUpdated(dashboard.jobs);
    state.runners = sortedByUpdated(dashboard.runners);
    state.pendingManifestReview = dashboard.pendingManifestReview
      ? record(dashboard.pendingManifestReview)
      : null;
    initializeEditors(dashboard);
    chooseSelectedJob();
    renderSummary();
    renderJobs();
    renderSelectedJob();
    const pendingReview = unresolvedManifestReview();
    if (pendingReview) {
      setMessage(`Generation ${text(pendingReview.generation, pendingReview.jobId || '-')}의 Meta 확인/manifest 게시 대기 중입니다. 이를 해결하기 전에는 새 validate/prepare가 차단됩니다.`, 'warning');
    } else if (state.remoteRevisionChanged) {
      setMessage(`원격 draft revision이 ${text(state.draft?.revision, '-')}로 변경되었습니다. 저장하지 않은 현재 편집본은 보존했습니다. 필요한 내용을 따로 복사한 뒤 "서버 초안 다시 불러오기"로 재로드하세요.`, 'warning');
    } else if (!options.silent) {
      if (!state.sourceAvailable && !state.runners.length && !state.jobs.length && !dashboard.currentRelease) {
        setMessage('초기 상태입니다. 등록된 draft/release가 없고 runner도 오프라인입니다. Windows runner를 시작한 뒤 "Runner 원본 동기화"로 현재 settings와 catalog를 bootstrap하세요.', 'warning');
      } else if (!state.sourceAvailable) {
        setMessage('편집 가능한 settings/catalog 원본이 아직 없습니다. Runner 동기화가 완료될 때까지 저장과 준비 요청을 사용할 수 없습니다.', 'warning');
      } else {
        setMessage('최신 상태를 불러왔습니다.', 'success');
      }
    }
  } catch (error) {
    console.error('[Asset Release Admin] dashboard 조회 실패', error);
    setMessage(`상태 조회 실패: ${errorMessage(error)}`, 'error');
  } finally {
    state.loading = false;
    updateActionAvailability();
  }
}

async function saveDraft(options = {}) {
  const documents = validateEditors(true);
  if (!documents) return false;
  if (!state.baseRevision) {
    setMessage('서버의 baseRevision을 확인할 수 없습니다. 상태를 새로고침하세요.', 'error');
    return false;
  }
  const payload = {
    baseRevision: state.baseRevision,
    settings: documents.settings,
    catalog: documents.catalog,
    note: elements['asset-draft-note'].value.trim(),
  };

  setWriting(true);
  if (!options.silent) setMessage('초안을 저장하고 있습니다.', 'info');
  try {
    const result = await callFunction('saveAssetReleaseDraft', payload);
    if (result.ok === false) throw new Error(text(result.error, '초안 저장에 실패했습니다.'));
    state.baseRevision = text(first(result.revision, state.baseRevision), '');
    elements['asset-settings-editor'].value = JSON.stringify(payload.settings, null, 2);
    elements['asset-catalog-editor'].value = JSON.stringify(payload.catalog, null, 2);
    state.dirty = false;
    setMessage(`초안을 저장했습니다. revision ${state.baseRevision}`, 'success');
    await loadDashboard({ silent: true });
    return true;
  } catch (error) {
    console.error('[Asset Release Admin] draft 저장 실패', error);
    if (text(error?.code, '').replace(/^functions\//, '') === 'aborted') {
      state.remoteRevisionChanged = true;
      setMessage('초안 저장 실패: 다른 관리자가 draft를 변경했습니다. 현재 편집본을 필요한 곳에 복사한 뒤 "서버 초안 다시 불러오기"를 사용하세요.', 'error');
      updateActionAvailability();
    } else {
      setMessage(`초안 저장 실패: ${errorMessage(error)}`, 'error');
    }
    return false;
  } finally {
    setWriting(false);
  }
}

async function queueSourceRefresh() {
  if (state.dirty && !window.confirm('저장하지 않은 편집 내용이 있습니다. Runner 원본 동기화는 기존 draft를 덮어쓰지 않지만, 계속 진행할까요?')) return;
  setWriting(true);
  setMessage('Runner에 프로젝트 원본과 생성 artifact 동기화를 요청하고 있습니다.', 'info');
  try {
    const result = await callFunction('queueAssetReleaseJob', {action: 'refresh'});
    if (result.ok === false) throw new Error(text(result.error, '원본 동기화 작업 등록에 실패했습니다.'));
    state.selectedJobId = text(result.jobId, '');
    setMessage(`Runner 원본 동기화 작업을 등록했습니다: ${state.selectedJobId}`, 'success');
    await loadDashboard({ silent: true });
  } catch (error) {
    console.error('[Asset Release Admin] 원본 동기화 실패', error);
    setMessage(`원본 동기화 실패: ${errorMessage(error)}`, 'error');
  } finally {
    setWriting(false);
  }
}

async function reloadServerDraft() {
  if (state.dirty && !window.confirm('저장하지 않은 현재 편집본을 버리고 서버의 최신 draft를 다시 불러오시겠습니까?')) return;
  state.dirty = false;
  state.remoteRevisionChanged = false;
  state.initializedEditors = false;
  await loadDashboard();
}

function validGeneration(value) {
  return /^[A-Za-z0-9._-]{1,64}$/.test(value);
}

function suggestGeneration() {
  const now = new Date();
  const two = (value) => String(value).padStart(2, '0');
  const three = (value) => String(value).padStart(3, '0');
  return `${now.getUTCFullYear()}${two(now.getUTCMonth() + 1)}${two(now.getUTCDate())}T${two(now.getUTCHours())}${two(now.getUTCMinutes())}${two(now.getUTCSeconds())}${three(now.getUTCMilliseconds())}Z`;
}

function updatePruneUi() {
  const requested = elements['asset-prune-staging-check'].checked;
  const generation = elements['asset-generation-input'].value.trim();
  elements['asset-prune-confirmation-panel'].classList.toggle('hidden', !requested);
  elements['asset-prune-confirmation'].placeholder = generation
    ? `PRUNE ${generation}`
    : 'PRUNE <generation>';
  if (!requested) elements['asset-prune-confirmation'].value = '';
  updateActionAvailability();
}

async function queueJob() {
  const pendingReview = unresolvedManifestReview();
  if (pendingReview) {
    setMessage(`Generation ${text(pendingReview.generation, pendingReview.jobId || '-')}의 manifest 게시 대기를 먼저 해결하세요.`, 'error');
    return;
  }
  const generation = elements['asset-generation-input'].value.trim();
  if (!validGeneration(generation)) {
    setMessage('Generation은 영문, 숫자, 점, 밑줄, 하이픈만 사용하며 1~64자여야 합니다.', 'error');
    elements['asset-generation-input'].focus();
    return;
  }
  const pruneStaging = elements['asset-prune-staging-check'].checked === true;
  if (pruneStaging && elements['asset-prune-confirmation'].value.trim() !== `PRUNE ${generation}`) {
    setMessage(`스테이징 정리를 사용하려면 "PRUNE ${generation}"을 정확히 입력하세요.`, 'error');
    elements['asset-prune-confirmation'].focus();
    return;
  }
  if (pruneStaging && !window.confirm(`고위험 작업: Generation ${generation} 준비 중 staging의 예상 밖 파일을 삭제하시겠습니까?`)) return;
  if (state.dirty) {
    const saved = await saveDraft({ silent: true });
    if (!saved) return;
  }
  if (!state.baseRevision) {
    setMessage('저장된 초안 revision을 확인할 수 없습니다. runner 동기화 후 상태를 새로고침하세요.', 'error');
    return;
  }
  setWriting(true);
  setMessage('검증·빌드 준비 작업을 등록하고 있습니다.', 'info');
  try {
    const result = await callFunction('queueAssetReleaseJob', {
      action: 'prepare',
      draftRevision: state.baseRevision,
      generation,
      pruneStaging,
    });
    if (result.ok === false) throw new Error(text(result.error, '작업 등록에 실패했습니다.'));
    state.selectedJobId = text(result.jobId, '');
    elements['asset-prune-staging-check'].checked = false;
    updatePruneUi();
    setMessage(`작업을 등록했습니다: ${state.selectedJobId || generation}`, 'success');
    await loadDashboard({ silent: true });
  } catch (error) {
    console.error('[Asset Release Admin] job 등록 실패', error);
    setMessage(`작업 등록 실패: ${errorMessage(error)}`, 'error');
  } finally {
    setWriting(false);
  }
}

async function approveJob() {
  const job = selectedJob();
  if (!job) return;
  const generation = generationOf(job);
  const manifestSha256 = manifestHashOf(job);
  const configSha256 = configHashOf(job);
  if (!APPROVAL_JOB_STATUSES.has(normalizeStatus(job.status)) || !manifestSha256 || !configSha256) {
    setMessage('선택한 작업은 아직 업로드 승인 상태가 아니거나 생성 해시가 없습니다.', 'error');
    return;
  }
  if (!elements['asset-approval-check'].checked || elements['asset-approval-generation'].value.trim() !== generation) {
    setMessage('해시 확인 체크 후 선택한 generation을 정확히 입력하세요.', 'error');
    return;
  }
  if (!window.confirm(`Generation ${generation}의 Meta 업로드를 승인하시겠습니까? Firebase manifest는 Meta Dashboard 확인 후 별도로 게시됩니다.`)) return;

  setWriting(true);
  setMessage('업로드 승인을 기록하고 있습니다.', 'info');
  try {
    const result = await callFunction('approveAssetRelease', {
      preparedJobId: jobIdOf(job),
      expectedManifestSha256: manifestSha256,
      expectedConfigSha256: configSha256,
    });
    if (result.ok === false) throw new Error(text(result.error, '승인 처리에 실패했습니다.'));
    elements['asset-approval-check'].checked = false;
    elements['asset-approval-generation'].value = '';
    state.selectedJobId = text(first(result.jobId, result.preparedJobId, state.selectedJobId), '');
    setMessage(`Generation ${generation} 업로드를 승인했습니다. release job이 생성되었습니다.`, 'success');
    await loadDashboard({ silent: true });
  } catch (error) {
    console.error('[Asset Release Admin] 승인 실패', error);
    setMessage(`승인 실패: ${errorMessage(error)}`, 'error');
  } finally {
    setWriting(false);
  }
}

async function cancelJob() {
  const job = selectedJob();
  if (!job) return;
  const generation = generationOf(job) || jobIdOf(job);
  const reason = window.prompt(`작업 ${generation}을 취소하는 이유를 입력하세요.`, '관리자 요청')?.trim();
  if (reason === undefined) return;
  if (reason.length > 500) {
    setMessage('취소 이유는 500자 이하여야 합니다.', 'error');
    return;
  }
  if (!window.confirm(`작업 ${generation}을 취소하시겠습니까? 이미 시작된 외부 업로드는 중단되지 않을 수 있습니다.`)) return;
  setWriting(true);
  setMessage('취소 요청을 처리하고 있습니다.', 'info');
  try {
    const result = await callFunction('cancelAssetReleaseJob', {
      jobId: jobIdOf(job), reason,
    });
    if (result.ok === false) throw new Error(text(result.error, '취소 처리에 실패했습니다.'));
    setMessage(`작업 ${generation}을 취소했습니다.`, 'success');
    await loadDashboard({ silent: true });
  } catch (error) {
    console.error('[Asset Release Admin] 취소 실패', error);
    setMessage(`취소 실패: ${errorMessage(error)}`, 'error');
  } finally {
    setWriting(false);
  }
}

async function retryRelease() {
  const job = selectedJob();
  if (!canRetryRelease(job)) {
    setMessage('서버가 preflight 실패와 외부 부수 효과 없음으로 판정한 failed release job만 재시도할 수 있습니다.', 'error');
    return;
  }
  const sourceJobId = jobIdOf(job);
  const generation = generationOf(job) || sourceJobId;
  if (!window.confirm(`작업 ${generation}은 서버가 Meta 업로드 전 preflight 실패로 판정했습니다. 이 작업을 원본으로 새 release job을 등록하시겠습니까?`)) return;
  setWriting(true);
  setMessage('안전한 Meta 업로드 재시도 작업을 등록하고 있습니다.', 'info');
  try {
    const result = await callFunction('queueAssetReleaseJob', {
      action: 'retry_release',
      sourceJobId,
    });
    if (result.ok === false) throw new Error(text(result.error, 'Meta 업로드 재시도 등록에 실패했습니다.'));
    state.selectedJobId = text(first(result.jobId, sourceJobId), '');
    setMessage(`Meta 업로드 재시도 release job을 등록했습니다: ${state.selectedJobId}`, 'success');
    await loadDashboard({ silent: true });
  } catch (error) {
    console.error('[Asset Release Admin] release 재시도 실패', error);
    setMessage(`Meta 업로드 재시도 실패: ${errorMessage(error)}`, 'error');
  } finally {
    setWriting(false);
  }
}

async function resumeManifest() {
  const job = selectedJob();
  if (!canResumeManifest(job)) {
    setMessage('Meta 업로드 receipt가 있고 Dashboard 검증을 마친 requires_review release job만 게시할 수 있습니다.', 'error');
    return;
  }
  const sourceJobId = jobIdOf(job);
  const generation = generationOf(job) || sourceJobId;
  if (!window.confirm(`작업 ${generation}의 Meta Dashboard 처리 완료, 보안 검사, alpha 채널 및 Asset File 연결을 모두 확인했습니까? 확인한 경우에만 Firebase manifest를 게시합니다. Meta 번들은 다시 업로드하지 않습니다.`)) return;
  setWriting(true);
  setMessage('Manifest 게시 재개 작업을 등록하고 있습니다.', 'info');
  try {
    const result = await callFunction('queueAssetReleaseJob', {
      action: 'resume_manifest',
      sourceJobId,
      metaVerificationConfirmed: true,
    });
    if (result.ok === false) throw new Error(text(result.error, '게시 재개 작업 등록에 실패했습니다.'));
    state.selectedJobId = text(first(result.jobId, sourceJobId), '');
    setMessage(`Manifest 게시 재개 작업을 등록했습니다: ${state.selectedJobId}`, 'success');
    await loadDashboard({ silent: true });
  } catch (error) {
    console.error('[Asset Release Admin] manifest 게시 재개 실패', error);
    setMessage(`Manifest 게시 재개 실패: ${errorMessage(error)}`, 'error');
  } finally {
    setWriting(false);
  }
}

async function copyPreview(key, label) {
  const value = elements[key].textContent || '';
  let parsed;
  try { parsed = JSON.parse(value); }
  catch { parsed = null; }
  if (!value || !parsed || typeof parsed !== 'object') {
    setMessage(`${label} 생성 결과가 없습니다.`, 'warning');
    return;
  }
  try {
    await navigator.clipboard.writeText(value);
    setMessage(`${label}을 클립보드에 복사했습니다.`, 'success');
  } catch (error) {
    setMessage(`${label} 복사 실패: ${errorMessage(error)}`, 'error');
  }
}

function markDirty() {
  state.dirty = true;
  validateEditors();
  updateActionAvailability();
}

function sectionVisible() {
  return elements['asset-releases-section']?.classList.contains('active') && !document.hidden;
}

function startPolling() {
  if (state.pollTimer) window.clearInterval(state.pollTimer);
  state.pollTimer = window.setInterval(() => {
    if (sectionVisible() && !state.loading && !state.writing) loadDashboard({ silent: true });
  }, POLL_INTERVAL_MS);
}

function bindEvents() {
  document.querySelector('[data-page="asset-releases-section"]')?.addEventListener('click', () => loadDashboard());
  elements['asset-refresh-btn'].addEventListener('click', () => loadDashboard());
  elements['asset-sync-source-btn'].addEventListener('click', queueSourceRefresh);
  elements['asset-reload-draft-btn'].addEventListener('click', reloadServerDraft);
  elements['asset-save-draft-btn'].addEventListener('click', () => saveDraft());
  elements['asset-queue-btn'].addEventListener('click', queueJob);
  elements['asset-approve-btn'].addEventListener('click', approveJob);
  elements['asset-cancel-btn'].addEventListener('click', cancelJob);
  elements['asset-retry-release-btn'].addEventListener('click', retryRelease);
  elements['asset-resume-manifest-btn'].addEventListener('click', resumeManifest);
  elements['asset-format-settings-btn'].addEventListener('click', () => formatEditor('asset-settings-editor'));
  elements['asset-format-catalog-btn'].addEventListener('click', () => formatEditor('asset-catalog-editor'));
  elements['asset-copy-config-btn'].addEventListener('click', () => copyPreview('asset-config-preview', 'config.json'));
  elements['asset-copy-manifest-btn'].addEventListener('click', () => copyPreview('asset-manifest-preview', 'asset_manifest.json'));
  elements['asset-settings-editor'].addEventListener('input', markDirty);
  elements['asset-catalog-editor'].addEventListener('input', markDirty);
  elements['asset-draft-note'].addEventListener('input', () => { state.dirty = true; updateActionAvailability(); });
  elements['asset-generation-input'].addEventListener('input', updatePruneUi);
  elements['asset-prune-staging-check'].addEventListener('change', updatePruneUi);
  elements['asset-prune-confirmation'].addEventListener('input', updateActionAvailability);
  elements['asset-approval-check'].addEventListener('change', updateActionAvailability);
  elements['asset-approval-generation'].addEventListener('input', updateActionAvailability);
  window.addEventListener('beforeunload', (event) => {
    if (!state.dirty) return;
    event.preventDefault();
    event.returnValue = '';
  });
}

async function init() {
  if (!cacheElements()) return;
  try {
    const region = elements['asset-releases-section'].dataset.functionsRegion || 'us-central1';
    state.functions = getFunctions(getApp(), region);
  } catch (error) {
    console.error('[Asset Release Admin] Firebase 초기화 실패', error);
    setMessage('Firebase가 준비되지 않았습니다. 페이지를 새로고침하세요.', 'error');
    return;
  }
  elements['asset-generation-input'].value = suggestGeneration();
  updatePruneUi();
  bindEvents();
  startPolling();
  updateActionAvailability();

  window.firebaseAuth?.onAuthStateChanged(async (user) => {
    state.authorized = false;
    if (!user) {
      setAssetTabVisible(false);
      setMessage('에셋 배포 상태를 보려면 관리자 계정으로 로그인하세요.', 'warning');
      updateActionAvailability();
      return;
    }
    state.authorized = await verifyAdminUiAccess(true);
    setAssetTabVisible(state.authorized);
    if (!state.authorized) {
      setMessage('현재 계정에는 에셋 배포 관리자 권한이 없습니다.', 'error');
      updateActionAvailability();
      return;
    }
    if (sectionVisible()) loadDashboard();
  });
}

window.AdminAssetReleases = Object.freeze({
  refresh: () => loadDashboard(),
  validate: () => validateEditors(true),
});

document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();

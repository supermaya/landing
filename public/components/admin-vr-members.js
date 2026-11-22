import { collection, getDocs } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

const byId = (id) => document.getElementById(id);
const asArray = (value) => Array.isArray(value) ? value : [];
const asNumber = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const asDate = (value) => value?.toDate?.() ?? (value?.seconds ? new Date(value.seconds * 1000) : value ? new Date(value) : null);
const escapeHtml = (value) => String(value ?? '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#039;');

let members = [];
let visibleMembers = [];
let usersByEmail = new Map();
let loaded = false;

function normalize(id, data, linkedUser = {}) {
  const receiptsVerified = data.receiptVerification === 'meta-s2s';
  const verifiedReceipts = asArray(data.receipts);
  const clientReportedReceipts = asArray(data.clientReportedReceipts ?? data.receipts ?? data.purchases);
  return {
    ...data,
    id,
    metaUserId: String(data.metaUserId ?? id),
    displayName: data.displayName || data.metaAlias || '이름 없음',
    email: data.email || linkedUser.email || '',
    firebaseUid: linkedUser.uid || '',
    firstSeenAt: asDate(data.firstSeenAt),
    lastSeenAt: asDate(data.lastSeenAt ?? data.updatedAt),
    totalSessions: asNumber(data.totalSessions),
    totalPlaySeconds: asNumber(data.totalPlaySeconds),
    achievements: asArray(data.achievements),
    entries: asArray(data.entries),
    receipts: receiptsVerified ? verifiedReceipts : clientReportedReceipts,
    receiptsVerified,
  };
}

function isActive(member) {
  return member.lastSeenAt && Date.now() - member.lastSeenAt.getTime() <= 30 * 86400000;
}

function formatDate(value) {
  return value instanceof Date && !Number.isNaN(value.getTime()) ? value.toLocaleString('ko-KR') : '-';
}

function formatDuration(seconds) {
  const minutes = Math.round(Math.max(0, seconds) / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}시간 ${minutes % 60}분` : `${minutes}분`;
}

function updateSummary() {
  byId('vr-members-total').textContent = members.length.toLocaleString('ko-KR');
  byId('vr-members-active').textContent = members.filter(isActive).length.toLocaleString('ko-KR');
  byId('vr-members-sessions').textContent = members.reduce((sum, item) => sum + item.totalSessions, 0).toLocaleString('ko-KR');
  byId('vr-members-purchasers').textContent = members.filter((item) => item.receipts.length > 0).length.toLocaleString('ko-KR');
}

function filteredMembers() {
  const search = byId('vr-member-search-input').value.trim().toLocaleLowerCase('ko-KR');
  const status = byId('vr-member-status-filter').value;
  const sort = byId('vr-member-sort-select').value;
  const result = members.filter((member) => {
    if (search && !`${member.metaUserId} ${member.displayName} ${member.email}`.toLocaleLowerCase('ko-KR').includes(search)) return false;
    if (status === 'active') return isActive(member);
    if (status === 'inactive') return !isActive(member);
    if (status === 'purchaser') return member.receipts.length > 0;
    return true;
  });
  result.sort((a, b) => {
    if (sort === 'firstSeenDesc') return (b.firstSeenAt?.getTime() || 0) - (a.firstSeenAt?.getTime() || 0);
    if (sort === 'sessionsDesc') return b.totalSessions - a.totalSessions;
    if (sort === 'nameAsc') return a.displayName.localeCompare(b.displayName, 'ko');
    return (b.lastSeenAt?.getTime() || 0) - (a.lastSeenAt?.getTime() || 0);
  });
  return result;
}

function render() {
  visibleMembers = filteredMembers();
  const container = byId('vr-member-list');
  if (!visibleMembers.length) {
    const search = byId('vr-member-search-input').value.trim().toLocaleLowerCase('ko-KR');
    const knownUser = search.includes('@') ? usersByEmail.get(search) : null;
    container.innerHTML = knownUser
      ? '<div class="py-10 text-center"><p class="font-medium">해당 이메일의 회원은 있지만 VR 정보가 없습니다.</p><p class="mt-1 text-sm text-muted-foreground">Meta Quest 계정 연동 후 VR 앱에서 한 번 이상 동기화했는지 확인하세요.</p></div>'
      : '<p class="py-10 text-center text-sm text-muted-foreground">표시할 VR 회원이 없습니다.</p>';
    return;
  }
  container.innerHTML = `<div class="overflow-x-auto"><table class="min-w-full text-sm">
    <thead><tr class="border-b text-left text-xs text-muted-foreground"><th class="p-3">Meta ID</th><th class="p-3">이메일</th><th class="p-3">닉네임</th><th class="p-3">최근 접속</th><th class="p-3">상태</th><th class="p-3 text-right">세션</th><th class="p-3 text-right">이용 시간</th><th class="p-3 text-right">구매 보고</th><th class="p-3"></th></tr></thead>
    <tbody>${visibleMembers.map((member, index) => `<tr class="border-b hover:bg-muted/50">
      <td class="p-3 font-mono text-xs">${escapeHtml(member.metaUserId)}</td><td class="p-3 text-xs">${escapeHtml(member.email || '-')}</td><td class="p-3 font-medium">${escapeHtml(member.displayName)}</td>
      <td class="p-3 text-muted-foreground">${escapeHtml(formatDate(member.lastSeenAt))}</td>
      <td class="p-3"><span class="rounded-full px-2 py-1 text-xs ${isActive(member) ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}">${isActive(member) ? '활동' : '미접속'}</span></td>
      <td class="p-3 text-right">${member.totalSessions.toLocaleString('ko-KR')}</td><td class="p-3 text-right">${formatDuration(member.totalPlaySeconds)}</td><td class="p-3 text-right">${member.receipts.length}</td>
      <td class="p-3"><button class="vr-member-detail text-primary hover:underline" data-index="${index}">상세</button></td></tr>`).join('')}</tbody>
  </table></div><p class="mt-4 text-sm text-muted-foreground">총 ${visibleMembers.length.toLocaleString('ko-KR')}명 표시</p>`;
  container.querySelectorAll('.vr-member-detail').forEach((button) => button.addEventListener('click', () => showDetail(visibleMembers[Number(button.dataset.index)])));
}

function list(title, values, formatter) {
  return `<section><h4 class="mb-2 font-semibold">${title}</h4>${values.length
    ? `<div class="space-y-1 rounded-md border p-3 text-sm">${values.map(formatter).join('')}</div>`
    : '<p class="rounded-md bg-muted p-3 text-sm text-muted-foreground">등록된 정보가 없습니다.</p>'}</section>`;
}

function showDetail(member) {
  byId('vr-member-detail-title').textContent = member.displayName;
  byId('vr-member-detail-subtitle').textContent = `${member.email || '연결된 이메일 없음'} · Meta 사용자 ID: ${member.metaUserId}`;
  byId('vr-member-detail-content').innerHTML = `<div class="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <div class="rounded-md bg-muted p-3"><small>최초 등록</small><p>${escapeHtml(formatDate(member.firstSeenAt))}</p></div>
    <div class="rounded-md bg-muted p-3"><small>최근 접속</small><p>${escapeHtml(formatDate(member.lastSeenAt))}</p></div>
    <div class="rounded-md bg-muted p-3"><small>플레이</small><p>${member.totalSessions}회 · ${formatDuration(member.totalPlaySeconds)}</p></div>
    <div class="rounded-md bg-muted p-3"><small>앱 / 기기</small><p>${escapeHtml(member.appVersion || '-')} · ${escapeHtml(member.deviceModel || '-')}</p></div>
  </div><div class="space-y-5">
    ${list('업적', member.achievements, (item) => `<p>${escapeHtml(item.name)} · ${item.isUnlocked ? '달성' : '진행 중'}</p>`)}
    ${list('리더보드', member.entries, (item) => `<p>${escapeHtml(item.name)} · ${escapeHtml(item.rank ?? '-')}위 · ${escapeHtml(item.score ?? '-')}점</p>`)}
    ${list(member.receiptsVerified ? '구매 내역 (Meta 검증)' : '앱 보고 구매 내역 (Meta S2S 미검증)', member.receipts, (item) => `<p>${escapeHtml(item.sku || item.name || '-')} · ${escapeHtml(formatDate(asDate(item.grantTime)))}</p>`)}
  </div>`;
  byId('vr-member-detail-modal').classList.remove('hidden');
  byId('vr-member-detail-modal').classList.add('flex');
}

function closeDetail() {
  byId('vr-member-detail-modal').classList.add('hidden');
  byId('vr-member-detail-modal').classList.remove('flex');
}

async function load() {
  const container = byId('vr-member-list');
  container.innerHTML = '<p class="py-10 text-center text-sm text-muted-foreground">VR 회원 정보를 불러오는 중...</p>';
  try {
    const [vrSnapshot, usersSnapshot] = await Promise.all([
      getDocs(collection(window.firebaseDB, 'vr_members')),
      getDocs(collection(window.firebaseDB, 'users')),
    ]);
    const usersByMetaId = new Map();
    const usersByAlias = new Map();
    usersByEmail = new Map();
    usersSnapshot.docs.forEach((userDoc) => {
      const data = userDoc.data();
      const linkedUser = { uid: userDoc.id, email: data.email || '', name: data.name || data.displayName || '' };
      if (linkedUser.email) usersByEmail.set(linkedUser.email.toLocaleLowerCase('ko-KR'), linkedUser);
      const alias = String(data.metaAlias || '').trim().toLocaleLowerCase('ko-KR');
      if (alias) {
        const candidates = usersByAlias.get(alias) || [];
        candidates.push(linkedUser);
        usersByAlias.set(alias, candidates);
      }
      if (data.metaUserId !== undefined && data.metaUserId !== null && String(data.metaUserId).trim()) {
        usersByMetaId.set(String(data.metaUserId).trim(), linkedUser);
      }
    });
    members = vrSnapshot.docs.map((doc) => {
      const data = doc.data();
      const metaUserId = String(data.metaUserId ?? doc.id);
      const aliasMatches = usersByAlias.get(String(data.displayName || data.metaAlias || '').trim().toLocaleLowerCase('ko-KR')) || [];
      // 과거 데이터의 ID가 서로 다른 경우에도 고유한 Meta alias가 일치하면 안전한 보조 연결로 사용
      const linkedUser = usersByMetaId.get(metaUserId) || (aliasMatches.length === 1 ? aliasMatches[0] : undefined);
      return normalize(doc.id, data, linkedUser);
    });
    loaded = true;
    updateSummary();
    render();
  } catch (error) {
    console.error('VR 회원 조회 실패:', error);
    container.innerHTML = `<p class="py-10 text-center text-sm text-red-600">조회 실패: ${escapeHtml(error.message)}</p>`;
  }
}

function init() {
  const tab = document.querySelector('[data-page="vr-members-section"]');
  if (!tab || !byId('vr-member-list')) return;
  tab.addEventListener('click', () => { if (!loaded) load(); });
  byId('refresh-vr-members-btn').addEventListener('click', load);
  ['vr-member-search-input', 'vr-member-status-filter', 'vr-member-sort-select'].forEach((id) => byId(id).addEventListener('input', () => loaded && render()));
  byId('close-vr-member-detail-btn').addEventListener('click', closeDetail);
  byId('vr-member-detail-modal').addEventListener('click', (event) => { if (event.target === event.currentTarget) closeDetail(); });
}

document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();

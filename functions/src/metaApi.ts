/**
 * metaApi.ts — Meta Graph API 유틸리티
 * TASK 03: Meta S2S API 호출 헬퍼
 *
 * 보안: App Secret은 환경변수(Firebase Secret)에서만 읽음
 */

// node-fetch (ESM 호환 처리)
const fetch = (...args: Parameters<typeof import('node-fetch').default>) =>
  import('node-fetch').then(({ default: f }) => f(...args));

// ── 타입 정의 ──────────────────────────────────────────────────────────────

export interface Purchase {
  id: string;
  grant_time: number;
  expiration_time: number | null;
  item: { sku: string; name: string };
}

export interface OAuthResult {
  oauth_token: string;
  refresh_code: string;
}

export interface MetaUser {
  id: string;
  alias?: string;
}

// ── S2S 토큰 ───────────────────────────────────────────────────────────────

/**
 * Meta S2S base access token 생성
 * 형식: OC|{APP_ID}|{APP_SECRET}
 */
export function getS2SToken(appId: string, appSecret: string): string {
  return `OC|${appId}|${appSecret}`;
}

// ── viewer_purchases (페이지네이션 포함) ────────────────────────────────────

/**
 * Meta S2S API: 사용자의 모든 구매 아이템 조회
 */
export async function fetchAllPurchases(
  appId: string,
  appSecret: string,
  metaUserId: string
): Promise<Purchase[]> {
  const s2sToken = getS2SToken(appId, appSecret);
  const purchases: Purchase[] = [];
  let cursor: string | null = null;

  do {
    const url = new URL(`https://graph.oculus.com/${appId}/viewer_purchases`);
    url.searchParams.set('access_token', s2sToken);
    url.searchParams.set('user_id', metaUserId);
    url.searchParams.set('fields', 'id,grant_time,expiration_time,item{sku,name}');
    url.searchParams.set('limit', '50');
    if (cursor) url.searchParams.set('after', cursor);

    const res = await fetch(url.toString());
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Meta API error ${res.status}: ${text}`);
    }

    const json = await res.json() as {
      data: Purchase[];
      paging?: { cursors?: { after?: string }; next?: string };
    };

    purchases.push(...json.data);
    cursor = json.paging?.cursors?.after ?? null;
    if (!json.paging?.next) cursor = null; // 마지막 페이지
  } while (cursor);

  return purchases;
}

// ── OAuth 코드 교환 ─────────────────────────────────────────────────────────

/**
 * Meta OAuth 코드를 oauth_token으로 교환
 */
export async function exchangeCode(
  appId: string,
  appSecret: string,
  code: string,
  orgScopedId: string
): Promise<OAuthResult> {
  const s2sToken = getS2SToken(appId, appSecret);
  const url = new URL('https://graph.oculus.com/sso_authorize_code');
  url.searchParams.set('code', code);
  url.searchParams.set('access_token', s2sToken);
  url.searchParams.set('org_scoped_id', orgScopedId);

  const res = await fetch(url.toString(), {
    method: 'POST',
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`OAuth 교환 실패 ${res.status}: ${text}`);
  }

  return res.json() as Promise<OAuthResult>;
}

// ── Meta User 정보 조회 ─────────────────────────────────────────────────────

/**
 * Meta User 정보 조회 (alias 등)
 */
export async function fetchMetaUser(oauthToken: string): Promise<MetaUser> {
  const url = new URL('https://graph.oculus.com/me');
  url.searchParams.set('access_token', oauthToken);
  url.searchParams.set('fields', 'id,alias');

  const res = await fetch(url.toString());
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Meta User 조회 실패 ${res.status}: ${text}`);
  }

  return res.json() as Promise<MetaUser>;
}

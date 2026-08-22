"use strict";
/**
 * metaApi.ts — Meta Graph API 유틸리티
 * TASK 03: Meta S2S API 호출 헬퍼
 *
 * 보안: App Secret은 환경변수(Firebase Secret)에서만 읽음
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.getS2SToken = getS2SToken;
exports.fetchAllPurchases = fetchAllPurchases;
exports.exchangeCode = exchangeCode;
exports.fetchMetaUser = fetchMetaUser;
// node-fetch (ESM 호환 처리)
const fetch = (...args) => Promise.resolve().then(() => __importStar(require('node-fetch'))).then(({ default: f }) => f(...args));
// ── S2S 토큰 ───────────────────────────────────────────────────────────────
/**
 * Meta S2S base access token 생성
 * 형식: OC|{APP_ID}|{APP_SECRET}
 */
function getS2SToken(appId, appSecret) {
    return `OC|${appId}|${appSecret}`;
}
// ── viewer_purchases (페이지네이션 포함) ────────────────────────────────────
/**
 * Meta S2S API: 사용자의 모든 구매 아이템 조회
 */
async function fetchAllPurchases(appId, appSecret, metaUserId) {
    const s2sToken = getS2SToken(appId, appSecret);
    const purchases = [];
    let cursor = null;
    do {
        const url = new URL(`https://graph.oculus.com/${appId}/viewer_purchases`);
        url.searchParams.set('access_token', s2sToken);
        url.searchParams.set('user_id', metaUserId);
        url.searchParams.set('fields', 'id,grant_time,expiration_time,item{sku,name}');
        url.searchParams.set('limit', '50');
        if (cursor)
            url.searchParams.set('after', cursor);
        const res = await fetch(url.toString());
        if (!res.ok) {
            const text = await res.text();
            throw new Error(`Meta API error ${res.status}: ${text}`);
        }
        const json = await res.json();
        purchases.push(...json.data);
        cursor = json.paging?.cursors?.after ?? null;
        if (!json.paging?.next)
            cursor = null; // 마지막 페이지
    } while (cursor);
    return purchases;
}
// ── OAuth 코드 교환 ─────────────────────────────────────────────────────────
/**
 * Meta OAuth 코드를 oauth_token으로 교환
 */
async function exchangeCode(appId, appSecret, code, orgScopedId) {
    const s2sToken = getS2SToken(appId, appSecret);
    const res = await fetch('https://graph.oculus.com/sso_authorize_code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            code,
            access_token: s2sToken,
            org_scoped_id: orgScopedId,
        }),
    });
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`OAuth 교환 실패 ${res.status}: ${text}`);
    }
    return res.json();
}
// ── Meta User 정보 조회 ─────────────────────────────────────────────────────
/**
 * Meta User 정보 조회 (alias 등)
 */
async function fetchMetaUser(oauthToken) {
    const url = new URL('https://graph.oculus.com/me');
    url.searchParams.set('access_token', oauthToken);
    url.searchParams.set('fields', 'id,alias');
    const res = await fetch(url.toString());
    if (!res.ok) {
        const text = await res.text();
        throw new Error(`Meta User 조회 실패 ${res.status}: ${text}`);
    }
    return res.json();
}
//# sourceMappingURL=metaApi.js.map
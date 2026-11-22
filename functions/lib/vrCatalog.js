"use strict";
/**
 * vrCatalog.ts — StepMaster Quest 콘텐츠 카탈로그 (서버 기준)
 *
 * 기준: Meta Quest 프로젝트 `Additional/files/settings.json` (packages) + I2 Localization 표시 이름.
 * - 연습 기록 대상 26개 / Contest 기록 대상 13개 (Quest `ProgressTrackingCatalog`와 동일)
 * - 콘텐츠의 DLC SKU = "level_" + 소문자 contentId
 * - 패키지 SKU(bundleSku)를 사면 패키지 안의 모든 DLC를 쓸 수 있다
 * settings.json의 패키지/콘텐츠가 바뀌면 이 파일도 함께 바꾼다.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.CATALOG_COUNTS = exports.VR_PACKAGES = void 0;
exports.findContent = findContent;
exports.purchasableSkus = purchasableSkus;
function content(id, ko, en, opts) {
    return {
        id,
        dlcSku: `level_${id.toLowerCase()}`,
        free: opts.free === true,
        practice: true,
        contest: opts.contest,
        name: { ko, en },
    };
}
exports.VR_PACKAGES = [
    {
        packageTag: 'tk_wt_basic',
        bundleSku: 'TaegekPoomsaeBundlePackage',
        name: { ko: 'WT 일반품새', en: 'WT Color Belt Poomsae' },
        contents: [
            content('Tk_01', '태극 1장', 'Taegeuk 1', { free: true, contest: true }),
            content('Tk_02', '태극 2장', 'Taegeuk 2', { contest: true }),
            content('Tk_03', '태극 3장', 'Taegeuk 3', { contest: true }),
            content('Tk_04', '태극 4장', 'Taegeuk 4', { contest: true }),
            content('Tk_05', '태극 5장', 'Taegeuk 5', { contest: true }),
            content('Tk_06', '태극 6장', 'Taegeuk 6', { contest: true }),
            content('Tk_07', '태극 7장', 'Taegeuk 7', { contest: true }),
            content('Tk_08', '태극 8장', 'Taegeuk 8', { contest: true }),
        ],
    },
    {
        packageTag: 'tc_basic',
        bundleSku: 'TaichiFormBundle',
        name: { ko: '태극권', en: 'Tai Chi' },
        contents: [
            content('Tc_TKKK', '태극기공 18식', 'Taichi Qigong 18 Form', { free: true, contest: false }),
            content('Tc_08', '태극권 8식', 'Taichi 8 Form', { contest: false }),
            content('Tc_16', '태극권 16식', 'Taichi 16 Form', { contest: false }),
            content('Tc_24', '태극권 24식', 'Taichi 24 Form', { contest: false }),
        ],
    },
    {
        packageTag: 'yg_hatha_posture',
        bundleSku: 'Yoga_Sequences_Bundle',
        name: { ko: '요가', en: 'Yoga' },
        contents: [
            content('Yoga01_01', '바른 자세를 위한 동작', 'Postural Alignment Flow', { contest: false }),
            content('Yoga01_02', '골반 교정을 위한 동작', 'Pelvic Alignment Yoga Series', { contest: false }),
            content('Yoga01_03', '날씬한 다리를 위한 동작', 'Yoga Flow for Slim & Toned Legs', { contest: false }),
            content('Yoga01_04', '건강한 허리를 위한 루틴', 'Sequence for a Healthy Back', { contest: false }),
            content('Yoga01_05', '신체 활력을 향상시키는 루틴', 'Yoga Flow for Energy & Vitality', { contest: false }),
            content('Yoga01_06', '피로 회복을 위한 루틴', 'Sequence for Recovery & Deep Relaxation', { contest: false }),
            content('Yoga01_07', '체지방 연소 & 체중 감량 루틴', 'Fat-Burning & Weight Loss Flow', { contest: false }),
            content('Yoga01_08', '체중 감량 집중 코어 & 하체 버닝', 'Weight Loss Focus: Core & Lower Body Burn', { contest: false }),
            content('Yoga01_09', '하체 근력 & 데스크 워커 코어 정렬', 'Lower Body Strength & Alignment for Desk Workers', { contest: false }),
        ],
    },
    {
        packageTag: 'sd_street_dance',
        bundleSku: 'DanceBundlePackage',
        name: { ko: '스트리트 댄스', en: 'Street Dance' },
        contents: [
            content('Sd_New_Jack_Swing', '뉴 잭 스윙', 'New Jack Swing', { contest: true }),
            content('Sd_House', '하우스', 'House Dance', { contest: true }),
            content('Sd_HipHop', '힙합', 'Hip Hop Dance', { contest: true }),
            content('Sd_Streetfootwork', '스트리트 풋워크', 'Street Footwork', { contest: true }),
            content('Sd_HipHop_Groove', '힙합 그루브', 'HipHop Groove', { contest: true }),
        ],
    },
];
const CONTENT_INDEX = new Map();
for (const pkg of exports.VR_PACKAGES) {
    for (const c of pkg.contents)
        CONTENT_INDEX.set(c.id, { pkg, content: c });
}
function findContent(contentId) {
    return CONTENT_INDEX.get(contentId);
}
/** 구매 확인 대상 SKU: 패키지 4개 + 유료 DLC 24개 (무료 콘텐츠 제외). */
function purchasableSkus() {
    const skus = [];
    for (const pkg of exports.VR_PACKAGES) {
        skus.push(pkg.bundleSku);
        for (const c of pkg.contents)
            if (!c.free)
                skus.push(c.dlcSku);
    }
    return skus;
}
exports.CATALOG_COUNTS = {
    practice: exports.VR_PACKAGES.reduce((n, p) => n + p.contents.filter((c) => c.practice).length, 0),
    contest: exports.VR_PACKAGES.reduce((n, p) => n + p.contents.filter((c) => c.contest).length, 0),
    paidDlc: exports.VR_PACKAGES.reduce((n, p) => n + p.contents.filter((c) => !c.free).length, 0),
};
//# sourceMappingURL=vrCatalog.js.map
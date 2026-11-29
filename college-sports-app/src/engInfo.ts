import type { School } from './types';

// Structured view of a school's researched englishReq note (free text, Japanese).
// All figures are pulled from that text, so they are a guide, not an official value: schools with several
// programs/conditions list the first (direct-admission) figures here and the full note stays on the detail screen.

export type EngInfo = {
  /** first (direct-admission) minimums found in the note; strings so "新4.0" / "3.5" keep their form */
  toefl?: string; toeflNew?: boolean; ielts?: string; det?: number;
  /** Duolingo English Test: true = accepted, false = stated as not accepted, null = no information */
  detOk: boolean | null;
  /** text says the school has / routes to an ESL or English pathway program */
  esl: boolean;
  /** sentences/brackets of the note that talk about ESL, pathway, conditional admission or waivers (Japanese) */
  eslClauses: string[];
  /** the note says tests are optional / recommended only / not set */
  optional: boolean; noMinimum: boolean;
  /** nothing usable: no official info found */
  unknown: boolean;
};

const ESL_RE = /ESL|英語プログラム|英語パスウェイ|パスウェイ|英語集中|集中英語|条件付き|免除|併修|配置試験|ブリッジ|語学/;
const DET_UNSURE = /(?:Duolingo|DET)[^。]{0,8}(?:未確認|要確認)/;
const DET_NO = /(?:Duolingo|DET)[^/。、]{0,6}(?:不可|受け付けない|認めない|不受理|は不可)|(?:Duolingo|DET)は不可/;
// where the direct-admission figures start when the note first lists a lower/pathway tier
const MAIN_MARK = /(?:直接入学|通常入学|フル入学|学位プログラム|学位課程|学部)[^。]{0,4}[::は]|学位プログラムは/;

const cache = new WeakMap<School, EngInfo>();

export function engInfo(sc: School): EngInfo {
  const hit = cache.get(sc);
  if (hit) return hit;
  const t = sc.englishReq ?? '';
  const m = MAIN_MARK.exec(t);
  // "最低:..." style notes list the pathway minimum first and the degree standard after the marker
  const sliced = !!m && /最低[::]|パスウェイ|条件付き/.test(t.slice(0, m.index + 1));
  const main = sliced ? t.slice(m!.index) : t;
  const find = (re: RegExp) => main.match(re) ?? (sliced ? null : t.match(re));
  const tm = find(/(?:TOEFL\s*(?:iBT)?|iBT)\s*(新(?:スケール|形式)\s*)?([\d.]{1,4})/);
  const im = find(/IELTS\s*([\d.]{1,3})/);
  const dm = find(/(?:Duolingo|DET)\s*(?:English Test)?\s*(\d{2,3})/);
  const clean = (v?: string) => (v && /\d/.test(v) ? v.replace(/\.$/, '') : undefined);
  const mentionsDet = /Duolingo|DET/.test(t);
  const detNo = DET_NO.test(t);
  const clauses: string[] = [];
  for (const sent of t.split('。')) {
    if (!sent) continue;
    // split a sentence into its bracketed parts and the rest, keep the pieces that mention ESL-type routes
    for (const part of sent.split(/[()()]/)) {
      const p = part.trim();
      if (p && ESL_RE.test(p) && !clauses.includes(p)) clauses.push(p);
    }
  }
  const info: EngInfo = {
    toefl: clean(tm?.[2]), toeflNew: !!tm?.[1], ielts: clean(im?.[1]),
    det: dm ? +dm[1] : undefined,
    detOk: detNo ? false : dm ? true : mentionsDet && !DET_UNSURE.test(t) ? true : null,
    esl: clauses.length > 0,
    eslClauses: clauses,
    optional: /任意|必須ではない|推奨/.test(t),
    noMinimum: /最低点の設定なし|最低点なし|最低点の設定はなし/.test(t),
    unknown: !t || /公式情報(?:が見つからず|なし)|記載なし|情報が見つからず/.test(t) && !/TOEFL\s*(?:iBT)?\s*\d|IELTS\s*\d/.test(t),
  };
  cache.set(sc, info);
  return info;
}

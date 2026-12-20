import zara from './zara.json';
import type { Walk } from './routes';

export type ZaraGroup = 'meal' | 'sweet' | 'cafe' | 'bar' | 'shop' | 'culture';

export const ZARA_GROUPS: { id: ZaraGroup; label: string; glyph: string }[] = [
  { id: 'meal', label: '吃饭', glyph: '餐' },
  { id: 'sweet', label: '甜点面包', glyph: '点' },
  { id: 'cafe', label: '咖啡', glyph: '咖' },
  { id: 'bar', label: '酒吧', glyph: '酒' },
  { id: 'shop', label: '逛街', glyph: '逛' },
  { id: 'culture', label: '艺文景点', glyph: '艺' },
];

export type ZaraSpot = {
  name: string;
  /** 中文名，英文品牌名或拿不准的店名为 null */
  nameZh: string | null;
  group: ZaraGroup;
  /** Zara 清单里的分类，已译成中文 */
  category: string;
  lat: number;
  lng: number;
  rating: number | null;
  reviews: number | null;
  /** Zara 首推（“The places I send every friend to first”） */
  featured: boolean;
  /** Zara 本人的短评，多数店没有 */
  note: string | null;
  /** Google 地图上的英文简介 */
  summary: string | null;
  summaryZh: string | null;
  /** 带 hl=en，Google 地图以英文界面打开 */
  url: string;
  /** 离步行路线的直线距离（米） */
  distance: number;
};

/** 摘自 zaraintokyo.com，只保留离路线 400 米以内的店，见 scripts/zara_match.py */
export const ZARA = zara as Record<Walk['id'], ZaraSpot[]>;

export function zaraGroupOf(group: ZaraGroup) {
  return ZARA_GROUPS.find((g) => g.id === group)!;
}

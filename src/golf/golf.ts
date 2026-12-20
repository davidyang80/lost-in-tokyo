import data from './golf.json';
import type { TripAccess } from '../trips/trips';

export type GolfKind = 'course' | 'range';

export const GOLF_KINDS: { id: GolfKind; label: string; glyph: string; color: string }[] = [
  { id: 'course', label: '球场', glyph: '球', color: '#1e8449' },
  { id: 'range', label: '练习场', glyph: '练', color: '#d35400' },
];

export type Golf = {
  id: string;
  kind: GolfKind;
  name: string;
  nameJa: string;
  area: string;
  lat: number;
  lng: number;
  tagline: string;
  /** 球场为洞数、码数、标准杆；练习场为层数和打位 */
  holes: string;
  access: TripAccess[];
  /** 非会员怎么订 */
  booking: string;
  /** 1 月平日、周末的大致价格 */
  fee: string;
  rental: string;
  january: string;
  tips: string;
  sources: string[];
  /** 未能核实的信息，空字符串表示都已核实 */
  uncertain: string;
};

/** 内容由研究整理，见 research/golf.json */
export const GOLF = data as Golf[];

export function golfKindOf(kind: GolfKind) {
  return GOLF_KINDS.find((k) => k.id === kind)!;
}

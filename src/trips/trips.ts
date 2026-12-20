import data from './trips.json';
import type { FoodKind } from '../walks/routes';

export type TripAccess = { from: string; how: string; time: string; fare: string };
export type TripStop = { name: string; lat: number; lng: number; note: string };
export type TripFood = TripStop & { kind: FoodKind };

export type Trip = {
  id: string;
  title: string;
  area: string;
  theme: string;
  lat: number;
  lng: number;
  tagline: string;
  access: TripAccess[];
  bestFor: string;
  /** 2027 年 1 月需要留意的事 */
  january: string;
  plan: { time: string; text: string }[];
  stops: TripStop[];
  food: TripFood[];
  tips: string;
  sources: string[];
  /** 未能核实的信息，空字符串表示都已核实 */
  uncertain: string;
};

/** 东京站，一日游的出发点 */
export const TOKYO_STATION: [number, number] = [139.7671, 35.6812];

const PALETTE = [
  '#c0392b', '#d35400', '#b7950b', '#1e8449', '#117a65', '#1f618d',
  '#6c3483', '#a93271', '#34495e', '#7d6608', '#2e86c1', '#884ea0',
  '#ca6f1e', '#196f3d', '#922b21',
];

/** 内容由研究整理，见 research/daytrips.json */
export const TRIPS = data as Trip[];

export function tripColor(i: number) {
  return PALETTE[i % PALETTE.length];
}

import { setWorkerUrl, type Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

export const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

/** 只允许看日本：从与那国岛到北海道、小笠原，地图拖不出这个范围 */
export const JAPAN_BOUNDS: [[number, number], [number, number]] = [
  [121.5, 23.5],
  [148.5, 46],
];
export const JAPAN_MIN_ZOOM = 4;

/** MapLibre 默认按自身模块位置查找 worker，打包后路径会失效 */
setWorkerUrl(maplibreWorkerUrl);

export function localizeLabels(map: MapLibreMap) {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== 'symbol') continue;
    const field = map.getLayoutProperty(layer.id, 'text-field');
    if (field && JSON.stringify(field).includes('name')) {
      map.setLayoutProperty(layer.id, 'text-field', [
        'coalesce',
        ['get', 'name:zh-Hans'],
        ['get', 'name:zh'],
        ['get', 'name'],
      ]);
    }
  }
}

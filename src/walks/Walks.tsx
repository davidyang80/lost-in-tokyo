import {
  LngLatBounds,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  Popup,
  type ExpressionSpecification,
} from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import ModeTabs from '../ModeTabs';
import { JAPAN_BOUNDS, JAPAN_MIN_ZOOM, MAP_STYLE, localizeLabels } from '../map/setup';
import { badge, escapeHtml, mapPadding } from '../map/ui';
import {
  FOOD_KINDS,
  MUSEUM_KINDS,
  WALKS,
  WALK_PATHS,
  type FoodKind,
  type MuseumKind,
  type Walk,
} from './routes';
import { ZARA, ZARA_GROUPS, zaraGroupOf, type ZaraGroup, type ZaraSpot } from './zara';
import './walks.css';

type Focus = { type: 'stop' | 'food' | 'museum' | 'zara'; i: number };
type FoodFilter = FoodKind | 'all';
type ZaraFilter = ZaraGroup | 'all' | 'none';

const TOKYO_CENTER: [number, number] = [139.745, 35.69];

function kindOf(kind: FoodKind) {
  return FOOD_KINDS.find((k) => k.id === kind)!;
}

function museumKindOf(kind: MuseumKind) {
  return MUSEUM_KINDS.find((k) => k.id === kind)!;
}

function walkFromHash(hash: string) {
  const id = hash.match(/^#\/walks\/(\w+)/)?.[1];
  return WALKS.find((w) => w.id === id) ?? null;
}

function zaraMeta(spot: ZaraSpot) {
  const parts = [spot.category];
  if (spot.rating) parts.push(`Google ${spot.rating}（${spot.reviews ?? 0}）`);
  parts.push(`离路线约 ${Math.max(50, Math.round(spot.distance / 50) * 50)} 米`);
  return parts.join(' · ');
}

function km(meters: number) {
  return `${(meters / 1000).toFixed(1)} 公里`;
}

function routeBounds(walk: Walk) {
  const bounds = new LngLatBounds();
  for (const p of WALK_PATHS[walk.id].path) bounds.extend(p);
  for (const f of walk.food) bounds.extend([f.lng, f.lat]);
  for (const m of walk.museums) bounds.extend([m.lng, m.lat]);
  return bounds;
}

function allBounds() {
  const bounds = new LngLatBounds();
  for (const w of WALKS) bounds.extend(routeBounds(w));
  return bounds;
}

const LINES_GEOJSON: FeatureCollection = {
  type: 'FeatureCollection',
  features: WALKS.map((w) => ({
    type: 'Feature',
    properties: { id: w.id, color: w.color },
    geometry: { type: 'LineString', coordinates: WALK_PATHS[w.id].path },
  })),
};

export default function Walks() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const foodMarkersRef = useRef<Marker[]>([]);
  const museumMarkersRef = useRef<Marker[]>([]);
  const zaraMarkersRef = useRef<Marker[]>([]);
  const popupRef = useRef<Popup | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selected, setSelected] = useState<Walk | null>(() => walkFromHash(location.hash));
  const [focus, setFocus] = useState<Focus | null>(null);
  const [foodFilter, setFoodFilter] = useState<FoodFilter>('all');
  const [zaraFilter, setZaraFilter] = useState<ZaraFilter>('all');

  function select(walk: Walk | null) {
    setSelected(walk);
    setFocus(null);
    history.replaceState(null, '', walk ? `#/walks/${walk.id}` : '#/walks');
  }

  const onLineClick = useEffectEvent((id: string) => {
    select(WALKS.find((w) => w.id === id) ?? null);
  });

  useEffect(() => {
    const map = new MapLibreMap({
      container: containerRef.current!,
      style: MAP_STYLE,
      center: TOKYO_CENTER,
      zoom: 11.5,
      minZoom: JAPAN_MIN_ZOOM,
      maxBounds: JAPAN_BOUNDS,
      renderWorldCopies: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('style.load', () => {
      localizeLabels(map);
      map.addSource('walks', { type: 'geojson', data: LINES_GEOJSON });
      map.addLayer({
        id: 'walk-casing',
        type: 'line',
        source: 'walks',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#fff', 'line-width': 8, 'line-opacity': 0.9 },
      });
      map.addLayer({
        id: 'walk-lines',
        type: 'line',
        source: 'walks',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 4.5 },
      });
      map.on('click', 'walk-lines', (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (typeof id === 'string') onLineClick(id);
      });
      map.on('mouseenter', 'walk-lines', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'walk-lines', () => (map.getCanvas().style.cursor = ''));
      setMapReady(true);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    const highlight = (on: number, off: number): ExpressionSpecification | number =>
      selected ? ['case', ['==', ['get', 'id'], selected.id], on, off] : on;
    map.setPaintProperty('walk-lines', 'line-opacity', highlight(1, 0.2));
    map.setPaintProperty('walk-casing', 'line-opacity', highlight(0.9, 0));
    map.setPaintProperty('walk-lines', 'line-width', highlight(5.5, 3));

    for (const m of markersRef.current) m.remove();
    popupRef.current?.remove();

    if (selected) {
      markersRef.current = selected.stops.map((stop, i) => {
        const el = badge('walk-stop', String(i + 1), selected.color);
        el.title = stop.name;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          setFocus({ type: 'stop', i });
        });
        return new Marker({ element: el }).setLngLat([stop.lng, stop.lat]).addTo(map);
      });
      map.fitBounds(routeBounds(selected), { padding: mapPadding(60), maxZoom: 16, duration: 900 });
    } else {
      markersRef.current = WALKS.map((walk, i) => {
        const el = badge('walk-start', String(i + 1), walk.color);
        el.title = walk.title;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          select(walk);
        });
        const first = walk.stops[0];
        return new Marker({ element: el }).setLngLat([first.lng, first.lat]).addTo(map);
      });
      map.fitBounds(allBounds(), { padding: mapPadding(40), duration: 900 });
    }
  }, [selected, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    for (const m of foodMarkersRef.current) m.remove();
    foodMarkersRef.current = [];
    if (!map || !mapReady || !selected) return;
    selected.food.forEach((spot, i) => {
      if (foodFilter !== 'all' && spot.kind !== foodFilter) return;
      const el = badge(`walk-food ${spot.kind}`, kindOf(spot.kind).glyph, selected.color);
      el.title = spot.name;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setFocus({ type: 'food', i });
      });
      foodMarkersRef.current.push(
        new Marker({ element: el }).setLngLat([spot.lng, spot.lat]).addTo(map),
      );
    });
  }, [selected, foodFilter, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    for (const m of museumMarkersRef.current) m.remove();
    museumMarkersRef.current = [];
    if (!map || !mapReady || !selected) return;
    museumMarkersRef.current = selected.museums.map((spot, i) => {
      const el = badge(`walk-museum ${spot.kind}`, museumKindOf(spot.kind).glyph, selected.color);
      el.title = spot.name;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setFocus({ type: 'museum', i });
      });
      return new Marker({ element: el }).setLngLat([spot.lng, spot.lat]).addTo(map);
    });
  }, [selected, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    for (const m of zaraMarkersRef.current) m.remove();
    zaraMarkersRef.current = [];
    if (!map || !mapReady || !selected || zaraFilter === 'none') return;
    ZARA[selected.id].forEach((spot, i) => {
      if (zaraFilter !== 'all' && spot.group !== zaraFilter) return;
      const el = badge(
        `walk-zara${spot.featured ? ' featured' : ''}`,
        zaraGroupOf(spot.group).glyph,
        selected.color,
      );
      el.title = `${spot.name}（Zara 推荐）`;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setFocus({ type: 'zara', i });
      });
      zaraMarkersRef.current.push(
        new Marker({ element: el }).setLngLat([spot.lng, spot.lat]).addTo(map),
      );
    });
  }, [selected, zaraFilter, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    popupRef.current?.remove();
    if (!map || !selected || !focus) return;
    let place: { name: string; lat: number; lng: number; note: string };
    let heading: string;
    if (focus.type === 'stop') {
      place = selected.stops[focus.i];
      heading = `${focus.i + 1}. ${place.name}`;
    } else if (focus.type === 'zara') {
      const spot = ZARA[selected.id][focus.i];
      const lines = [spot.note && `Zara：${spot.note}`, spot.summaryZh, zaraMeta(spot)]
        .filter((s): s is string => !!s)
        .map(escapeHtml);
      if (spot.summary) lines.push(`<span class="walk-popup-en">${escapeHtml(spot.summary)}</span>`);
      lines.push(`<a href="${escapeHtml(spot.url)}" target="_blank" rel="noreferrer">在 Google 地图打开（英文界面）</a>`);
      place = { ...spot, note: lines.join('<br>') };
      const zh = spot.nameZh ? `<span class="walk-popup-zh">${escapeHtml(spot.nameZh)}</span>` : '';
      heading = `${escapeHtml(spot.name)}<span class="walk-popup-kind">Zara${spot.featured ? ' 首推' : ''}</span>${zh}`;
    } else {
      const spot = focus.type === 'food' ? selected.food[focus.i] : selected.museums[focus.i];
      const label =
        spot.kind === 'museum' || spot.kind === 'art'
          ? museumKindOf(spot.kind).label
          : kindOf(spot.kind).label;
      place = spot;
      heading = `${spot.name}<span class="walk-popup-kind">${label}</span>`;
    }
    popupRef.current = new Popup({ offset: 18, closeButton: false, maxWidth: '260px' })
      .setLngLat([place.lng, place.lat])
      .setHTML(`<strong>${heading}</strong><p>${place.note}</p>`)
      .addTo(map);
    const p = mapPadding(0);
    map.easeTo({
      center: [place.lng, place.lat],
      offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2],
      duration: 600,
    });
    document
      .getElementById(`walk-${focus.type}-${focus.i}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [focus, selected]);

  return (
    <div className="walks">
      <div ref={containerRef} className="walks-map" />

      <aside className="walks-panel">
        <header className="walks-head">
          <div>
            <h1>迷失东京</h1>
            <p>{WALKS.length} 条步行路线 · 按 2027 年 1 月整理</p>
            <ModeTabs active="walks" />
          </div>
        </header>

        {selected ? (
          <RouteDetail
            walk={selected}
            focus={focus}
            foodFilter={foodFilter}
            zaraFilter={zaraFilter}
            onBack={() => select(null)}
            onFocus={setFocus}
            onFoodFilter={setFoodFilter}
            onZaraFilter={setZaraFilter}
          />
        ) : (
          <ol className="walks-list">
            {WALKS.map((walk, i) => (
              <li key={walk.id}>
                <button
                  className="walk-card"
                  style={{ ['--walk-color' as string]: walk.color }}
                  onClick={() => select(walk)}
                >
                  <span className="walk-num">{i + 1}</span>
                  <span className="walk-card-body">
                    <span className="walk-card-title">{walk.title}</span>
                    <span className="walk-card-theme">{walk.theme}</span>
                    <span className="walk-card-meta">
                      步行 {km(WALK_PATHS[walk.id].distance)} · {walk.duration}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}

        <footer className="walks-foot">
          线路为站点间的步行导航路径，仅作示意；营业时间和活动日期请以官方最新公布为准。
        </footer>
      </aside>
    </div>
  );
}

function RouteDetail({
  walk,
  focus,
  foodFilter,
  zaraFilter,
  onBack,
  onFocus,
  onFoodFilter,
  onZaraFilter,
}: {
  walk: Walk;
  focus: Focus | null;
  foodFilter: FoodFilter;
  zaraFilter: ZaraFilter;
  onBack: () => void;
  onFocus: (f: Focus) => void;
  onFoodFilter: (f: FoodFilter) => void;
  onZaraFilter: (f: ZaraFilter) => void;
}) {
  const zara = ZARA[walk.id];
  const zaraFilters: { id: ZaraFilter; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: zara.length },
    ...ZARA_GROUPS.map((g) => ({
      id: g.id,
      label: g.label,
      count: zara.filter((s) => s.group === g.id).length,
    })),
    { id: 'none', label: '地图上隐藏', count: -1 },
  ];
  const path = WALK_PATHS[walk.id];
  const isFocused = (type: Focus['type'], i: number) => focus?.type === type && focus.i === i;
  const filters: { id: FoodFilter; label: string; count: number }[] = [
    { id: 'all', label: '全部', count: walk.food.length },
    ...FOOD_KINDS.map((k) => ({
      id: k.id,
      label: k.label,
      count: walk.food.filter((f) => f.kind === k.id).length,
    })),
  ];
  return (
    <div className="walk-detail" style={{ ['--walk-color' as string]: walk.color }}>
      <button className="walk-back" onClick={onBack}>
        ← 全部路线
      </button>
      <h2>{walk.title}</h2>
      <p className="walk-tagline">{walk.tagline}</p>

      <dl className="walk-facts">
        <div>
          <dt>步行距离</dt>
          <dd>{km(path.distance)}</dd>
        </div>
        <div>
          <dt>建议时长</dt>
          <dd>{walk.duration}</dd>
        </div>
        <div className="wide">
          <dt>最佳时段</dt>
          <dd>{walk.bestTime}</dd>
        </div>
      </dl>

      <p className="walk-january">
        <strong>1 月提示</strong>
        {walk.january}
      </p>

      <ol className="walk-stops">
        {walk.stops.map((stop, i) => (
          <li key={stop.name} id={`walk-stop-${i}`}>
            <button
              className={isFocused('stop', i) ? 'active' : ''}
              onClick={() => onFocus({ type: 'stop', i })}
            >
              <span className="walk-num">{i + 1}</span>
              <span>
                <strong>{stop.name}</strong>
                <span className="walk-stop-note">{stop.note}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>

      <section className="walk-food-section">
        <h3>沿线吃喝</h3>
        <div className="walk-food-filters">
          {filters
            .filter((f) => f.count > 0)
            .map((f) => (
              <button
                key={f.id}
                className={foodFilter === f.id ? 'active' : ''}
                onClick={() => onFoodFilter(f.id)}
              >
                {f.label} {f.count}
              </button>
            ))}
        </div>
        <ul className="walk-food-list">
          {walk.food.map((spot, i) =>
            foodFilter !== 'all' && spot.kind !== foodFilter ? null : (
              <li key={spot.name} id={`walk-food-${i}`}>
                <button
                  className={isFocused('food', i) ? 'active' : ''}
                  onClick={() => onFocus({ type: 'food', i })}
                >
                  <span className={`walk-food-glyph ${spot.kind}`}>{kindOf(spot.kind).glyph}</span>
                  <span>
                    <strong>{spot.name}</strong>
                    <span className="walk-stop-note">{spot.note}</span>
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      </section>

      {walk.museums.length > 0 && (
        <section className="walk-food-section">
          <h3>博物馆 · 美术馆</h3>
          <ul className="walk-food-list">
            {walk.museums.map((spot, i) => (
              <li key={spot.name} id={`walk-museum-${i}`}>
                <button
                  className={isFocused('museum', i) ? 'active' : ''}
                  onClick={() => onFocus({ type: 'museum', i })}
                >
                  <span className={`walk-food-glyph ${spot.kind}`}>
                    {museumKindOf(spot.kind).glyph}
                  </span>
                  <span>
                    <strong>{spot.name}</strong>
                    <span className="walk-stop-note">{spot.note}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {zara.length > 0 && (
        <section className="walk-food-section">
          <h3>
            Zara 推荐
            <a
              className="walk-zara-source"
              href="https://zaraintokyo.com/"
              target="_blank"
              rel="noreferrer"
            >
              Zara's Tokyo List
            </a>
          </h3>
          <p className="walk-zara-intro">住在东京的 Zara 多年整理的私房清单，这里只列离路线 400 米以内的。</p>
          <div className="walk-food-filters">
            {zaraFilters
              .filter((f) => f.count !== 0)
              .map((f) => (
                <button
                  key={f.id}
                  className={zaraFilter === f.id ? 'active' : ''}
                  onClick={() => onZaraFilter(f.id)}
                >
                  {f.label}
                  {f.count > 0 && ` ${f.count}`}
                </button>
              ))}
          </div>
          <ul className="walk-food-list">
            {zara.map((spot, i) =>
              zaraFilter !== 'all' && zaraFilter !== 'none' && spot.group !== zaraFilter ? null : (
                <li key={spot.url} id={`walk-zara-${i}`}>
                  <button
                    className={isFocused('zara', i) ? 'active' : ''}
                    onClick={() => onFocus({ type: 'zara', i })}
                  >
                    <span className={`walk-food-glyph zara${spot.featured ? ' featured' : ''}`}>
                      {zaraGroupOf(spot.group).glyph}
                    </span>
                    <span>
                      <strong>
                        {spot.name}
                        {spot.featured && <span className="walk-zara-pick">首推</span>}
                      </strong>
                      {spot.nameZh && <span className="walk-zara-zh">{spot.nameZh}</span>}
                      {spot.note && <span className="walk-stop-note">Zara：{spot.note}</span>}
                      {spot.summaryZh && <span className="walk-stop-note">{spot.summaryZh}</span>}
                      <span className="walk-stop-note">{zaraMeta(spot)}</span>
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </section>
      )}
    </div>
  );
}

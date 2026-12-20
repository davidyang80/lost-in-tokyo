import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl } from 'maplibre-gl';
import { useEffect, useRef, useState } from 'react';
import ModeTabs from '../ModeTabs';
import { JAPAN_BOUNDS, JAPAN_MIN_ZOOM, MAP_STYLE, localizeLabels } from '../map/setup';
import { badge, mapPadding } from '../map/ui';
import { TOKYO_STATION } from '../trips/trips';
import '../walks/walks.css';
import '../trips/trips.css';
import { GOLF, GOLF_KINDS, golfKindOf, type Golf, type GolfKind } from './golf';
import './golf.css';

type Filter = 'all' | GolfKind;

function golfFromHash(hash: string) {
  const id = hash.match(/^#\/golf\/([\w-]+)/)?.[1];
  return GOLF.find((g) => g.id === id) ?? null;
}

function filterGolf(filter: Filter) {
  return GOLF.filter((g) => filter === 'all' || g.kind === filter);
}

function boundsOf(list: Golf[]) {
  const bounds = new LngLatBounds(TOKYO_STATION, TOKYO_STATION);
  for (const g of list) bounds.extend([g.lng, g.lat]);
  return bounds;
}

export default function GolfPage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [selected, setSelected] = useState<Golf | null>(() => golfFromHash(location.hash));
  const [filter, setFilter] = useState<Filter>('all');

  const visible = filterGolf(filter);

  function select(golf: Golf | null) {
    setSelected(golf);
    history.replaceState(null, '', golf ? `#/golf/${golf.id}` : '#/golf');
  }

  useEffect(() => {
    const map = new MapLibreMap({
      container: containerRef.current!,
      style: MAP_STYLE,
      center: TOKYO_STATION,
      zoom: 8,
      minZoom: JAPAN_MIN_ZOOM,
      maxBounds: JAPAN_BOUNDS,
      renderWorldCopies: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('style.load', () => {
      localizeLabels(map);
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
    for (const m of markersRef.current) m.remove();
    markersRef.current = [];

    const home = badge('trip-home', '东京', '#0f2e28');
    home.title = '东京站';
    markersRef.current.push(new Marker({ element: home }).setLngLat(TOKYO_STATION).addTo(map));

    const shown = filterGolf(filter);
    for (const golf of shown) {
      const kind = golfKindOf(golf.kind);
      const el = badge(
        `walk-start golf-pin${selected && selected !== golf ? ' dim' : ''}`,
        String(GOLF.indexOf(golf) + 1),
        kind.color,
      );
      el.title = golf.name;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        select(golf);
      });
      markersRef.current.push(new Marker({ element: el }).setLngLat([golf.lng, golf.lat]).addTo(map));
    }

    if (selected) {
      const p = mapPadding(0);
      map.flyTo({
        center: [selected.lng, selected.lat],
        zoom: 13,
        offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2],
        duration: 900,
      });
    } else if (shown.length > 0) {
      map.fitBounds(boundsOf(shown), { padding: mapPadding(50), maxZoom: 11, duration: 900 });
    }
  }, [selected, filter, mapReady]);

  const counts = GOLF_KINDS.map((k) => ({ ...k, count: GOLF.filter((g) => g.kind === k.id).length }));

  return (
    <div className="walks">
      <div ref={containerRef} className="walks-map" />

      <aside className="walks-panel">
        <header className="walks-head">
          <div>
            <h1>迷失东京</h1>
            <p>{GOLF.length} 个非会员可打的球场和练习场 · 按 2027 年 1 月整理</p>
            <ModeTabs active="golf" />
          </div>
        </header>

        {selected ? (
          <GolfDetail golf={selected} onBack={() => select(null)} />
        ) : GOLF.length === 0 ? (
          <p className="golf-empty">球场资料正在整理，稍后更新。</p>
        ) : (
          <div className="golf-overview">
            <div className="walk-food-filters golf-filters">
              <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>
                全部 {GOLF.length}
              </button>
              {counts
                .filter((k) => k.count > 0)
                .map((k) => (
                  <button key={k.id} className={filter === k.id ? 'active' : ''} onClick={() => setFilter(k.id)}>
                    {k.label} {k.count}
                  </button>
                ))}
            </div>
            <ol className="walks-list">
              {visible.map((golf) => (
                <li key={golf.id}>
                  <button
                    className="walk-card"
                    style={{ ['--walk-color' as string]: golfKindOf(golf.kind).color }}
                    onClick={() => select(golf)}
                  >
                    <span className="walk-num">{GOLF.indexOf(golf) + 1}</span>
                    <span className="walk-card-body">
                      <span className="walk-card-title">{golf.name}</span>
                      <span className="walk-card-theme">
                        {golf.area} · {golfKindOf(golf.kind).label}
                      </span>
                      {golf.access[0] && (
                        <span className="walk-card-meta">
                          {golf.access[0].from}出发 {golf.access[0].time}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}

        <footer className="walks-foot">
          价格随日期和预约平台浮动，以球场或预约网站最新公布为准。
        </footer>
      </aside>
    </div>
  );
}

function GolfDetail({ golf, onBack }: { golf: Golf; onBack: () => void }) {
  const kind = golfKindOf(golf.kind);
  return (
    <div className="walk-detail" style={{ ['--walk-color' as string]: kind.color }}>
      <button className="walk-back" onClick={onBack}>
        ← 全部球场
      </button>
      <h2>{golf.name}</h2>
      {golf.nameJa && golf.nameJa !== golf.name && <p className="golf-name-ja">{golf.nameJa}</p>}
      <p className="walk-tagline">{golf.tagline}</p>

      <dl className="walk-facts">
        <div>
          <dt>类型</dt>
          <dd>{kind.label}</dd>
        </div>
        <div>
          <dt>地点</dt>
          <dd>{golf.area}</dd>
        </div>
        {golf.holes && (
          <div className="wide">
            <dt>规模</dt>
            <dd>{golf.holes}</dd>
          </div>
        )}
      </dl>

      {golf.access.length > 0 && (
        <section className="trip-access">
          <h3>怎么去</h3>
          <ul>
            {golf.access.map((a) => (
              <li key={a.from + a.how}>
                <strong>
                  {a.from}出发 · {a.time}
                </strong>
                <span>
                  {a.how} · {a.fare}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="walk-facts">
        {[
          ['怎么预约', golf.booking],
          ['1 月价格', golf.fee],
          ['租杆租鞋', golf.rental],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className="wide">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
      </dl>

      {golf.january && (
        <p className="walk-january">
          <strong>1 月提示</strong>
          {golf.january}
        </p>
      )}
      {golf.tips && (
        <p className="trip-tips">
          <strong>提示</strong>
          {golf.tips}
        </p>
      )}
      {golf.uncertain && (
        <p className="trip-uncertain">
          <strong>未能确认</strong>
          {golf.uncertain}
        </p>
      )}
      {golf.sources.length > 0 && (
        <p className="trip-sources">
          来源：
          {golf.sources.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              {new URL(url).hostname.replace(/^www\./, '')}
              {i < golf.sources.length - 1 ? '、' : ''}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

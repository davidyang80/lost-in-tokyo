import { LngLatBounds, Map as MapLibreMap, Marker, NavigationControl, Popup } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import ModeTabs from '../ModeTabs';
import { JAPAN_BOUNDS, JAPAN_MIN_ZOOM, MAP_STYLE, localizeLabels } from '../map/setup';
import { badge, escapeHtml, mapPadding } from '../map/ui';
import { FOOD_KINDS } from '../walks/routes';
import '../walks/walks.css';
import { TOKYO_STATION, TRIPS, tripColor, type Trip } from './trips';
import './trips.css';

type Focus = { type: 'stop' | 'food'; i: number };

function tripFromHash(hash: string) {
  const id = hash.match(/^#\/trips\/([\w-]+)/)?.[1];
  return TRIPS.find((t) => t.id === id) ?? null;
}

function overviewBounds() {
  const bounds = new LngLatBounds(TOKYO_STATION, TOKYO_STATION);
  for (const t of TRIPS) bounds.extend([t.lng, t.lat]);
  return bounds;
}

function tripBounds(trip: Trip) {
  const bounds = new LngLatBounds([trip.lng, trip.lat], [trip.lng, trip.lat]);
  for (const p of [...trip.stops, ...trip.food]) bounds.extend([p.lng, p.lat]);
  return bounds;
}

const LINKS_GEOJSON: FeatureCollection = {
  type: 'FeatureCollection',
  features: TRIPS.map((t, i) => ({
    type: 'Feature',
    properties: { id: t.id, color: tripColor(i) },
    geometry: { type: 'LineString', coordinates: [TOKYO_STATION, [t.lng, t.lat]] },
  })),
};

export default function Trips() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const popupRef = useRef<Popup | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [selected, setSelected] = useState<Trip | null>(() => tripFromHash(location.hash));
  const [focus, setFocus] = useState<Focus | null>(null);

  function select(trip: Trip | null) {
    setSelected(trip);
    setFocus(null);
    history.replaceState(null, '', trip ? `#/trips/${trip.id}` : '#/trips');
  }

  const onLinkClick = useEffectEvent((id: string) => {
    select(TRIPS.find((t) => t.id === id) ?? null);
  });

  useEffect(() => {
    const map = new MapLibreMap({
      container: containerRef.current!,
      style: MAP_STYLE,
      center: TOKYO_STATION,
      zoom: 7.5,
      minZoom: JAPAN_MIN_ZOOM,
      maxBounds: JAPAN_BOUNDS,
      renderWorldCopies: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');

    map.on('style.load', () => {
      localizeLabels(map);
      map.addSource('trip-links', { type: 'geojson', data: LINKS_GEOJSON });
      map.addLayer({
        id: 'trip-links',
        type: 'line',
        source: 'trip-links',
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': ['get', 'color'], 'line-width': 2.5, 'line-dasharray': [2, 2] },
      });
      map.on('click', 'trip-links', (e) => {
        const id = e.features?.[0]?.properties?.id;
        if (typeof id === 'string') onLinkClick(id);
      });
      map.on('mouseenter', 'trip-links', () => (map.getCanvas().style.cursor = 'pointer'));
      map.on('mouseleave', 'trip-links', () => (map.getCanvas().style.cursor = ''));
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
    map.setPaintProperty(
      'trip-links',
      'line-opacity',
      selected ? ['case', ['==', ['get', 'id'], selected.id], 0.9, 0.12] : 0.75,
    );

    for (const m of markersRef.current) m.remove();
    popupRef.current?.remove();
    const add = (el: HTMLElement, lngLat: [number, number]) =>
      markersRef.current.push(new Marker({ element: el }).setLngLat(lngLat).addTo(map));
    markersRef.current = [];

    const home = badge('trip-home', '东京', '#0f2e28');
    home.title = '东京站';
    add(home, TOKYO_STATION);

    if (selected) {
      const color = tripColor(TRIPS.indexOf(selected));
      selected.stops.forEach((stop, i) => {
        const el = badge('walk-stop', String(i + 1), color);
        el.title = stop.name;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          setFocus({ type: 'stop', i });
        });
        add(el, [stop.lng, stop.lat]);
      });
      selected.food.forEach((spot, i) => {
        const kind = FOOD_KINDS.find((k) => k.id === spot.kind)!;
        const el = badge(`walk-food ${spot.kind}`, kind.glyph, color);
        el.title = spot.name;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          setFocus({ type: 'food', i });
        });
        add(el, [spot.lng, spot.lat]);
      });
      map.fitBounds(tripBounds(selected), { padding: mapPadding(60), maxZoom: 14, duration: 900 });
    } else {
      TRIPS.forEach((trip, i) => {
        const el = badge('walk-start', String(i + 1), tripColor(i));
        el.title = trip.title;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          select(trip);
        });
        add(el, [trip.lng, trip.lat]);
      });
      map.fitBounds(overviewBounds(), { padding: mapPadding(50), duration: 900 });
    }
  }, [selected, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    popupRef.current?.remove();
    if (!map || !selected || !focus) return;
    const place = focus.type === 'stop' ? selected.stops[focus.i] : selected.food[focus.i];
    const heading =
      focus.type === 'stop'
        ? `${focus.i + 1}. ${escapeHtml(place.name)}`
        : `${escapeHtml(place.name)}<span class="walk-popup-kind">${
            FOOD_KINDS.find((k) => k.id === selected.food[focus.i].kind)!.label
          }</span>`;
    popupRef.current = new Popup({ offset: 18, closeButton: false, maxWidth: '260px' })
      .setLngLat([place.lng, place.lat])
      .setHTML(`<strong>${heading}</strong><p>${escapeHtml(place.note)}</p>`)
      .addTo(map);
    const p = mapPadding(0);
    map.easeTo({
      center: [place.lng, place.lat],
      offset: [(p.left - p.right) / 2, (p.top - p.bottom) / 2],
      duration: 600,
    });
    document
      .getElementById(`trip-${focus.type}-${focus.i}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [focus, selected]);

  return (
    <div className="walks">
      <div ref={containerRef} className="walks-map" />

      <aside className="walks-panel">
        <header className="walks-head">
          <div>
            <h1>迷失东京</h1>
            <p>{TRIPS.length} 个当天往返的目的地 · 按 2027 年 1 月整理</p>
            <ModeTabs active="trips" />
          </div>
        </header>

        {selected ? (
          <TripDetail
            trip={selected}
            color={tripColor(TRIPS.indexOf(selected))}
            focus={focus}
            onBack={() => select(null)}
            onFocus={setFocus}
          />
        ) : (
          <ol className="walks-list">
            {TRIPS.map((trip, i) => (
              <li key={trip.id}>
                <button
                  className="walk-card"
                  style={{ ['--walk-color' as string]: tripColor(i) }}
                  onClick={() => select(trip)}
                >
                  <span className="walk-num">{i + 1}</span>
                  <span className="walk-card-body">
                    <span className="walk-card-title">{trip.title}</span>
                    <span className="walk-card-theme">
                      {trip.area} · {trip.theme}
                    </span>
                    {trip.access[0] && (
                      <span className="walk-card-meta">
                        {trip.access[0].from}出发 {trip.access[0].time}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        )}

        <footer className="walks-foot">
          虚线只表示方向，不是实际线路；票价和时刻以铁路公司最新公布为准。
        </footer>
      </aside>
    </div>
  );
}

function TripDetail({
  trip,
  color,
  focus,
  onBack,
  onFocus,
}: {
  trip: Trip;
  color: string;
  focus: Focus | null;
  onBack: () => void;
  onFocus: (f: Focus) => void;
}) {
  const isFocused = (type: Focus['type'], i: number) => focus?.type === type && focus.i === i;
  return (
    <div className="walk-detail" style={{ ['--walk-color' as string]: color }}>
      <button className="walk-back" onClick={onBack}>
        ← 全部目的地
      </button>
      <h2>{trip.title}</h2>
      <p className="walk-tagline">{trip.tagline}</p>

      <section className="trip-access">
        <h3>怎么去</h3>
        <ul>
          {trip.access.map((a) => (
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

      <dl className="walk-facts">
        <div className="wide">
          <dt>适合</dt>
          <dd>{trip.bestFor}</dd>
        </div>
      </dl>

      <p className="walk-january">
        <strong>1 月提示</strong>
        {trip.january}
      </p>

      <section className="trip-plan">
        <h3>一天怎么排</h3>
        <ol>
          {trip.plan.map((p) => (
            <li key={p.time + p.text}>
              <time>{p.time}</time>
              <span>{p.text}</span>
            </li>
          ))}
        </ol>
      </section>

      <ol className="walk-stops">
        {trip.stops.map((stop, i) => (
          <li key={stop.name} id={`trip-stop-${i}`}>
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

      {trip.food.length > 0 && (
        <section className="walk-food-section">
          <h3>当地吃喝</h3>
          <ul className="walk-food-list">
            {trip.food.map((spot, i) => (
              <li key={spot.name} id={`trip-food-${i}`}>
                <button
                  className={isFocused('food', i) ? 'active' : ''}
                  onClick={() => onFocus({ type: 'food', i })}
                >
                  <span className={`walk-food-glyph ${spot.kind}`}>
                    {FOOD_KINDS.find((k) => k.id === spot.kind)!.glyph}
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

      {trip.tips && (
        <p className="trip-tips">
          <strong>提示</strong>
          {trip.tips}
        </p>
      )}
      {trip.uncertain && (
        <p className="trip-uncertain">
          <strong>未能确认</strong>
          {trip.uncertain}
        </p>
      )}
      {trip.sources.length > 0 && (
        <p className="trip-sources">
          来源：
          {trip.sources.map((url, i) => (
            <a key={url} href={url} target="_blank" rel="noreferrer">
              {new URL(url).hostname.replace(/^www\./, '')}
              {i < trip.sources.length - 1 ? '、' : ''}
            </a>
          ))}
        </p>
      )}
    </div>
  );
}

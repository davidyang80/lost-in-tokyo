import type { PaddingOptions } from 'maplibre-gl';

/** 宽屏面板在左侧，窄屏面板是底部抽屉，缩放时要避开面板 */
export function mapPadding(extra: number): Required<PaddingOptions> {
  const panel = document.querySelector('.walks-panel')?.getBoundingClientRect();
  if (window.innerWidth > 720) {
    return { top: extra, bottom: extra, left: (panel?.right ?? 0) + extra, right: extra };
  }
  const covered = panel ? window.innerHeight - panel.top : 0;
  return { top: extra, bottom: covered + extra, left: extra / 2, right: extra / 2 };
}

export function badge(className: string, text: string, color: string) {
  const el = document.createElement('button');
  el.className = className;
  el.textContent = text;
  el.style.setProperty('--walk-color', color);
  return el;
}

export function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

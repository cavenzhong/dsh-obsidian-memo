import { h } from '../react.js';

// SVG paths from Memo OG's wall toolbar.
const glyphs = {
  date: [['rect', { x: 4, y: 5.5, width: 16, height: 15, rx: 2 }], ['path', { d: 'M8 3.5v4m8-4v4M4 10.5h16m-10 5h4' }]],
  display: [['rect', { x: 3.5, y: 5, width: 17, height: 14, rx: 2 }],
    ['path', { d: 'M4 10h16M9 10v8' }]],
  search: [['circle', { cx: 10.5, cy: 10.5, r: 6.5 }], ['path', { d: 'm15.1 15.1 4.9 4.9' }]],
  sort: [['path', { d: 'M3.5 5.5H14m-10.5 6.5h8m-8 6.5h6' }],
    ['path', { d: 'M17.5 7v11.5m-3.25-3.25 3.25 3.25 3.25-3.25' }]],
};

export function WallToolIcon({ kind }) {
  return h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': 'true', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
  }, glyphs[kind].map(([tag, attrs], index) => h(tag, { ...attrs, key: index })));
}

// ═══════════════════════════════════════════════════════════════════════════
//  CCWS STANDARDIZED SCROLLYTELLING & WHITE-LABEL CLUB PAGE CONTROLLER
//  - Top-left 3-bar Parabolic Index Menu | Top-right "Join this club"
//  - 3-Slide Sticky Track:
//      1) Monumental Club Name ONLY + Orbiting Club Letters
//      2) Graphic "What Happens Inside" Visuals (Zero Paragraph) + Letter Ribbons
//      3) "Perfect Club For" Highlights + Rosette Pattern
//  - Scroll-reactive Parabolic Wave Transitions between all sections
//  - Scroll-driven Chande Bootcamp Spatial Z-Depth Gallery (10 Stock Items)
//  - Rich Split Photo + Full Description Modal on Click
//  - White-label Operational Ledger (School Only, Zero SEWA labels)
// ═══════════════════════════════════════════════════════════════════════════

(function initClubPage() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const REDUCED_MOTION = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE_HOVER = () =>
    window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const scriptTag = document.currentScript || document.querySelector('script[src*="club-page.js"]');
  let ROOT_PREFIX = '';
  if (scriptTag) {
    const rawSrc = scriptTag.getAttribute('src') || '';
    if (rawSrc.startsWith('../')) ROOT_PREFIX = '../';
  } else if (window.location.pathname.split('/').filter(Boolean).length > 1) {
    ROOT_PREFIX = '../';
  }

  function rootAsset(path) {
    const s = String(path || '').trim();
    if (!s) return ROOT_PREFIX + 'images/favicon.jpg';
    if (/^(https?:|data:|\/)/i.test(s)) return s;
    return ROOT_PREFIX + s.replace(/^\.\.\//, '').replace(/^\.\//, '');
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function stripHtml(str) {
    return String(str || '').replace(/<[^>]*>/g, '');
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp01((x - e0) / (e1 - e0));
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hexToRgba(hex, alpha) {
    const raw = String(hex || '').replace('#', '').trim();
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw.slice(0, 6);
    if (!/^[0-9a-f]{6}$/i.test(full)) return `rgba(139, 29, 44, ${alpha})`;
    const n = parseInt(full, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function hexToRgbTuple(hex) {
    const raw = String(hex || '').replace('#', '').trim();
    const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw.slice(0, 6);
    if (!/^[0-9a-f]{6}$/i.test(full)) return [15, 28, 41];
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  const DIAGRAM_SVG = {
    bulb: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="40" cy="30" r="14"/><path d="M34 43h12M36 48h8"/><path d="M40 6v6M18 16l4 4M62 16l-4 4M12 32h6M62 32h6"/></svg>',
    arc: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 48 C22 14, 58 14, 72 48"/><circle cx="14" cy="40" r="3" fill="currentColor"/><circle cx="40" cy="22" r="3" fill="currentColor"/><circle cx="66" cy="40" r="3" fill="currentColor"/><line x1="8" y1="54" x2="72" y2="54" stroke-dasharray="3 4"/></svg>',
    waveform: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="14" y1="24" x2="14" y2="40"/><line x1="24" y1="16" x2="24" y2="48"/><line x1="34" y1="10" x2="34" y2="54"/><line x1="44" y1="20" x2="44" y2="44"/><line x1="54" y1="12" x2="54" y2="52"/><line x1="64" y1="22" x2="64" y2="42"/></svg>',
    stage: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="40" cy="48" rx="28" ry="8"/><path d="M22 10 L40 46 L58 10" stroke-dasharray="3 3"/><circle cx="40" cy="36" r="4" fill="currentColor"/></svg>',
    circuit: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="26" y="18" width="28" height="28" rx="4"/><path d="M10 24h16M10 40h16M54 24h16M54 40h16M34 10v8M46 10v8M34 46v8M46 46v8"/><circle cx="40" cy="32" r="5"/></svg>',
    waves: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="20" cy="32" r="4" fill="currentColor"/><path d="M30 22a14 14 0 0 1 0 20"/><path d="M40 16a22 22 0 0 1 0 32"/><path d="M50 10a30 30 0 0 1 0 44"/></svg>',
    logic: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="24" width="16" height="16" rx="3"/><rect x="52" y="10" width="18" height="14" rx="3"/><rect x="52" y="40" width="18" height="14" rx="3"/><path d="M26 32h12v-15h14M38 32v15h14"/></svg>',
    track: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 46 C24 14, 42 52, 56 20 C62 12, 68 18, 70 28" stroke-width="2.4"/><circle cx="56" cy="20" r="4" fill="currentColor"/></svg>',
    knife: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="12" y="14" width="56" height="36" rx="4"/><line x1="30" y1="14" x2="30" y2="50" stroke-dasharray="3 3"/><line x1="48" y1="14" x2="48" y2="50" stroke-dasharray="3 3"/><line x1="12" y1="32" x2="68" y2="32" stroke-dasharray="3 3"/></svg>',
    flavor: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="40,10 66,50 14,50"/><circle cx="40" cy="36" r="6" fill="currentColor" opacity="0.25"/><circle cx="40" cy="10" r="3" fill="currentColor"/><circle cx="66" cy="50" r="3" fill="currentColor"/><circle cx="14" cy="50" r="3" fill="currentColor"/></svg>',
    bowl: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 28h52c0 16-12 24-26 24S14 44 14 28Z"/><path d="M26 20 C32 10, 48 10, 54 20" stroke-dasharray="3 3"/></svg>',
    plate: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2"><circle cx="40" cy="32" r="22"/><circle cx="40" cy="32" r="13" stroke-dasharray="4 3"/><circle cx="36" cy="28" r="4" fill="currentColor"/></svg>',
    script: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="16" y="10" width="48" height="44" rx="4"/><line x1="26" y1="22" x2="54" y2="22"/><line x1="26" y1="32" x2="48" y2="32"/><line x1="26" y1="42" x2="52" y2="42"/></svg>',
    breath: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 32c10-16 20 16 28 0s18 16 28 0"/><path d="M18 44c10-10 18 10 26 0" opacity="0.5"/></svg>',
    blocking: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="12" y="12" width="56" height="40" rx="4" stroke-dasharray="4 3"/><circle cx="26" cy="24" r="4" fill="currentColor"/><circle cx="52" cy="38" r="4" fill="currentColor"/><path d="M30 26 L48 36" stroke-dasharray="2 3"/></svg>',
    fresnel: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polygon points="40,12 14,52 66,52"/><circle cx="40" cy="14" r="4" fill="currentColor"/></svg>',
    loop: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="40" cy="32" r="18" stroke-dasharray="16 6"/><polyline points="54,18 58,28 48,28"/></svg>',
    compost: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M16 48h48"/><path d="M22 38h36" opacity="0.7"/><path d="M28 28h24" opacity="0.45"/><path d="M40 28v-14M40 16c-6 0-8-4-8-8 6 0 8 4 8 8z"/></svg>',
    leafnet: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M22 48 C22 20, 48 12, 60 14 C58 34, 46 50, 22 48Z"/><path d="M22 48 L48 24"/></svg>',
    audit: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="16" y="34" width="10" height="16" rx="2"/><rect x="35" y="22" width="10" height="28" rx="2"/><rect x="54" y="14" width="10" height="36" rx="2" fill="currentColor" opacity="0.22"/></svg>',
    prism: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="40,14 22,48 58,48"/><line x1="8" y1="30" x2="31" y2="30"/><line x1="49" y1="30" x2="72" y2="20"/><line x1="49" y1="33" x2="72" y2="33"/><line x1="49" y1="36" x2="72" y2="46"/></svg>',
    lens: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2"><circle cx="40" cy="32" r="18"/><circle cx="40" cy="32" r="8"/><circle cx="40" cy="32" r="2" fill="currentColor"/></svg>',
    vector: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 46 Q40 8 68 46"/><line x1="12" y1="46" x2="68" y2="46" stroke-dasharray="3 3"/><circle cx="40" cy="27" r="3.5" fill="currentColor"/></svg>',
    gear: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="40" cy="32" r="12"/><circle cx="40" cy="32" r="4"/><path d="M40 12v6M40 46v6M20 32h6M54 32h6M26 18l4 4M50 42l4 4M54 18l-4 4M30 42l-4 4"/></svg>',
    folio: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 14h22v36H16zM38 14h26v36H38z"/><line x1="22" y1="24" x2="32" y2="24"/><line x1="44" y1="24" x2="56" y2="24"/><line x1="44" y1="32" x2="54" y2="32"/></svg>',
    nib: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="40,10 54,34 46,48 34,48 26,34"/><line x1="40" y1="10" x2="40" y2="30"/><circle cx="40" cy="32" r="2.5" fill="currentColor"/></svg>',
    salon: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2"><circle cx="40" cy="32" r="18" stroke-dasharray="4 4"/><circle cx="40" cy="14" r="4" fill="currentColor"/><circle cx="58" cy="32" r="4" fill="currentColor"/><circle cx="40" cy="50" r="4" fill="currentColor"/><circle cx="22" cy="32" r="4" fill="currentColor"/></svg>',
    press: '<svg viewBox="0 0 80 64" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="16" y="14" width="48" height="36" rx="4"/><line x1="28" y1="14" x2="28" y2="50"/><line x1="36" y1="24" x2="54" y2="24"/><line x1="36" y1="32" x2="54" y2="32"/></svg>'
  };

  const ICON_SVG = {
    mic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
    globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
    cpu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>',
    flame: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
    palette: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>',
    theater: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 10s3-3 3-8"/><path d="M22 10s-3-3-3-8"/><path d="M10 2c0 4.4-3.6 8-8 8"/><path d="M14 2c0 4.4 3.6 8 8 8"/><path d="M2 10s2 2 2 5"/><path d="M22 10s-2 2-2 5"/><path d="M8 15h8"/><path d="M2 22v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"/><path d="M14 22v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    megaphone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
    compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    recycle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5"/><path d="M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12"/><path d="m14 16-3 3 3 3"/><path d="M8.293 13.596 7.196 9.5 3.1 10.598"/><path d="m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843"/><path d="m13.378 9.633 4.096 1.098 1.097-4.096"/></svg>',
    sprout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>',
    microscope: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 18h8"/><path d="M3 22h18"/><path d="M14 22a7 7 0 1 0 0-14h-1"/><path d="M9 14h2"/><path d="M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z"/><path d="M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"/></svg>',
    atom: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1"/><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z"/><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>'
  };

  const urlParams = new URLSearchParams(window.location.search);
  const activeSchoolSlug = (urlParams.get('school') || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const queryClub = (urlParams.get('club') || '').trim();
  const bodyClubId = (document.body.dataset.clubId || '').trim();
  const pathClubKey = (() => {
    const p = window.location.pathname.toLowerCase();
    const parts = p.split('/').filter(Boolean);
    if (parts.length >= 2) return parts[parts.length - 2];
    if (parts.length === 1 && !parts[0].includes('.html')) return parts[0];
    return '';
  })();

  const requestedSlug = bodyClubId || queryClub || pathClubKey || 'teded';
  let currentClub =
    (window.ccwsResolveClubCatalog && window.ccwsResolveClubCatalog(requestedSlug)) ||
    (window.ccwsBuildGenericClubEntry && window.ccwsBuildGenericClubEntry(requestedSlug, null));

  let activeSchoolCfg = {
    schoolName: 'Cambridge Court World School',
    shortName: 'CCWS',
    primaryColor: '#0f1c29',
    accentColor: '#8b1d2c',
    goldColor: '#b88c28',
    activeTerm: ''
  };

  let clubLetters = [];
  function syncClubLetters() {
    const word = stripHtml(currentClub.shortName || currentClub.name || 'CLUB').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'CLUB';
    const targetCount = 16;
    clubLetters = [];
    for (let i = 0; i < targetCount; i++) {
      clubLetters.push(word[i % word.length]);
    }
  }

  function schoolHref(path) {
    const raw = rootAsset(path);
    if (!activeSchoolSlug || /^(https?:|mailto:|tel:|#)/i.test(raw)) return raw;
    try {
      const u = new URL(raw, window.location.href);
      if (!u.searchParams.has('school')) {
        u.searchParams.set('school', activeSchoolSlug);
      }
      return u.pathname + u.search + u.hash;
    } catch {
      return raw + (raw.includes('?') ? '&' : '?') + `school=${encodeURIComponent(activeSchoolSlug)}`;
    }
  }

  function applySchoolLinks() {
    document.querySelectorAll('[data-school-link]').forEach((el) => {
      const target = el.getAttribute('data-school-link');
      if (target) el.setAttribute('href', schoolHref(target));
    });
    const studentQuery = `student.html?club=${encodeURIComponent(currentClub.studentParam || currentClub.clubId)}`;
    document.querySelectorAll('[data-club-portal-link]').forEach((el) => {
      el.setAttribute('href', schoolHref(studentQuery));
    });
  }

  function applyClubAccent(hex) {
    const col = hex || currentClub.accent || '#8b1d2c';
    const r = document.documentElement.style;
    r.setProperty('--club-accent', col);
    r.setProperty('--club-accent-soft', hexToRgba(col, 0.11));
    r.setProperty('--club-accent-border', hexToRgba(col, 0.28));
  }

  function renderClubContent() {
    window.__ccClubMeta = {
      clubId: currentClub.clubId,
      name: `${stripHtml(currentClub.name)} Club`
    };
    applyClubAccent(currentClub.accent);
    syncClubLetters();

    const schoolShort = activeSchoolCfg.shortName || 'CCWS';
    document.title = `${stripHtml(currentClub.name)} Club — ${schoolShort} Clubs`;

    const titleEl = document.getElementById('clHeroTitle');
    if (titleEl) titleEl.innerHTML = currentClub.displayHtml || esc(currentClub.name);

    const hapTitleEl = document.getElementById('clHappeningsHeading');
    if (hapTitleEl) hapTitleEl.textContent = currentClub.happeningsTitle || `What Happens Inside ${stripHtml(currentClub.name)}`;

    const hapGrid = document.getElementById('clHappeningsGrid');
    if (hapGrid && Array.isArray(currentClub.happenings)) {
      hapGrid.innerHTML = currentClub.happenings
        .map((h) => `
          <div class="cl-hap-card">
            <div class="cl-hap-diagram" aria-hidden="true">${DIAGRAM_SVG[h.diagram] || DIAGRAM_SVG.bulb}</div>
            <span class="cl-hap-step">${esc(h.label)}</span>
            <div class="cl-hap-title">${esc(h.title)}</div>
            <div class="cl-hap-note">${esc(h.note)}</div>
          </div>
        `)
        .join('');
    }

    const noteEl = document.getElementById('clReasonsNote');
    if (noteEl) noteEl.textContent = currentClub.reasonsNote;

    const reasonsGrid = document.getElementById('clReasonsGrid');
    if (reasonsGrid && Array.isArray(currentClub.reasons)) {
      reasonsGrid.innerHTML = currentClub.reasons
        .map((item) => `
          <article class="cl-reason-card">
            <div class="cl-reason-icon" aria-hidden="true">${ICON_SVG[item.icon] || ICON_SVG.spark}</div>
            <div>
              <h3 class="cl-reason-title">${esc(item.title)}</h3>
              <p class="cl-reason-desc">${esc(item.desc)}</p>
            </div>
          </article>
        `)
        .join('');
    }

    const setTxt = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.textContent = val;
    };
    setTxt('clMentorName', currentClub.details.mentorName);
    setTxt('clMentorRole', currentClub.details.mentorRole);
    setTxt('clGrades', currentClub.details.grades);
    setTxt('clVenue', currentClub.details.venue);
    setTxt('clDays', currentClub.details.days);
    setTxt('clTiming', currentClub.details.timing);
    setTxt('clFormat', currentClub.details.format);
    setTxt('clLedgerCtaTitle', `Ready to join ${stripHtml(currentClub.name)}?`);

    applySchoolLinks();
  }

  // ─── 1. 3-SLIDE SCROLLYTELLING CANVAS (MORPHING CLUB LETTERS) ───────────
  const storyTrack = document.getElementById('clStoryTrack');
  const stageCanvas = document.getElementById('clStageCanvas');
  const slideHero = document.getElementById('clSlideHero');
  const slideHappenings = document.getElementById('clSlideHappenings');
  const slideDetails = document.getElementById('clSlideDetails');
  const galleryTrack = document.getElementById('clGalleryTrack');
  const ledgerSection = document.getElementById('clLedgerSection');
  const bridgeToGallery = document.getElementById('clBridgeToGallery');
  const bridgeToLedger = document.getElementById('clBridgeToLedger');
  const scrollCue = document.getElementById('clScrollCue');
  const actDots = Array.from(document.querySelectorAll('.cl-act-rail .ex-act-dot'));

  const ctx = stageCanvas ? stageCanvas.getContext('2d') : null;
  let canvasW = 0;
  let canvasH = 0;
  let dpr = 1;
  const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
  let targetStoryP = 0;
  let currentStoryP = 0;
  let storyRafId = 0;

  function resizeCanvas() {
    if (!stageCanvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = stageCanvas.clientWidth || window.innerWidth;
    canvasH = stageCanvas.clientHeight || window.innerHeight;
    stageCanvas.width = Math.round(canvasW * dpr);
    stageCanvas.height = Math.round(canvasH * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();

  function renderLetterPatterns(timeSec, p) {
    if (!ctx || !canvasW || !canvasH) return;
    ctx.clearRect(0, 0, canvasW, canvasH);

    const cx = canvasW * 0.5 + pointer.x * 22;
    const cy = canvasH * 0.5 + pointer.y * 14;
    const minDim = Math.min(canvasW, canvasH);
    const rx = Math.max(canvasW * 0.34, minDim * 0.34);
    const ry = Math.max(canvasH * 0.30, minDim * 0.28);

    const primaryRgb = hexToRgbTuple(activeSchoolCfg.primaryColor || '#0f1c29');
    const clubRgb = hexToRgbTuple(currentClub.accent || '#8b1d2c');
    const goldRgb = hexToRgbTuple(activeSchoolCfg.goldColor || '#b88c28');

    const wWave = smoothstep(0.18, 0.42, p) * (1 - smoothstep(0.55, 0.78, p));
    const wLattice = smoothstep(0.54, 0.80, p);
    const wOrbit = Math.max(0, 1 - wWave - wLattice);

    for (let r = 0; r < 3; r++) {
      const col = r === 0 ? primaryRgb : r === 1 ? clubRgb : goldRgb;
      const baseAlpha = r === 0 ? 0.14 : r === 1 ? 0.24 : 0.22;
      ctx.beginPath();
      const steps = 36;
      const baseY = canvasH * (0.24 + r * 0.26) + Math.sin(p * Math.PI + r) * 32 + pointer.y * (10 + r * 4);
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const x = u * canvasW;
        const para = 1 - Math.pow((u - 0.5) * 2, 2);
        const amp = (42 + r * 18) * (1 - wLattice * 0.35);
        const y = baseY - Math.sin(u * Math.PI * 2.1 + timeSec * (0.45 + r * 0.12) + p * 3.4) * amp - para * 34;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, ${baseAlpha})`;
      ctx.lineWidth = r === 1 ? 2.2 : 1.5;
      ctx.stroke();
    }

    const n = clubLetters.length || 12;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < n; i++) {
      const ch = clubLetters[i];
      const frac = i / n;

      // Pattern 1: Orbital Constellation Around Pure Club Name
      const ang1 = frac * Math.PI * 2 + timeSec * 0.2 + pointer.x * 0.14;
      const ox = cx + Math.cos(ang1) * rx * 1.05;
      const oy = cy + Math.sin(ang1) * ry * 1.02;
      const orot = Math.cos(ang1) * 0.24;
      const oScale = 0.94 + 0.16 * Math.sin(ang1 * 2 + timeSec);

      // Pattern 2: Sweeping Parabolic Ribbon Flow behind Graphic Modules
      const spreadX = (frac - 0.5) * canvasW * 0.92;
      const ribbonPhase = frac * Math.PI * 2 + timeSec * 0.72 + (i % 2 === 0 ? 0 : Math.PI * 0.35);
      const wx = canvasW * 0.5 + spreadX + Math.sin(timeSec * 0.4 + i) * 14;
      const paraArch = (1 - Math.pow((frac - 0.5) * 2, 2)) * canvasH * 0.18;
      const wy = cy - paraArch + Math.sin(ribbonPhase) * (canvasH * 0.22) + (i % 2 === 0 ? -42 : 42);
      const wrot = Math.cos(ribbonPhase) * 0.35;
      const wScale = 1.08 + 0.2 * Math.sin(ribbonPhase);

      // Pattern 3: Symmetric Rosette Framing "Perfect Club For"
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const ringAng = (row / Math.ceil(n / 2)) * Math.PI - Math.PI * 0.5 + timeSec * 0.08 * side;
      const lx = cx + side * Math.min(canvasW * 0.45, 570) * Math.cos(ringAng * 0.48) + pointer.x * 16;
      const ly = cy + Math.sin(ringAng) * (canvasH * 0.36) + pointer.y * 12;
      const lrot = side * 0.18 * Math.sin(timeSec * 0.5 + i);
      const lScale = 0.9 + 0.14 * (row % 2);

      const x = ox * wOrbit + wx * wWave + lx * wLattice;
      const y = oy * wOrbit + wy * wWave + ly * wLattice;
      const rot = orot * wOrbit + wrot * wWave + lrot * wLattice;
      const scale = oScale * wOrbit + wScale * wWave + lScale * wLattice;
      const fontSize = Math.round(clamp01(minDim / 900) * 34 + 36);

      const rgb = i % 3 === 0 ? clubRgb : i % 3 === 1 ? primaryRgb : goldRgb;
      const alpha = i % 3 === 0 ? 0.34 : i % 3 === 1 ? 0.22 : 0.28;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.font = `900 ${fontSize}px 'Champ', 'Degular', sans-serif`;
      ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
      ctx.strokeStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${(alpha + 0.18).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.fillText(ch, 0, 0);
      if (i % 2 === 0) ctx.strokeText(ch, 0, 0);
      ctx.restore();
    }
  }

  function updateStoryDom(p) {
    if (REDUCED_MOTION()) return;

    // Slide 1 (0.00 -> 0.34) | Slide 2 Graphics (0.28 -> 0.66) | Slide 3 Details (0.60 -> 1.00)
    const op1 = Math.max(0, 1 - smoothstep(0.18, 0.34, p));
    const y1 = -smoothstep(0.16, 0.34, p) * 44;
    if (slideHero) {
      slideHero.style.opacity = op1.toFixed(3);
      slideHero.style.transform = `translate3d(0, ${y1.toFixed(1)}px, 0) scale(${lerp(1, 0.94, 1 - op1).toFixed(3)})`;
      slideHero.classList.toggle('is-current', op1 > 0.35);
    }

    const in2 = smoothstep(0.26, 0.40, p);
    const out2 = 1 - smoothstep(0.56, 0.70, p);
    const op2 = in2 * out2;
    const y2 = lerp(44, 0, in2) - smoothstep(0.56, 0.70, p) * 44;
    if (slideHappenings) {
      slideHappenings.style.opacity = op2.toFixed(3);
      slideHappenings.style.transform = `translate3d(0, ${y2.toFixed(1)}px, 0) scale(${lerp(0.96, 1, in2).toFixed(3)})`;
      slideHappenings.classList.toggle('is-current', op2 > 0.35);
    }

    const in3 = smoothstep(0.56, 0.70, p);
    const out3 = 1 - smoothstep(0.93, 1.00, p) * 0.2;
    const op3 = in3 * out3;
    const y3 = lerp(46, 0, in3) - smoothstep(0.93, 1.00, p) * 24;
    if (slideDetails) {
      slideDetails.style.opacity = op3.toFixed(3);
      slideDetails.style.transform = `translate3d(0, ${y3.toFixed(1)}px, 0) scale(${lerp(0.96, 1, in3).toFixed(3)})`;
      slideDetails.classList.toggle('is-current', op3 > 0.35);
    }

    if (scrollCue) {
      scrollCue.style.opacity = p < 0.14 ? '1' : '0';
    }

    let activeDot = 0;
    const galTop = galleryTrack ? galleryTrack.getBoundingClientRect().top : 9999;
    const ledTop = ledgerSection ? ledgerSection.getBoundingClientRect().top : 9999;
    if (ledTop < window.innerHeight * 0.55) activeDot = 4;
    else if (galTop < window.innerHeight * 0.55) activeDot = 3;
    else if (p >= 0.62) activeDot = 2;
    else if (p >= 0.26) activeDot = 1;
    actDots.forEach((d, idx) => d.classList.toggle('is-active', idx === activeDot));
  }

  function animateWaveBridge(bridgeEl) {
    if (!bridgeEl || REDUCED_MOTION()) return;
    const r = bridgeEl.getBoundingClientRect();
    const prog = clamp01((window.innerHeight - r.top) / (window.innerHeight + Math.max(1, r.height)));
    bridgeEl.querySelectorAll('.cl-wave-layer').forEach((layer, idx) => {
      const dir = idx % 2 === 0 ? 1 : -1;
      const dx = (prog - 0.5) * 48 * dir;
      const dy = (1 - prog) * (10 + idx * 5);
      layer.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    });
  }

  function updateSectionTransitions() {
    animateWaveBridge(bridgeToGallery);
    animateWaveBridge(bridgeToLedger);
    if (ledgerSection && !REDUCED_MOTION()) {
      const r = ledgerSection.getBoundingClientRect();
      const enter = smoothstep(window.innerHeight, window.innerHeight * 0.45, r.top);
      ledgerSection.style.transform = `translate3d(0, ${lerp(24, 0, enter).toFixed(1)}px, 0)`;
    }
  }

  // ─── 2. SCROLL-DRIVEN CHANDE GALLERY ON THE SAME SPATIAL PLANE ─────────
  const galleryStage = document.getElementById('clGalleryStage');
  const galleryField = document.getElementById('clGalleryField');
  const depthPillEl = document.getElementById('clGalleryDepthPill');
  const galPrevBtn = document.getElementById('clGalPrevBtn');
  const galNextBtn = document.getElementById('clGalNextBtn');

  let galleryItems = [];
  let galleryEls = [];
  const galState = {
    scrollCam: 0,
    targetScrollCam: 0,
    manualOffset: 0,
    targetManual: 0,
    panX: 0,
    targetPanX: 0,
    panY: 0,
    targetPanY: 0,
    isDragging: false,
    dragMoved: 0,
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0
  };

  function computeGalleryTarget() {
    if (!galleryTrack) return;
    const maxScroll = Math.max(1, galleryTrack.offsetHeight - window.innerHeight);
    const galP = clamp01(((window.scrollY || 0) - galleryTrack.offsetTop) / maxScroll);
    const total = Math.max(1, galleryItems.length);
    galState.targetScrollCam = galP * (total - 1);
  }

  function layoutGalleryFrame() {
    const total = galleryEls.length;
    if (!total || REDUCED_MOTION()) return false;

    galState.scrollCam = lerp(galState.scrollCam, galState.targetScrollCam, 0.14);
    galState.manualOffset = lerp(galState.manualOffset, galState.targetManual, 0.14);
    galState.panX = lerp(galState.panX, galState.targetPanX, 0.14);
    galState.panY = lerp(galState.panY, galState.targetPanY, 0.14);

    const cam = galState.scrollCam + galState.manualOffset;
    const w = galleryStage ? galleryStage.clientWidth : 960;
    const h = galleryStage ? galleryStage.clientHeight : 480;
    const spreadX = Math.min(w * 0.42, 420);
    const spreadY = Math.min(h * 0.30, 155);

    const slots = [
      { x: 0.0, y: 0.02, r: -1.4 },
      { x: -0.84, y: -0.44, r: 2.2 },
      { x: 0.86, y: -0.32, r: -2.4 },
      { x: -0.78, y: 0.52, r: -1.8 },
      { x: 0.78, y: 0.48, r: 2.4 },
      { x: -0.18, y: -0.60, r: 1.5 },
      { x: 0.24, y: 0.60, r: -1.6 },
      { x: -0.94, y: 0.06, r: 2.6 },
      { x: 0.94, y: 0.08, r: -2.0 },
      { x: 0.02, y: -0.18, r: 1.0 }
    ];

    galleryEls.forEach((el, i) => {
      // Signed wrapping offset relative to camera on infinite loop plane
      let d = (i - cam) % total;
      if (d < -total * 0.35) d += total;
      if (d > total * 0.65) d -= total;

      const slot = slots[i % slots.length];
      let scale = 1;
      let opacity = 1;
      let radialBoost = 1;

      if (d < 0) {
        // Items scrolling past camera expand & sweep outward cleanly out of view
        const past = Math.min(1, -d / 1.4);
        scale = lerp(1.04, 1.42, past);
        opacity = Math.max(0, 1 - past * 1.15);
        radialBoost = 1 + past * 1.15;
      } else {
        // Items ahead sit on receding spatial plane and shrink toward depth
        const depthNorm = Math.min(1, d / Math.max(1, total * 0.6));
        scale = lerp(1.04, 0.38, depthNorm);
        opacity = lerp(1.0, 0.34, depthNorm);
        radialBoost = lerp(0.52, 1.26, depthNorm);
      }

      const parallaxScale = Math.max(0.25, scale);
      const tx = slot.x * spreadX * radialBoost + galState.panX * parallaxScale - pointer.x * 18 * parallaxScale;
      const ty = slot.y * spreadY * radialBoost + galState.panY * parallaxScale - pointer.y * 12 * parallaxScale;
      const rot = slot.r * (0.65 + (1 - opacity) * 0.4);
      const zIdx = d < -0.7 ? 1 : Math.round(120 - Math.max(-1, d) * 14);

      el.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), calc(-50% + ${ty.toFixed(1)}px), 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(zIdx);
      el.style.pointerEvents = opacity > 0.2 ? 'auto' : 'none';
    });

    if (depthPillEl) {
      const idx = ((Math.round(galState.targetScrollCam + galState.targetManual) % total) + total) % total;
      depthPillEl.textContent = `${idx + 1} / ${total}`;
    }

    return (
      Math.abs(galState.targetScrollCam - galState.scrollCam) > 0.002 ||
      Math.abs(galState.targetManual - galState.manualOffset) > 0.002 ||
      Math.abs(galState.targetPanX - galState.panX) > 0.2 ||
      Math.abs(galState.targetPanY - galState.panY) > 0.2 ||
      galState.isDragging
    );
  }

  // ─── 3. SPLIT ACTIVITY DETAIL MODAL (PHOTO + FULL DESCRIPTION) ───────────
  let actModalBackdrop = null;
  let actModalIdx = 0;

  function ensureActivityModal() {
    if (actModalBackdrop) return actModalBackdrop;
    actModalBackdrop = document.createElement('div');
    actModalBackdrop.id = 'clActModalBackdrop';
    actModalBackdrop.className = 'cl-act-modal-backdrop';
    actModalBackdrop.setAttribute('role', 'dialog');
    actModalBackdrop.setAttribute('aria-modal', 'true');
    actModalBackdrop.innerHTML = `
      <div class="cl-act-modal" onclick="event.stopPropagation()">
        <div class="cl-act-modal-left">
          <div class="cl-act-modal-stamp">
            <img id="clActModalImg" src="${rootAsset('images/favicon.jpg')}" alt="" />
          </div>
          <div class="cl-act-modal-nav">
            <button type="button" class="cl-arrow-btn" id="clActModalPrev" aria-label="Previous activity">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <span class="cl-act-modal-counter" id="clActModalCounter">1 / 10</span>
            <button type="button" class="cl-arrow-btn" id="clActModalNext" aria-label="Next activity">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
            </button>
          </div>
        </div>
        <div class="cl-act-modal-right">
          <div>
            <div class="cl-act-modal-toprow">
              <div class="cl-act-modal-badges">
                <span class="cl-act-modal-tag" id="clActModalTag">ACTIVITY</span>
                <span class="cl-act-modal-date" id="clActModalDate"></span>
              </div>
              <button type="button" class="cl-act-modal-close" id="clActModalClose" aria-label="Close activity details">&times;</button>
            </div>
            <h3 class="cl-act-modal-title" id="clActModalTitle">Activity</h3>
            <div class="cl-act-modal-focus" id="clActModalFocus"></div>
            <p class="cl-act-modal-desc" id="clActModalDesc"></p>
          </div>
          <div class="cl-act-modal-foot">
            <span style="font-size:13px; color:var(--cl-muted);" id="clActModalClubName"></span>
            <a href="#join" class="cl-btn-primary v2-join-btn" id="clActModalJoinBtn">Join this club &rarr;</a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(actModalBackdrop);

    actModalBackdrop.addEventListener('click', closeActivityModal);
    actModalBackdrop.querySelector('#clActModalClose').addEventListener('click', closeActivityModal);
    actModalBackdrop.querySelector('#clActModalPrev').addEventListener('click', () => openActivityModal(actModalIdx - 1));
    actModalBackdrop.querySelector('#clActModalNext').addEventListener('click', () => openActivityModal(actModalIdx + 1));
    actModalBackdrop.querySelector('#clActModalJoinBtn').addEventListener('click', (e) => {
      e.preventDefault();
      closeActivityModal();
      if (typeof window.ccwsOpenJoinModal === 'function') {
        window.ccwsOpenJoinModal(currentClub.clubId, `${stripHtml(currentClub.name)} Club`, '');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!actModalBackdrop || !actModalBackdrop.classList.contains('is-open')) return;
      if (e.key === 'Escape') closeActivityModal();
      else if (e.key === 'ArrowLeft') openActivityModal(actModalIdx - 1);
      else if (e.key === 'ArrowRight') openActivityModal(actModalIdx + 1);
    });
    return actModalBackdrop;
  }

  function openActivityModal(idx) {
    if (!galleryItems.length) return;
    actModalIdx = ((idx % galleryItems.length) + galleryItems.length) % galleryItems.length;
    const item = galleryItems[actModalIdx];
    const m = ensureActivityModal();
    const fallbackHero = rootAsset(currentClub.hero.fallbackImage || currentClub.hero.image || 'images/favicon.jpg');

    const img = m.querySelector('#clActModalImg');
    img.src = rootAsset(item.img || fallbackHero);
    img.alt = item.title || '';
    img.onerror = () => {
      if (!img.dataset.fbApplied) {
        img.dataset.fbApplied = '1';
        img.src = rootAsset(item.fallbackImg || fallbackHero);
      }
    };

    m.querySelector('#clActModalCounter').textContent = `${actModalIdx + 1} / ${galleryItems.length}`;
    m.querySelector('#clActModalTag').textContent = item.tag || 'SESSION';
    m.querySelector('#clActModalDate').textContent = item.date || '';
    m.querySelector('#clActModalTitle').textContent = item.title || '';

    const focusEl = m.querySelector('#clActModalFocus');
    if (item.focus) {
      focusEl.innerHTML = `<strong>Session Focus:</strong> ${esc(item.focus)}`;
      focusEl.style.display = 'block';
    } else {
      focusEl.style.display = 'none';
    }

    m.querySelector('#clActModalDesc').textContent = item.desc || '';
    m.querySelector('#clActModalClubName').textContent = `${stripHtml(currentClub.name)} Club · ${activeSchoolCfg.shortName || 'CCWS'}`;
    m.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeActivityModal() {
    if (!actModalBackdrop) return;
    actModalBackdrop.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  function renderGallery(list) {
    if (!galleryField) return;
    galleryItems = Array.isArray(list) ? list : [];
    galleryEls = [];
    galleryField.innerHTML = '';

    if (!galleryItems.length) {
      galleryField.innerHTML = '<p style="padding:32px; color:var(--cl-muted);">Activities will appear here once published.</p>';
      return;
    }

    const fallbackHero = rootAsset(currentClub.hero.fallbackImage || currentClub.hero.image || 'images/favicon.jpg');

    galleryItems.forEach((act, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cl-g3-item';
      btn.setAttribute('aria-label', `Inspect activity: ${act.title}`);

      const fbSrc = rootAsset(act.fallbackImg || fallbackHero);
      const imgUrl = rootAsset(act.img || fbSrc);
      btn.innerHTML = `
        <div class="cl-g3-photo">
          <img src="${esc(imgUrl)}" alt="${esc(act.title)}" style="object-position:${esc(act.imgPos || 'center center')};" loading="lazy" />
        </div>
        <div class="cl-g3-meta">
          <span class="cl-g3-title">${esc(act.title)}</span>
          <span class="cl-g3-tag">${esc(act.tag || 'SESSION')}</span>
        </div>
      `;

      const img = btn.querySelector('img');
      if (img) {
        img.onerror = () => {
          if (!img.dataset.fbApplied) {
            img.dataset.fbApplied = '1';
            img.src = fbSrc;
          }
        };
      }

      btn.addEventListener('click', () => {
        if (galState.dragMoved > 8) return;
        openActivityModal(idx);
      });

      galleryField.appendChild(btn);
      galleryEls.push(btn);
    });

    computeGalleryTarget();
    layoutGalleryFrame();
  }

  if (galleryStage) {
    galleryStage.addEventListener('pointerdown', (e) => {
      if (REDUCED_MOTION()) return;
      galState.isDragging = true;
      galState.dragMoved = 0;
      galState.startX = e.clientX;
      galState.startY = e.clientY;
      galState.startPanX = galState.targetPanX;
      galState.startPanY = galState.targetPanY;
      galleryStage.classList.add('is-dragging');
      scheduleLoop();
    });

    window.addEventListener('pointermove', (e) => {
      if (galState.isDragging) {
        const dx = e.clientX - galState.startX;
        const dy = e.clientY - galState.startY;
        galState.dragMoved = Math.max(galState.dragMoved, Math.hypot(dx, dy));
        galState.targetPanX = Math.max(-180, Math.min(180, galState.startPanX + dx * 0.72));
        galState.targetPanY = Math.max(-110, Math.min(110, galState.startPanY + dy * 0.72));
        scheduleLoop();
      }
    }, { passive: true });

    const endDrag = () => {
      if (!galState.isDragging) return;
      galState.isDragging = false;
      galleryStage.classList.remove('is-dragging');
      galState.targetPanX *= 0.35;
      galState.targetPanY *= 0.35;
      scheduleLoop();
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    if (galPrevBtn) {
      galPrevBtn.addEventListener('click', () => {
        galState.targetManual -= 1;
        galState.targetPanX = 0;
        galState.targetPanY = 0;
        scheduleLoop();
      });
    }
    if (galNextBtn) {
      galNextBtn.addEventListener('click', () => {
        galState.targetManual += 1;
        galState.targetPanX = 0;
        galState.targetPanY = 0;
        scheduleLoop();
      });
    }
  }

  // Unified idle-pausing animation loop across Story Track + Bridges + Gallery
  function scheduleLoop() {
    if (!storyRafId && !document.hidden) {
      storyRafId = requestAnimationFrame(stepLoop);
    }
  }

  const startMs = performance.now();
  function stepLoop(now) {
    storyRafId = 0;
    if (document.hidden) return;
    if (REDUCED_MOTION()) {
      updateStoryDom(0);
      return;
    }

    pointer.x = lerp(pointer.x, pointer.tx, 0.08);
    pointer.y = lerp(pointer.y, pointer.ty, 0.08);
    currentStoryP = lerp(currentStoryP, targetStoryP, 0.12);

    const storyOnScreen = storyTrack
      ? storyTrack.getBoundingClientRect().bottom > -40 && storyTrack.getBoundingClientRect().top < window.innerHeight + 40
      : false;
    const galleryOnScreen = galleryTrack
      ? galleryTrack.getBoundingClientRect().bottom > -40 && galleryTrack.getBoundingClientRect().top < window.innerHeight + 40
      : false;

    if (storyOnScreen) {
      renderLetterPatterns((now - startMs) * 0.001, currentStoryP);
    }
    updateStoryDom(currentStoryP);
    updateSectionTransitions();

    const galActive = layoutGalleryFrame();

    const settling =
      Math.abs(targetStoryP - currentStoryP) > 0.0005 ||
      Math.abs(pointer.tx - pointer.x) > 0.002 ||
      Math.abs(pointer.ty - pointer.y) > 0.002 ||
      galActive;

    if (storyOnScreen || galleryOnScreen || settling) {
      scheduleLoop();
    }
  }

  function computeTargets() {
    if (storyTrack) {
      const maxScroll = Math.max(1, storyTrack.offsetHeight - window.innerHeight);
      targetStoryP = clamp01(((window.scrollY || 0) - storyTrack.offsetTop) / maxScroll);
    }
    computeGalleryTarget();
  }

  window.addEventListener('pointermove', (e) => {
    pointer.tx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointer.ty = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    scheduleLoop();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    computeTargets();
    scheduleLoop();
  }, { passive: true });

  window.addEventListener('resize', () => {
    resizeCanvas();
    computeTargets();
    scheduleLoop();
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) scheduleLoop();
  });

  actDots.forEach((dot) => {
    dot.addEventListener('click', () => {
      const idx = parseInt(dot.dataset.act || '0', 10);
      if (idx === 0 && storyTrack) {
        window.scrollTo({ top: storyTrack.offsetTop, behavior: 'smooth' });
      } else if (idx === 1 && storyTrack) {
        const range = Math.max(1, storyTrack.offsetHeight - window.innerHeight);
        window.scrollTo({ top: storyTrack.offsetTop + range * 0.45, behavior: 'smooth' });
      } else if (idx === 2 && storyTrack) {
        const range = Math.max(1, storyTrack.offsetHeight - window.innerHeight);
        window.scrollTo({ top: storyTrack.offsetTop + range * 0.84, behavior: 'smooth' });
      } else if (idx === 3 && galleryTrack) {
        galleryTrack.scrollIntoView({ behavior: 'smooth' });
      } else if (idx === 4 && ledgerSection) {
        ledgerSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });

  // ─── 4. EXPLORE PARABOLIC SPLIT INDEX MENU DRAWER ────────────────────────
  const menuBtn = document.getElementById('exMenuBtn');
  const indexOverlay = document.getElementById('exIndexOverlay');
  const indexCloseBtn = document.getElementById('exIndexCloseBtn');
  const indexList = document.getElementById('adriIndexList');
  const prevImg = document.getElementById('exMenuPreviewImg');
  const prevTitle = document.getElementById('exMenuPreviewTitle');
  const prevDesc = document.getElementById('exMenuPreviewDesc');
  const prevLink = document.getElementById('exMenuPreviewLink');

  let menuRowClubs = [];

  function setMenuPreview(entry) {
    if (!entry) return;
    if (prevImg) {
      prevImg.src = rootAsset(entry.hero?.image || entry.img || 'images/favicon.jpg');
      prevImg.alt = `${stripHtml(entry.name)} preview`;
    }
    if (prevTitle) prevTitle.textContent = `${stripHtml(entry.name).replace(/\.$/, '')} Club`;
    if (prevDesc) prevDesc.textContent = entry.desc || entry.hero?.description || '';
    if (prevLink) prevLink.href = schoolHref(entry.link || entry.route || 'explore.html');
  }

  function renderSplitMenu(clubsList) {
    if (!indexList) return;
    menuRowClubs = clubsList;
    indexList.innerHTML = '';

    clubsList.forEach((c, i) => {
      const li = document.createElement('li');
      li.className = 'ex-menu-item';
      li.style.setProperty('--row-i', i);

      const label = stripHtml(c.formattedName || c.name).replace(/\.$/, '');
      const charsHtml = label
        .split('')
        .map((ch, k) => `<span class="ex-menu-ch" style="--k:${k}">${ch === ' ' ? '&nbsp;' : esc(ch)}</span>`)
        .join('');

      const a = document.createElement('a');
      a.className = 'ex-menu-row';
      const isActiveClub =
        String(c.clubId || '').toLowerCase() === String(currentClub.clubId || '').toLowerCase();
      if (isActiveClub) a.classList.add('is-focused');
      a.href = schoolHref(c.link || c.route || 'explore.html');
      a.innerHTML = `
        <span class="ex-menu-num">${String(i + 1).padStart(2, '0')}</span>
        <span class="ex-menu-title">${charsHtml}</span>
        <span class="ex-menu-hook">${esc(c.category || c.desc || '')}</span>
      `;

      a.addEventListener('mouseenter', () => {
        indexList.querySelectorAll('.ex-menu-row').forEach((r) => r.classList.remove('is-focused'));
        a.classList.add('is-focused');
        setMenuPreview(c);
      });
      a.addEventListener('focus', () => {
        indexList.querySelectorAll('.ex-menu-row').forEach((r) => r.classList.remove('is-focused'));
        a.classList.add('is-focused');
        setMenuPreview(c);
      });
      a.addEventListener('click', () => closeIndexDrawer());

      li.appendChild(a);
      indexList.appendChild(li);
    });

    const activeMatch =
      clubsList.find((c) => String(c.clubId || '').toLowerCase() === String(currentClub.clubId || '').toLowerCase()) ||
      clubsList[0];
    if (activeMatch) setMenuPreview(activeMatch);
  }

  function openIndexDrawer() {
    if (!indexOverlay) return;
    indexOverlay.classList.add('is-open');
    indexOverlay.setAttribute('aria-hidden', 'false');
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    const focusTarget = indexOverlay.querySelector('.ex-menu-row.is-focused, .ex-menu-row');
    if (focusTarget) setTimeout(() => focusTarget.focus(), 60);
  }

  function closeIndexDrawer() {
    if (!indexOverlay) return;
    indexOverlay.classList.remove('is-open');
    indexOverlay.setAttribute('aria-hidden', 'true');
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.focus();
    }
    document.body.style.overflow = '';
  }

  if (menuBtn) {
    menuBtn.addEventListener('click', () => {
      if (indexOverlay && indexOverlay.classList.contains('is-open')) closeIndexDrawer();
      else openIndexDrawer();
    });
  }
  if (indexCloseBtn) indexCloseBtn.addEventListener('click', closeIndexDrawer);

  document.addEventListener('keydown', (e) => {
    if (!indexOverlay || !indexOverlay.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      closeIndexDrawer();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const rows = Array.from(indexList ? indexList.querySelectorAll('.ex-menu-row') : []);
      if (!rows.length) return;
      e.preventDefault();
      const idx = rows.indexOf(document.activeElement);
      const nextIdx =
        e.key === 'ArrowDown'
          ? (idx + 1) % rows.length
          : (idx - 1 + rows.length) % rows.length;
      rows[nextIdx].focus();
      if (menuRowClubs[nextIdx]) setMenuPreview(menuRowClubs[nextIdx]);
    }
  });

  // Club Finder AI triggers from Menu Footer & Ledger
  const chatPanelEl = document.getElementById('chatPanel');
  const menuAiTrigger = document.getElementById('exMenuAiTrigger');
  const ledgerAiTrigger = document.getElementById('clLedgerAiBtn');
  function openAiPanel() {
    closeIndexDrawer();
    if (chatPanelEl) chatPanelEl.classList.add('active');
    const inp = document.getElementById('chatInput');
    if (inp) setTimeout(() => inp.focus(), 140);
  }
  if (menuAiTrigger) menuAiTrigger.addEventListener('click', openAiPanel);
  if (ledgerAiTrigger) ledgerAiTrigger.addEventListener('click', openAiPanel);

  // Initial synchronous boot
  renderClubContent();
  renderGallery(currentClub.activities);
  if (window.CCWS_CLUB_CATALOG) {
    renderSplitMenu(
      Object.values(window.CCWS_CLUB_CATALOG).map((entry) => ({
        clubId: entry.clubId,
        name: entry.name,
        category: entry.category,
        desc: entry.hero.description,
        img: entry.hero.image,
        link: entry.route
      }))
    );
  }
  computeTargets();
  scheduleLoop();

  // ─── 5. WHITE-LABEL & CLUB METADATA HYDRATION (SCHOOL ONLY, ZERO SEWA) ──
  const qs = activeSchoolSlug ? `?school=${encodeURIComponent(activeSchoolSlug)}` : '';

  (async function hydrateWhiteLabel() {
    try {
      let cfg = {};
      if (typeof window.ccwsApplySchoolBranding === 'function') {
        cfg = (await window.ccwsApplySchoolBranding()) || {};
      } else {
        const res = await fetch(`/api/public/school-config${qs}`);
        cfg = res.ok ? await res.json() : {};
        const root = document.documentElement;
        if (cfg.primaryColor) root.style.setProperty('--brand-primary', cfg.primaryColor);
        if (cfg.accentColor) root.style.setProperty('--brand-accent', cfg.accentColor);
        if (cfg.goldColor) root.style.setProperty('--brand-gold', cfg.goldColor);
        if (cfg.schoolName) {
          document.querySelectorAll('[data-brand-school-name]').forEach((el) => {
            el.textContent = cfg.schoolName;
          });
        }
        if (cfg.shortName) {
          document.querySelectorAll('[data-brand-short-name]').forEach((el) => {
            el.textContent = cfg.shortName;
          });
        }
      }

      const previewName = urlParams.get('previewName');
      const previewPrimary = urlParams.get('previewPrimary');
      const previewAccent = urlParams.get('previewAccent');
      if (previewName) {
        cfg.schoolName = previewName.trim().slice(0, 120);
        cfg.shortName = cfg.schoolName.split(/\s+/).slice(0, 2).join(' ');
      } else if (window.__ccSchoolBranding && window.__ccSchoolBranding.schoolName) {
        cfg = { ...cfg, ...window.__ccSchoolBranding };
      }
      if (previewPrimary && /^#[0-9a-f]{3,6}$/i.test(previewPrimary)) cfg.primaryColor = previewPrimary;
      if (previewAccent && /^#[0-9a-f]{3,6}$/i.test(previewAccent)) cfg.accentColor = previewAccent;

      activeSchoolCfg = { ...activeSchoolCfg, ...cfg };
      const termEl = document.getElementById('clActiveTermPill');
      if (termEl) {
        const sName = activeSchoolCfg.shortName || 'CCWS';
        termEl.textContent = activeSchoolCfg.activeTerm
          ? `${sName} · ${activeSchoolCfg.activeTerm}`
          : `${sName} Student Society`;
      }
      document.title = `${stripHtml(currentClub.name)} Club — ${activeSchoolCfg.shortName || 'CCWS'} Clubs`;
      scheduleLoop();
    } catch (_) {}
  })();

  fetch(`/api/clubs${qs}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((clubsData) => {
      if (!Array.isArray(clubsData) || !clubsData.length) return;
      renderSplitMenu(clubsData);

      const liveClub = clubsData.find((c) => {
        const id = String(c.clubId || '').toLowerCase();
        const link = String(c.link || '').toLowerCase();
        const target = String(requestedSlug || '').toLowerCase();
        return (
          id === target ||
          (currentClub.aliases && currentClub.aliases.includes(id)) ||
          (link && link.includes(target))
        );
      });

      if (liveClub) {
        if (!window.ccwsResolveClubCatalog || !window.ccwsResolveClubCatalog(requestedSlug)) {
          currentClub = window.ccwsBuildGenericClubEntry(requestedSlug, liveClub);
        }
        if (liveClub.color) currentClub.accent = liveClub.color;
        if (liveClub.mentorName) currentClub.details.mentorName = liveClub.mentorName;
        if (liveClub.day) currentClub.details.days = liveClub.day;
        if (liveClub.timings) currentClub.details.timing = liveClub.timings;
        if (liveClub.grades) currentClub.details.grades = liveClub.grades;
        if (liveClub.formattedName) currentClub.displayHtml = liveClub.formattedName;
        renderClubContent();
        scheduleLoop();
      }
    })
    .catch(() => {});
})();

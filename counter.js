/* ============================================================
   counter.js — Animated Spring Counter & Live Clock (Vanilla JS)
   Ported from React Bits Counter-JS-CSS for Ayush OS Portfolio

   MAIN SECTIONS:
   1. Number Formatting & Digit Slot Decomposition
   2. createCounter() — Spring Physics, Mask & SVG Motion Blur
   3. initLiveClock() — Mounts HH:MM:SS Counters in Top-Right Clock
   ============================================================ */

const ROOT = 'counter';
const SR = 'counter__sr';
const ROW = 'counter__row';
const AFFIX = 'counter__affix';
const DIGIT = 'counter__digit';
const SIZER = 'counter__sizer';
const WINDOW = 'counter__window';
const STRIP = 'counter__strip';
const NUMERAL = 'counter__numeral';
const SYMBOL = 'counter__symbol';
const SYMBOL_TEXT = 'counter__symbol-text';
const BLUR = 'counter__blur';
const MEASURE = 'counter__measure';

const TAU = Math.PI * 2;
const NUMERIC = new Set(['integer', 'group', 'decimal', 'fraction']);
const DIRECTIONS = ['auto', 'up', 'down', 'shortest'];
const MASK =
  'linear-gradient(to bottom, rgba(0, 0, 0, 0) 0, rgba(0, 0, 0, 0.0355) calc(var(--counter-fade, 0em) * 0.1667), rgba(0, 0, 0, 0.2099) calc(var(--counter-fade, 0em) * 0.3333), rgba(0, 0, 0, 0.5) calc(var(--counter-fade, 0em) * 0.5), rgba(0, 0, 0, 0.7901) calc(var(--counter-fade, 0em) * 0.6667), rgba(0, 0, 0, 0.9645) calc(var(--counter-fade, 0em) * 0.8333), #000 var(--counter-fade, 0em), #000 calc(100% - var(--counter-fade, 0em)), rgba(0, 0, 0, 0.9645) calc(100% - var(--counter-fade, 0em) * 0.8333), rgba(0, 0, 0, 0.7901) calc(100% - var(--counter-fade, 0em) * 0.6667), rgba(0, 0, 0, 0.5) calc(100% - var(--counter-fade, 0em) * 0.5), rgba(0, 0, 0, 0.2099) calc(100% - var(--counter-fade, 0em) * 0.3333), rgba(0, 0, 0, 0.0355) calc(100% - var(--counter-fade, 0em) * 0.1667), rgba(0, 0, 0, 0) 100%)';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mod = (value, base) => ((value % base) + base) % base;
const wrap = offset => mod(offset + 5, 10) - 5;

const prefersReduced = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);

const stepBetween = (from, to, direction) => {
  const up = mod(to - from, 10);
  if (direction === 'up') return up;
  if (direction === 'down') return up === 0 ? 0 : up - 10;
  return up > 5 ? up - 10 : up;
};

const createFormatter = (locale, options) => {
  try {
    return new Intl.NumberFormat(locale, options);
  } catch {
    return new Intl.NumberFormat('en-US');
  }
};

const digitsFor = formatter => {
  const { locale, numberingSystem } = formatter.resolvedOptions();
  const plain = createFormatter(locale, { numberingSystem, useGrouping: false });
  return Array.from({ length: 10 }, (_, digit) => plain.format(digit));
};

const slotsFor = (formatter, digits, value) => {
  const parts = formatter.formatToParts(value);
  let first = -1;
  let last = -1;
  let place = 0;
  parts.forEach((part, index) => {
    if (!NUMERIC.has(part.type)) return;
    if (first < 0) first = index;
    last = index;
    if (part.type === 'integer') place += [...part.value].length;
  });
  let fraction = 0;
  const counts = {};
  const slots = [];
  parts.forEach((part, index) => {
    if (part.type === 'integer' || part.type === 'fraction') {
      [...part.value].forEach(char => {
        const digit = Math.max(0, digits.indexOf(char));
        if (part.type === 'integer') {
          place -= 1;
          slots.push({ key: `i${place}`, kind: 'digit', digit, text: '', rank: -2 * place });
        } else {
          slots.push({ key: `f${fraction}`, kind: 'digit', digit, text: '', rank: 1 + fraction });
          fraction += 1;
        }
      });
    } else if (part.type === 'group') {
      slots.push({ key: `g${place}`, kind: 'symbol', digit: 0, text: part.value, rank: 1 - 2 * place });
    } else if (part.type === 'decimal') {
      slots.push({ key: 'd', kind: 'symbol', digit: 0, text: part.value, rank: 0.5 });
    } else {
      const before = first < 0 || index < first;
      const name = `${before ? 'p' : 's'}-${part.type}`;
      counts[name] = (counts[name] || 0) + 1;
      slots.push({
        key: `${name}-${counts[name]}`,
        kind: 'symbol',
        digit: 0,
        text: part.value,
        rank: before ? -10000 - (first - index) : 10000 + (index - last)
      });
    }
  });
  return slots;
};

const makeItem = (slot, position, shown) => ({
  kind: slot.kind,
  rank: slot.rank,
  pos: position,
  vel: 0,
  target: position,
  shown,
  shownVel: 0,
  shownTarget: shown,
  wait: 0,
  exiting: false,
  natural: 0,
  el: null,
  sizer: null,
  numerals: null,
  strip: null,
  blur: null,
  filter: '',
  blurred: false
});

let counterIdSeq = 0;

export function createCounter(container, options = {}) {
  const {
    value = 0,
    locale = 'en-US',
    format = {},
    decimals,
    minDigits = 1,
    prefix,
    suffix,
    direction = 'auto',
    duration = 0.7,
    bounce = 0.2,
    stagger = 0.04,
    motionBlur = true,
    intro = true,
    fade = 0.3,
    fontSize = 'inherit',
    fontWeight = 'inherit',
    textColor = 'inherit',
    gap = 0,
    padding = 0,
    tabular = true,
    className = ''
  } = options;

  const blurId = `counter-blur-${++counterIdSeq}`;
  let amount = typeof value === 'number' ? (Object.is(value, -0) ? 0 : value) : Number(value);

  const fmtOptions = { ...format };
  if (decimals !== undefined) {
    const fixed = clamp(Math.round(decimals), 0, 20);
    fmtOptions.minimumFractionDigits = fixed;
    fmtOptions.maximumFractionDigits = fixed;
  }
  if (minDigits > 1) fmtOptions.minimumIntegerDigits = clamp(Math.round(minDigits), 1, 21);

  const formatter = createFormatter(locale, fmtOptions);
  const digits = digitsFor(formatter);

  const settings = {
    direction: DIRECTIONS.includes(direction) ? direction : 'auto',
    duration: Math.max(0.05, duration),
    bounce: clamp(bounce, 0, 0.9),
    stagger: Math.max(0, stagger),
    motionBlur,
    tabular
  };

  const root = document.createElement('span');
  root.className = [ROOT, className].filter(Boolean).join(' ');
  root.style.fontSize = typeof fontSize === 'number' ? `${fontSize}px` : fontSize;
  root.style.fontWeight = String(fontWeight);
  root.style.color = textColor;
  if (tabular) root.style.fontVariantNumeric = 'tabular-nums';
  root.style.setProperty('--counter-fade', `${Math.max(0, fade)}em`);
  root.style.setProperty('--counter-gap', `${Math.max(0, gap)}px`);
  root.style.setProperty('--counter-padding', `${Math.max(0, padding)}px`);

  const sr = document.createElement('span');
  sr.className = SR;
  root.appendChild(sr);

  const row = document.createElement('span');
  row.className = ROW;
  row.setAttribute('aria-hidden', 'true');
  root.appendChild(row);

  const addAffix = text => {
    if (text === undefined || text === null || text === false) return null;
    const span = document.createElement('span');
    span.className = AFFIX;
    span.textContent = String(text);
    return span;
  };

  const prefixNode = addAffix(prefix);
  const suffixNode = addAffix(suffix);
  if (prefixNode) row.appendChild(prefixNode);
  if (suffixNode) row.appendChild(suffixNode);

  const measureRow = document.createElement('span');
  measureRow.className = MEASURE;
  measureRow.setAttribute('aria-hidden', 'true');
  digits.forEach(char => {
    const s = document.createElement('span');
    s.textContent = char;
    measureRow.appendChild(s);
  });
  root.appendChild(measureRow);
  container.appendChild(root);

  const e = { items: new Map(), raf: 0, last: 0, value: amount, widths: [], em: 16 };
  const svgNS = 'http://www.w3.org/2000/svg';

  const createSlotElement = slot => {
    const el = document.createElement('span');
    el.dataset.slot = slot.key;

    if (slot.kind === 'digit') {
      el.className = DIGIT;

      const sizer = document.createElement('span');
      sizer.className = SIZER;
      sizer.textContent = digits[slot.digit];
      el.appendChild(sizer);

      const win = document.createElement('span');
      win.className = WINDOW;
      win.style.maskImage = MASK;
      win.style.webkitMaskImage = MASK;

      const strip = document.createElement('span');
      strip.className = STRIP;

      const numerals = digits.map((char, n) => {
        const num = document.createElement('span');
        num.className = NUMERAL;
        num.textContent = char;
        num.style.transform = `translateY(${wrap(n - slot.digit) * 100}%)`;
        strip.appendChild(num);
        return num;
      });

      win.appendChild(strip);
      el.appendChild(win);

      let blurNode = null;
      const filterId = `${blurId}-${slot.key}`;
      if (settings.motionBlur) {
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', BLUR);
        svg.setAttribute('aria-hidden', 'true');
        const filter = document.createElementNS(svgNS, 'filter');
        filter.setAttribute('id', filterId);
        filter.setAttribute('x', '-10%');
        filter.setAttribute('y', '-50%');
        filter.setAttribute('width', '120%');
        filter.setAttribute('height', '200%');
        filter.setAttribute('color-interpolation-filters', 'sRGB');
        blurNode = document.createElementNS(svgNS, 'feGaussianBlur');
        blurNode.setAttribute('stdDeviation', '0 0');
        filter.appendChild(blurNode);
        svg.appendChild(filter);
        el.appendChild(svg);
      }

      return { el, sizer, numerals, strip, blur: blurNode, filter: filterId };
    }

    el.className = SYMBOL;
    const text = document.createElement('span');
    text.className = SYMBOL_TEXT;
    text.textContent = slot.text;
    el.appendChild(text);
    return { el };
  };

  const paint = item => {
    const el = item.el;
    if (!el) return;
    const shown = clamp(item.shown, 0, 1);
    const resting = item.pos === item.target && item.vel === 0;
    if (item.kind === 'digit') {
      item.numerals?.forEach((numeral, n) => {
        numeral.style.transform = `translateY(${(wrap(n - item.pos) * 100).toFixed(3)}%)`;
      });
      if (shown >= 1 && (settings.tabular || resting)) {
        el.style.width = '';
      } else {
        const at = mod(item.pos, 10);
        const low = Math.floor(at);
        const from = e.widths[low % 10] ?? 0;
        const to = e.widths[(low + 1) % 10] ?? from;
        el.style.width = `${((from + (to - from) * (at - low)) * shown).toFixed(2)}px`;
      }
      if (item.blur && item.strip) {
        const radius = settings.motionBlur ? clamp((Math.abs(item.vel) - 3) * 0.006, 0, 0.09) * e.em : 0;
        if (radius > 0.25) {
          item.blur.setAttribute('stdDeviation', `0 ${radius.toFixed(2)}`);
          if (!item.blurred) {
            item.strip.style.filter = `url(#${item.filter})`;
            item.blurred = true;
          }
        } else if (item.blurred) {
          item.strip.style.filter = '';
          item.blurred = false;
        }
      }
    } else {
      el.style.width = shown >= 1 ? '' : `${(item.natural * shown).toFixed(2)}px`;
    }
    el.style.setProperty('--counter-shown', shown >= 1 ? '' : shown.toFixed(3));
  };

  const syncDomOrder = slots => {
    const allSlots = [...e.items.entries()]
      .sort((a, b) => a[1].rank - b[1].rank)
      .map(([key, item]) => ({ key, item }));

    const frag = document.createDocumentFragment();
    if (prefixNode) frag.appendChild(prefixNode);
    allSlots.forEach(({ key, item }) => {
      if (!item.el) {
        const slot = slots.find(s => s.key === key) ?? { key, kind: item.kind, digit: 0, text: '' };
        const created = createSlotElement(slot);
        item.el = created.el;
        item.sizer = created.sizer ?? null;
        item.numerals = created.numerals ?? null;
        item.strip = created.strip ?? null;
        item.blur = created.blur ?? null;
        item.filter = created.filter ?? '';
      } else if (item.sizer) {
        const slot = slots.find(s => s.key === key);
        if (slot) item.sizer.textContent = digits[slot.digit];
      }
      frag.appendChild(item.el);
      if (item.kind !== 'digit' && (item.shown < 1 || item.shownTarget < 1) && !item.natural) {
        item.natural = item.el.firstElementChild?.getBoundingClientRect().width ?? 0;
      }
      paint(item);
    });
    if (suffixNode) frag.appendChild(suffixNode);
    row.appendChild(frag);
  };

  const frame = now => {
    e.raf = 0;
    const elapsed = clamp((now - e.last) / 1000, 0, 1 / 20);
    e.last = now;
    const reduced = prefersReduced();
    const omega = TAU / settings.duration;
    const zeta = 1 - settings.bounce;
    const presence = TAU / (settings.duration * 0.85);
    const done = [];
    let busy = false;

    e.items.forEach((item, key) => {
      if (reduced) {
        item.wait = 0;
        item.pos = item.target;
        item.vel = 0;
        item.shown = item.shownTarget;
        item.shownVel = 0;
      } else {
        let left = elapsed;
        if (item.wait > 0) {
          const used = Math.min(item.wait, left);
          item.wait -= used;
          left -= used;
        }
        if (left > 0) {
          const steps = Math.ceil(left * 240);
          const dt = left / steps;
          for (let i = 0; i < steps; i++) {
            item.vel += (-omega * omega * (item.pos - item.target) - 2 * zeta * omega * item.vel) * dt;
            item.pos += item.vel * dt;
            item.shownVel +=
              (-presence * presence * (item.shown - item.shownTarget) - 2 * presence * item.shownVel) * dt;
            item.shown += item.shownVel * dt;
          }
        }
      }
      const settled =
        item.wait <= 0 &&
        Math.abs(item.pos - item.target) < 0.002 &&
        Math.abs(item.vel) < 0.02 &&
        Math.abs(item.shown - item.shownTarget) < 0.002 &&
        Math.abs(item.shownVel) < 0.02;
      if (settled) {
        item.target = mod(Math.round(item.target), 10);
        item.pos = item.target;
        item.vel = 0;
        item.shown = item.shownTarget;
        item.shownVel = 0;
        if (item.exiting) done.push(key);
      } else {
        busy = true;
      }
      paint(item);
    });

    if (done.length) {
      done.forEach(key => {
        const item = e.items.get(key);
        item?.el?.remove();
        e.items.delete(key);
      });
    }
    if (busy) e.raf = requestAnimationFrame(frame);
  };

  const kick = () => {
    if (e.raf || typeof window === 'undefined') return;
    e.last = performance.now();
    e.raf = requestAnimationFrame(frame);
  };

  const measure = () => {
    e.widths = [...measureRow.children].map(child => child.getBoundingClientRect().width);
    e.em = parseFloat(getComputedStyle(root).fontSize) || 16;
  };
  measure();
  document.fonts?.ready?.then(measure).catch(() => {});

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(measureRow);
  }

  // Initial mount
  const initialSlots = slotsFor(formatter, digits, amount);
  sr.textContent = `${prefix ?? ''}${formatter.format(amount)}${suffix ?? ''}`;
  initialSlots.forEach(slot => e.items.set(slot.key, makeItem(slot, slot.kind === 'digit' ? slot.digit : 0, 1)));
  syncDomOrder(initialSlots);

  let introObserver = null;
  if (intro && !prefersReduced()) {
    const spin = () => {
      const turn = settings.direction === 'down' ? -10 : 10;
      [...e.items.values()]
        .filter(item => item.kind === 'digit' && !item.exiting)
        .sort((a, b) => a.rank - b.rank)
        .forEach((item, order) => {
          item.target += turn;
          item.wait = order * settings.stagger;
        });
      kick();
    };
    if (typeof IntersectionObserver === 'undefined') {
      spin();
    } else {
      introObserver = new IntersectionObserver(
        entries => {
          if (!entries.some(entry => entry.isIntersecting)) return;
          introObserver?.disconnect();
          spin();
        },
        { threshold: 0.5 }
      );
      introObserver.observe(root);
    }
  }

  const setValue = nextValue => {
    const nextAmount = typeof nextValue === 'number' ? (Object.is(nextValue, -0) ? 0 : nextValue) : Number(nextValue);
    if (nextAmount === amount) return;
    const previous = amount;
    amount = nextAmount;
    e.value = nextAmount;
    sr.textContent = `${prefix ?? ''}${formatter.format(nextAmount)}${suffix ?? ''}`;

    const slots = slotsFor(formatter, digits, nextAmount);
    const trend =
      settings.direction !== 'auto'
        ? settings.direction
        : Math.abs(nextAmount) > Math.abs(previous)
          ? 'up'
          : Math.abs(nextAmount) < Math.abs(previous)
            ? 'down'
            : 'shortest';

    const nextKeys = new Set(slots.map(slot => slot.key));
    const moving = [];

    slots.forEach(slot => {
      let item = e.items.get(slot.key);
      if (!item) {
        item = makeItem(slot, 0, 0);
        e.items.set(slot.key, item);
      }
      item.exiting = false;
      item.shownTarget = 1;
      item.rank = slot.rank;
      if (slot.kind !== 'digit') return;
      const step = stepBetween(mod(Math.round(item.target), 10), slot.digit, trend);
      if (step !== 0 || item.shown < 1) {
        item.target += step;
        moving.push(item);
      }
    });

    e.items.forEach((item, key) => {
      if (nextKeys.has(key) || item.exiting) return;
      item.exiting = true;
      item.shownTarget = 0;
      if (item.kind !== 'digit') return;
      item.target += stepBetween(mod(Math.round(item.target), 10), 0, trend);
      moving.push(item);
    });

    moving
      .sort((a, b) => b.rank - a.rank)
      .forEach((item, order) => {
        item.wait = order * settings.stagger;
      });

    e.items.forEach((item, key) => {
      if (item.kind !== 'symbol' || key[0] !== 'g') return;
      const owner = e.items.get(`i${key.slice(1)}`);
      if (owner && (owner.shown < 1 || owner.shownTarget < 1)) item.wait = owner.wait;
    });

    syncDomOrder(slots);
    kick();
  };

  return {
    root,
    setValue,
    destroy() {
      cancelAnimationFrame(e.raf);
      resizeObserver?.disconnect();
      introObserver?.disconnect();
      root.remove();
    }
  };
}

// ------------------------------------------------------------
// 3. LIVE CLOCK — Mounts HH:MM:SS rolling counters in #live-clock
// ------------------------------------------------------------
function initLiveClock() {
  const clockEl = document.getElementById('live-clock');
  if (!clockEl) return;

  clockEl.dataset.counterManaged = 'true';
  clockEl.innerHTML = '';

  const wrap = document.createElement('span');
  wrap.className = 'live-clock-wrap';

  const dateSpan = document.createElement('span');
  dateSpan.className = 'live-clock-date';

  const timeWrap = document.createElement('span');
  timeWrap.className = 'live-clock-time';

  const sep1 = document.createElement('span');
  sep1.className = 'live-clock-sep';
  sep1.textContent = ':';

  const sep2 = document.createElement('span');
  sep2.className = 'live-clock-sep';
  sep2.textContent = ':';

  const hoursHost = document.createElement('span');
  const minsHost = document.createElement('span');
  const secsHost = document.createElement('span');

  timeWrap.append(hoursHost, sep1, minsHost, sep2, secsHost);
  wrap.append(dateSpan, timeWrap);
  clockEl.appendChild(wrap);

  const now = new Date();
  const sharedOpts = {
    direction: 'auto',
    duration: 0.7,
    bounce: 0.2,
    stagger: 0.04,
    fade: 0.3,
    gap: 0,
    decimals: 0,
    minDigits: 2,
    motionBlur: true,
    intro: true,
    tabular: true
  };

  const hoursCounter = createCounter(hoursHost, { ...sharedOpts, value: now.getHours() });
  const minsCounter = createCounter(minsHost, { ...sharedOpts, value: now.getMinutes() });
  const secsCounter = createCounter(secsHost, { ...sharedOpts, value: now.getSeconds() });

  const update = () => {
    const d = new Date();
    dateSpan.textContent = d.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
    hoursCounter.setValue(d.getHours());
    minsCounter.setValue(d.getMinutes());
    secsCounter.setValue(d.getSeconds());
  };

  update();
  setInterval(update, 1000);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initLiveClock);
} else {
  initLiveClock();
}

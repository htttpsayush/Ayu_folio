/* ============================================================
   hold-button.js — Hold-to-Confirm Button (Vanilla JS)
   Ported from React Bits HoldButton for Ayush OS Portfolio

   MAIN SECTIONS:
   1. createHoldButton() — Progress Animation, Wave Fill & Input Handlers
   2. initResumeDownloadButton() — Mounts HoldButton in Resume Window Header
   ============================================================ */

const TAP_MS = 250;
const HIT_PAD = 10;
const LINEAR = t => t;
const EASE_OUT = t => 1 - Math.pow(1 - t, 3);

let holdBtnSeq = 0;

// ------------------------------------------------------------
// 1. HOLD BUTTON ENGINE
// ------------------------------------------------------------
export function createHoldButton(container, options = {}) {
  const {
    label = 'Hold to confirm',
    doneLabel = 'Done',
    iconSvg = '',
    doneIconSvg = '',
    backgroundColor = '#27272a',
    fillColor = '#5227FF',
    textColor = '#f5f5f5',
    fillTextColor = '#ffffff',
    size = 'md',
    radius = 14,
    fillDirection = 'right',
    holdTime = 2000,
    releaseTime = 200,
    pressScale = 0.97,
    wave = true,
    waveAmplitude = 6,
    glow = true,
    resetAfter = 1200,
    disabled = false,
    onHold,
    onTap,
    className = ''
  } = options;

  const hintId = `hb-hint-${++holdBtnSeq}`;
  const direction = fillDirection === 'up' ? 'up' : 'right';

  let phase = 'idle';
  let inputKind = null;
  let pointerId = null;
  let gestureStart = 0;
  let gestureRect = null;
  let completeTimer = 0;
  let resetTimer = 0;

  const motion = { raf: 0, p: 0, from: 0, to: 0, start: 0 };

  const button = document.createElement('button');
  button.type = 'button';
  button.disabled = disabled;
  button.className = `hold-button hold-button--${size}${className ? ` ${className}` : ''}`;
  button.dataset.phase = 'idle';
  button.dataset.direction = direction;
  if (glow) button.dataset.glow = 'true';
  button.setAttribute('aria-describedby', hintId);

  button.style.setProperty('--hb-radius', `${radius}px`);
  button.style.setProperty('--hb-bg', backgroundColor);
  button.style.setProperty('--hb-fill', fillColor);
  button.style.setProperty('--hb-text', textColor);
  button.style.setProperty('--hb-fill-text', fillTextColor);
  button.style.setProperty('--hb-hold', `${holdTime}ms`);
  button.style.setProperty('--hb-cycles', String(holdTime / 1100));
  button.style.setProperty('--hb-release', `${releaseTime}ms`);
  button.style.setProperty('--hb-press', String(pressScale));
  button.style.setProperty('--hb-wave', `${wave ? waveAmplitude : 0}px`);

  const buildLabels = () => {
    const wrap = document.createElement('span');
    wrap.className = 'hold-button__label';

    const idleSpan = document.createElement('span');
    idleSpan.className = 'hold-button__idle';
    if (iconSvg) {
      const iconWrap = document.createElement('span');
      iconWrap.className = 'hold-button__icon';
      iconWrap.innerHTML = iconSvg;
      idleSpan.appendChild(iconWrap);
    }
    idleSpan.appendChild(document.createTextNode(label));

    const doneSpan = document.createElement('span');
    doneSpan.className = 'hold-button__done';
    doneSpan.setAttribute('aria-hidden', 'true');
    if (doneIconSvg) {
      const doneIconWrap = document.createElement('span');
      doneIconWrap.className = 'hold-button__icon';
      doneIconWrap.innerHTML = doneIconSvg;
      doneSpan.appendChild(doneIconWrap);
    }
    doneSpan.appendChild(document.createTextNode(doneLabel));

    wrap.append(idleSpan, doneSpan);
    return { wrap, idleSpan, doneSpan };
  };

  const pulse = document.createElement('span');
  pulse.className = 'hold-button__pulse';
  pulse.setAttribute('aria-hidden', 'true');

  const baseLabels = buildLabels();

  const clip = document.createElement('span');
  clip.className = 'hold-button__clip';
  clip.setAttribute('aria-hidden', 'true');

  const fill = document.createElement('span');
  fill.className = 'hold-button__fill';
  const fillLabels = buildLabels();
  fillLabels.wrap.classList.add('hold-button__label--fill');
  fill.appendChild(fillLabels.wrap);

  const crest = document.createElement('span');
  crest.className = 'hold-button__crest';
  crest.setAttribute('aria-hidden', 'true');
  const crestLabels = buildLabels();
  crestLabels.wrap.classList.add('hold-button__label--fill');
  crest.appendChild(crestLabels.wrap);

  clip.append(fill, crest);

  const srHint = document.createElement('span');
  srHint.id = hintId;
  srHint.className = 'hold-button__sr';
  srHint.textContent = `Press and hold for ${Math.round(holdTime / 100) / 10} seconds to confirm`;

  button.append(pulse, baseLabels.wrap, clip, srHint);
  container.appendChild(button);

  const labelGroups = [baseLabels, fillLabels, crestLabels];

  const go = (nextPhase, kind = null) => {
    phase = nextPhase;
    inputKind = kind;
    button.dataset.phase = nextPhase;
    if (kind) button.dataset.input = kind;
    else delete button.dataset.input;

    labelGroups.forEach(({ idleSpan, doneSpan }) => {
      idleSpan.setAttribute('aria-hidden', String(nextPhase === 'done'));
      doneSpan.setAttribute('aria-hidden', String(nextPhase !== 'done'));
    });
  };

  const clearTimers = () => {
    clearTimeout(completeTimer);
    clearTimeout(resetTimer);
  };

  const drive = (to, duration, ease) => {
    cancelAnimationFrame(motion.raf);
    motion.from = motion.p;
    motion.to = to;
    motion.start = performance.now();

    const step = now => {
      const t = duration > 0 ? Math.min(1, (now - motion.start) / duration) : 1;
      motion.p = motion.from + (motion.to - motion.from) * ease(t);
      button.style.setProperty('--hb-p', motion.p.toFixed(4));
      if (t < 1) {
        motion.raf = requestAnimationFrame(step);
        return;
      }
      motion.raf = 0;
      if (motion.to === 1) complete();
    };
    motion.raf = requestAnimationFrame(step);
  };

  const complete = () => {
    if (phase !== 'holding') return;
    if (performance.now() - gestureStart < holdTime - 50) return;
    clearTimers();
    go('done', inputKind);
    onHold?.();
    if (resetAfter > 0) {
      resetTimer = setTimeout(() => {
        go('idle');
        drive(0, releaseTime, EASE_OUT);
      }, resetAfter);
    }
  };

  const begin = kind => {
    if (button.disabled || phase !== 'idle') return false;
    gestureStart = performance.now();
    gestureRect = button.getBoundingClientRect();
    go('holding', kind);
    drive(1, holdTime, LINEAR);
    completeTimer = setTimeout(complete, holdTime + 100);
    return true;
  };

  const release = ({ drifted = false } = {}) => {
    if (phase !== 'holding') return;
    clearTimers();
    const held = performance.now() - gestureStart;
    go('idle');
    drive(0, releaseTime, EASE_OUT);
    if (!drifted && held < TAP_MS) onTap?.();
  };

  const endPointer = (e, opts) => {
    if (e.pointerId !== pointerId) return;
    pointerId = null;
    try {
      if (button.hasPointerCapture(e.pointerId)) button.releasePointerCapture(e.pointerId);
    } catch {}
    release(opts);
  };

  // Prevent parent window header (.handle) from starting a drag while holding button
  button.addEventListener('mousedown', e => e.stopPropagation());
  button.addEventListener('pointerdown', e => {
    e.stopPropagation();
    if (e.button !== 0 || !e.isPrimary || pointerId !== null) return;
    if (!begin('pointer')) return;
    pointerId = e.pointerId;
    try {
      button.setPointerCapture(e.pointerId);
    } catch {}
  });

  button.addEventListener('pointermove', e => {
    if (e.pointerId !== pointerId || !gestureRect) return;
    const out =
      e.clientX < gestureRect.left - HIT_PAD ||
      e.clientX > gestureRect.right + HIT_PAD ||
      e.clientY < gestureRect.top - HIT_PAD ||
      e.clientY > gestureRect.bottom + HIT_PAD;
    if (out) endPointer(e, { drifted: true });
  });

  button.addEventListener('pointerup', e => endPointer(e));
  button.addEventListener('pointercancel', e => endPointer(e, { drifted: true }));
  button.addEventListener('lostpointercapture', e => endPointer(e, { drifted: true }));
  button.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'touch') endPointer(e, { drifted: true });
  });

  button.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (inputKind === 'key') release({ drifted: true });
      return;
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!e.repeat) begin('key');
    }
  });

  button.addEventListener('keyup', e => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (inputKind === 'key') release();
    }
  });

  button.addEventListener('contextmenu', e => e.preventDefault());

  const cancelOnBlur = () => {
    if (phase === 'holding') release({ drifted: true });
  };
  const onVisibility = () => {
    if (document.hidden) cancelOnBlur();
  };
  window.addEventListener('blur', cancelOnBlur);
  document.addEventListener('visibilitychange', onVisibility);

  const measure = () => {
    button.style.setProperty('--hb-w', `${button.offsetWidth}px`);
    button.style.setProperty('--hb-h', `${button.offsetHeight}px`);
  };
  measure();
  let ro = null;
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(measure);
    ro.observe(button);
  }

  return {
    button,
    destroy() {
      clearTimers();
      cancelAnimationFrame(motion.raf);
      window.removeEventListener('blur', cancelOnBlur);
      document.removeEventListener('visibilitychange', onVisibility);
      ro?.disconnect();
      button.remove();
    }
  };
}

// ------------------------------------------------------------
// 2. RESUME WINDOW — Mount Hold-to-Download Button
// ------------------------------------------------------------
function initResumeDownloadButton() {
  const host = document.getElementById('resume-hold-download');
  if (!host) return;

  const downloadIcon =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
  const checkIcon =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  createHoldButton(host, {
    label: 'Hold to Download',
    doneLabel: 'Downloaded',
    iconSvg: downloadIcon,
    doneIconSvg: checkIcon,
    backgroundColor: '#27272a',
    fillColor: '#5227FF',
    textColor: '#f5f5f5',
    fillTextColor: '#ffffff',
    size: 'sm',
    radius: 10,
    fillDirection: 'right',
    holdTime: 2000,
    releaseTime: 200,
    pressScale: 0.97,
    wave: true,
    waveAmplitude: 6,
    glow: true,
    resetAfter: 1200,
    onHold: () => {
      const link = document.createElement('a');
      link.href = 'Ayush_Resume.pdf';
      link.download = 'Ayush_Resume.pdf';
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initResumeDownloadButton);
} else {
  initResumeDownloadButton();
}

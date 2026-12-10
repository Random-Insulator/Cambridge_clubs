import { escHtml } from '../core/api-client.js';

let confirmResolver = null;
let activeSelectTrigger = null;
let activeNativeSelect = null;

const closeCallbacks = new Set();

export function registerEscClose(fn) {
  if (typeof fn === 'function') closeCallbacks.add(fn);
}

export function openPortalLightbox(images, initialIdx = 0) {
  if (!images || !images.length) return;
  const list = images.map(item => typeof item === 'string' ? { img: item, title: '' } : item);

  const modal = document.getElementById('portalLightbox');
  if (!modal) return;
  const imgEl = document.getElementById('plbImg');
  const capEl = document.getElementById('plbCaption');
  const countEl = document.getElementById('plbCounter');
  const prevBtn = document.getElementById('plbPrev');
  const nextBtn = document.getElementById('plbNext');
  const closeBtn = document.getElementById('plbClose');

  let curIdx = initialIdx;

  function renderSlide(idx) {
    curIdx = (idx + list.length) % list.length;
    const item = list[curIdx];
    imgEl.src = item.img;
    imgEl.alt = item.title || '';
    const displayTitle = item.title
      ? (list.length > 1 ? `${item.title} (${curIdx + 1}/${list.length})` : item.title)
      : '';
    if (displayTitle) {
      capEl.textContent = displayTitle;
      capEl.style.display = 'inline-block';
    } else {
      capEl.style.display = 'none';
    }
    countEl.textContent = list.length > 1 ? `${curIdx + 1} / ${list.length}` : '';
    prevBtn.style.display = list.length > 1 ? 'flex' : 'none';
    nextBtn.style.display = list.length > 1 ? 'flex' : 'none';
  }

  renderSlide(curIdx);
  modal.style.display = 'flex';

  closeBtn.onclick = () => { modal.style.display = 'none'; };
  prevBtn.onclick = () => renderSlide(curIdx - 1);
  nextBtn.onclick = () => renderSlide(curIdx + 1);
  modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };

  document.removeEventListener('keydown', window._portalLbKey);
  window._portalLbKey = (e) => {
    if (modal.style.display !== 'flex') return;
    if (e.key === 'Escape') modal.style.display = 'none';
    if (e.key === 'ArrowLeft' && list.length > 1) renderSlide(curIdx - 1);
    if (e.key === 'ArrowRight' && list.length > 1) renderSlide(curIdx + 1);
  };
  document.addEventListener('keydown', window._portalLbKey);
}

export function openConfirmModal({ title, description, confirmLabel = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    const backdrop = document.getElementById('saasConfirmBackdrop');
    if (!backdrop) {
      resolve(window.confirm(description || title));
      return;
    }
    confirmResolver = resolve;
    const okBtn = document.getElementById('saasConfirmOk');
    document.getElementById('saasConfirmTitle').textContent = title;
    document.getElementById('saasConfirmDesc').textContent = description;
    okBtn.textContent = confirmLabel;
    okBtn.className = danger ? 'saas-btn-danger' : 'saas-btn-primary';
    backdrop.classList.add('open');
  });
}

export function closeConfirmModal(result) {
  document.getElementById('saasConfirmBackdrop')?.classList.remove('open');
  if (confirmResolver) {
    const res = confirmResolver;
    confirmResolver = null;
    res(result);
  }
}

export function bindDrawer(drawerId, backdropId, closeBtnIds = [], onOpen) {
  const drawer = document.getElementById(drawerId);
  const backdrop = document.getElementById(backdropId);
  const close = () => {
    backdrop?.classList.remove('open');
    drawer?.classList.remove('open');
  };
  const open = (...args) => {
    if (typeof onOpen === 'function') onOpen(...args);
    backdrop?.classList.add('open');
    drawer?.classList.add('open');
  };
  backdrop?.addEventListener('click', close);
  closeBtnIds.forEach(id => {
    document.getElementById(id)?.addEventListener('click', close);
  });
  registerEscClose(close);
  return { open, close };
}

export function closeCustomSelectMenu() {
  const menu = document.getElementById('ccSelectMenu');
  if (!menu) return;
  menu.classList.remove('open');
  menu.setAttribute('aria-hidden', 'true');
  if (activeSelectTrigger) {
    activeSelectTrigger.classList.remove('is-open');
    activeSelectTrigger.setAttribute('aria-expanded', 'false');
  }
  activeSelectTrigger = null;
  activeNativeSelect = null;
}

export function syncCustomSelect(selectEl) {
  if (!selectEl || !selectEl._ccTrigger) return;
  const trigger = selectEl._ccTrigger;
  const labelSpan = trigger.querySelector('.cc-select-label');
  const selectedOpt = selectEl.options[selectEl.selectedIndex];
  if (labelSpan) labelSpan.textContent = selectedOpt ? selectedOpt.textContent : '';
  trigger.classList.toggle('is-placeholder', !selectEl.value);

  if (selectEl._ccVariant === 'pill') {
    trigger.className = `cc-select-trigger is-pill role-${selectEl.value || 'member'}`;
  }
  trigger.disabled = !!selectEl.disabled;
}

export function openCustomSelectMenu(selectEl, trigger, onBeforeOpen) {
  const menu = document.getElementById('ccSelectMenu');
  if (!menu) return;
  if (activeNativeSelect === selectEl && menu.classList.contains('open')) {
    closeCustomSelectMenu();
    return;
  }
  if (typeof onBeforeOpen === 'function') onBeforeOpen();
  closeCustomSelectMenu();

  activeNativeSelect = selectEl;
  activeSelectTrigger = trigger;
  trigger.classList.add('is-open');
  trigger.setAttribute('aria-expanded', 'true');

  const opts = Array.from(selectEl.options).filter(opt => !opt.disabled);
  menu.innerHTML = opts.map(opt => {
    const isSel = opt.value === selectEl.value;
    return `
      <button type="button" role="option" aria-selected="${isSel}" class="cc-select-option ${isSel ? 'is-selected' : ''}" data-opt-val="${escHtml(opt.value)}">
        <span>${escHtml(opt.textContent)}</span>
        <svg class="cc-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </button>
    `;
  }).join('');

  menu.querySelectorAll('.cc-select-option').forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-opt-val');
      const changed = selectEl.value !== val;
      selectEl.value = val;
      syncCustomSelect(selectEl);
      closeCustomSelectMenu();
      if (changed) {
        selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  });

  menu.classList.add('open');
  menu.setAttribute('aria-hidden', 'false');

  const rect = trigger.getBoundingClientRect();
  const minW = Math.max(rect.width, selectEl._ccVariant === 'pill' ? 160 : rect.width);
  menu.style.minWidth = `${minW}px`;
  const menuW = Math.max(menu.offsetWidth, minW);
  const menuH = Math.min(270, menu.scrollHeight + 12);
  const left = Math.max(10, Math.min(window.innerWidth - menuW - 10, rect.left));
  const openUp = rect.bottom + menuH + 10 > window.innerHeight && rect.top > menuH + 12;
  const top = openUp ? Math.max(10, rect.top - menuH - 6) : rect.bottom + 6;
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
}

export function enhanceCustomSelect(selectEl, opts = {}) {
  if (!selectEl) return;
  if (selectEl._ccEnhanced) {
    syncCustomSelect(selectEl);
    return;
  }
  const variant = opts.variant || 'default';
  selectEl._ccEnhanced = true;
  selectEl._ccVariant = variant;

  const wrap = document.createElement('div');
  wrap.className = `cc-select-wrap ${variant === 'filter' || variant === 'pill' || variant === 'cal-pill' ? 'is-inline' : ''}`;
  selectEl.parentNode.insertBefore(wrap, selectEl);
  wrap.appendChild(selectEl);
  selectEl.classList.add('cc-native-hidden');
  selectEl.tabIndex = -1;

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  if (selectEl.getAttribute('aria-label')) {
    trigger.setAttribute('aria-label', selectEl.getAttribute('aria-label'));
  }
  const variantCls = variant === 'filter'
    ? 'is-filter'
    : variant === 'cal-pill'
      ? 'is-cal-pill'
      : variant === 'pill'
        ? `is-pill role-${selectEl.value || 'member'}`
        : '';
  trigger.className = `cc-select-trigger ${variantCls}`;
  trigger.innerHTML = `<span class="cc-select-label"></span><svg class="cc-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`;

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    if (trigger.disabled) return;
    openCustomSelectMenu(selectEl, trigger, opts.onBeforeOpen);
  });

  selectEl._ccTrigger = trigger;
  wrap.appendChild(trigger);
  syncCustomSelect(selectEl);
}

export function initGlobalComponentListeners({ onOutsideClick, onEscape } = {}) {
  document.getElementById('saasConfirmCancel')?.addEventListener('click', () => closeConfirmModal(false));
  document.getElementById('saasConfirmOk')?.addEventListener('click', () => closeConfirmModal(true));
  document.getElementById('saasConfirmBackdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'saasConfirmBackdrop') closeConfirmModal(false);
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#ccSelectMenu') && !e.target.closest('.cc-select-trigger')) {
      closeCustomSelectMenu();
    }
    if (typeof onOutsideClick === 'function') onOutsideClick(e);
  });

  window.addEventListener('scroll', (e) => {
    if (e.target && e.target.id === 'ccSelectMenu') return;
    closeCustomSelectMenu();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCustomSelectMenu();
      closeConfirmModal(false);
      closeCallbacks.forEach(fn => fn());
      if (typeof onEscape === 'function') onEscape(e);
    }
  });
}

export const PARAKH_COMPETENCIES = [
  'Leadership',
  'Collaboration',
  'Critical Thinking',
  'Communication',
  'Creativity',
  'Environmental Stewardship',
  'Problem Solving',
  'Responsibility'
];

export function renderCompetencySelector(containerOrId, selectedTags = []) {
  const el = typeof containerOrId === 'string' ? document.getElementById(containerOrId) : containerOrId;
  if (!el) return;
  const active = new Set((Array.isArray(selectedTags) ? selectedTags : []).map(s => String(s).toLowerCase()));
  el.classList.add('cc-comp-chip-grid');
  el.innerHTML = PARAKH_COMPETENCIES.map(tag => {
    const isSel = active.has(tag.toLowerCase());
    return `<button type="button" class="cc-comp-chip ${isSel ? 'is-selected' : ''}" data-comp-tag="${escHtml(tag)}" aria-pressed="${isSel}">${escHtml(tag)}</button>`;
  }).join('');

  el.querySelectorAll('.cc-comp-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      const next = !btn.classList.contains('is-selected');
      btn.classList.toggle('is-selected', next);
      btn.setAttribute('aria-pressed', String(next));
    });
  });
}

export function getSelectedCompetencies(containerOrId) {
  const el = typeof containerOrId === 'string' ? document.getElementById(containerOrId) : containerOrId;
  if (!el) return [];
  return Array.from(el.querySelectorAll('.cc-comp-chip.is-selected'))
    .map(b => b.getAttribute('data-comp-tag'))
    .filter(Boolean);
}

export function setSelectedCompetencies(containerOrId, tags = []) {
  const el = typeof containerOrId === 'string' ? document.getElementById(containerOrId) : containerOrId;
  if (!el) return;
  if (!el.querySelector('.cc-comp-chip')) {
    renderCompetencySelector(el, tags);
    return;
  }
  const active = new Set((Array.isArray(tags) ? tags : []).map(s => String(s).toLowerCase()));
  el.querySelectorAll('.cc-comp-chip').forEach(btn => {
    const isSel = active.has(String(btn.getAttribute('data-comp-tag') || '').toLowerCase());
    btn.classList.toggle('is-selected', isSel);
    btn.setAttribute('aria-pressed', String(isSel));
  });
}

export function renderCompetencyPillsHtml(tags = [], sewaHours = 0) {
  const list = Array.isArray(tags) ? tags : [];
  const hrs = Number(sewaHours || 0);
  if (!list.length && hrs <= 0) return '';
  return `
    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px;">
      ${list.map(t => `<span class="cc-parakh-pill">${escHtml(t)}</span>`).join('')}
      ${hrs > 0 ? `<span class="cc-sewa-pill">${hrs} SEWA hr${hrs === 1 ? '' : 's'}</span>` : ''}
    </div>
  `;
}

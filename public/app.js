'use strict';

const rootPrefix = (document.body && document.body.dataset.root) || '.';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

// ── Bilingual Language Switcher (TH / EN) ────────────────────────────────
let currentLang = 'th';
let i18nDict = null;
let i18nPromise = null;
const langListeners = [];
const origTextMap = new WeakMap();
const origPlaceholderMap = new WeakMap();
const origAriaMap = new WeakMap();
const origChipMap = new WeakMap();
let origDocTitle = document.title;

function isEn() {
  return currentLang === 'en';
}

function onLangChange(fn) {
  langListeners.push(fn);
}

function loadI18nEn() {
  if (i18nDict) return Promise.resolve(i18nDict);
  if (!i18nPromise) {
    i18nPromise = fetch(rootPrefix + '/i18n-en.json')
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        i18nDict = data || { titles: {}, texts: {}, placeholders: {}, aria: {}, chips: {} };
        return i18nDict;
      })
      .catch(() => ({ titles: {}, texts: {}, placeholders: {}, aria: {}, chips: {} }));
  }
  return i18nPromise;
}

function translateAria(orig, dict) {
  if (dict.aria && dict.aria[orig]) return dict.aria[orig];
  let m = orig.match(/^ดูภาพที่ (\d+) ของ ([A-Z0-9-]+)$/i);
  if (m) return `View photo ${m[1]} of ${m[2]}`;
  m = orig.match(/^ดูภาพก่อนหน้าของ ([A-Z0-9-]+)$/i);
  if (m) return `Previous photo of ${m[1]}`;
  m = orig.match(/^ดูภาพถัดไปของ ([A-Z0-9-]+)$/i);
  if (m) return `Next photo of ${m[1]}`;
  m = orig.match(/^ภาพสินค้า ([A-Z0-9-]+)$/i);
  if (m) return `Product photos for ${m[1]}`;
  return orig;
}

function shouldSkipTextNode(node) {
  const parent = node.parentElement;
  if (!parent) return true;
  const tag = parent.tagName;
  if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'PRE') return true;
  if (parent.closest('.lang-switch, [data-global-search-results], [data-inline-search-results], [data-global-search-status], [data-inline-search-status], .catalog-count, #copy-status')) return true;
  return false;
}

function applyDomLanguage(lang, dict) {
  document.documentElement.lang = lang;

  // Title
  if (lang === 'en') {
    document.title = (dict.titles && dict.titles[origDocTitle]) || origDocTitle;
  } else {
    document.title = origDocTitle;
  }

  // Text nodes (including <option> labels)
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    if (shouldSkipTextNode(node)) continue;
    if (!origTextMap.has(node)) {
      if (!/[\u0E00-\u0E7F]/.test(node.nodeValue || '')) continue;
      origTextMap.set(node, node.nodeValue);
    }
    const orig = origTextMap.get(node);
    if (lang === 'th') {
      if (node.nodeValue !== orig) node.nodeValue = orig;
    } else {
      const norm = orig.replace(/\s+/g, ' ').trim();
      const translated = dict.texts && dict.texts[norm];
      if (translated) {
        const lead = /^\s/.test(orig) ? ' ' : '';
        const trail = /\s$/.test(orig) ? ' ' : '';
        node.nodeValue = lead + translated + trail;
      }
    }
  }

  // Placeholders
  document.querySelectorAll('input[placeholder], textarea[placeholder]').forEach(el => {
    if (!origPlaceholderMap.has(el)) origPlaceholderMap.set(el, el.getAttribute('placeholder') || '');
    const orig = origPlaceholderMap.get(el);
    el.setAttribute('placeholder', lang === 'en' ? ((dict.placeholders && dict.placeholders[orig]) || orig) : orig);
  });

  // Aria labels
  document.querySelectorAll('[aria-label]').forEach(el => {
    if (el.closest('.lang-switch')) return;
    if (!origAriaMap.has(el)) {
      const val = el.getAttribute('aria-label') || '';
      if (!/[\u0E00-\u0E7F]/.test(val)) return;
      origAriaMap.set(el, val);
    }
    const orig = origAriaMap.get(el);
    el.setAttribute('aria-label', lang === 'en' ? translateAria(orig, dict) : orig);
  });

  // Search quick-chip query tokens
  document.querySelectorAll('[data-search-chip]').forEach(el => {
    if (!origChipMap.has(el)) origChipMap.set(el, el.dataset.searchChip || '');
  });

  // Sync switcher button states
  document.querySelectorAll('[data-set-lang]').forEach(btn => {
    const active = btn.dataset.setLang === lang;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

async function setLanguage(lang, persist = true) {
  const target = lang === 'en' ? 'en' : 'th';
  if (persist) {
    try { localStorage.setItem('foru_lang', target); } catch (e) {}
  }
  if (target === 'en') {
    const dict = await loadI18nEn();
    currentLang = 'en';
    applyDomLanguage('en', dict);
  } else {
    currentLang = 'th';
    applyDomLanguage('th', i18nDict || {});
  }
  langListeners.forEach(fn => {
    try { fn(currentLang); } catch (e) {}
  });
  document.documentElement.classList.remove('i18n-pending');
}

document.querySelectorAll('[data-set-lang]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.dataset.setLang !== currentLang) {
      setLanguage(btn.dataset.setLang, true);
    }
  });
});

// Mobile navigation drawer
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() {
  if (!navigation || !menuButton) return;
  navigation.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', isEn() ? 'Open menu' : 'เปิดเมนู');
}
if (menuButton && navigation) {
  menuButton.addEventListener('click', () => {
    const open = navigation.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? (isEn() ? 'Close menu' : 'ปิดเมนู') : (isEn() ? 'Open menu' : 'เปิดเมนู'));
  });
  navigation.querySelectorAll('a').forEach(a => {
    if (a.pathname === location.pathname && !a.hash) a.setAttribute('aria-current', 'page');
    a.addEventListener('click', closeMenu);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navigation.classList.contains('open')) {
      closeMenu();
      menuButton.focus();
    }
  });
}

// Header Category Dropdown List ([data-nav-dropdown])
document.querySelectorAll('[data-nav-dropdown]').forEach(dd => {
  const trigger = dd.querySelector('.nav-dropdown-trigger');
  const menu = dd.querySelector('.nav-dropdown-menu');
  if (!trigger || !menu) return;
  let hoverTimer = null;
  let openedByHoverAt = 0;

  function setOpen(open) {
    dd.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
  }

  trigger.addEventListener('click', e => {
    e.stopPropagation();
    if (!menu.hidden && Date.now() - openedByHoverAt < 450) {
      openedByHoverAt = 0;
      return;
    }
    setOpen(menu.hidden);
  });

  dd.addEventListener('pointerenter', e => {
    if (e.pointerType !== 'mouse' || window.innerWidth <= 860 || !matchMedia('(hover: hover)').matches) return;
    clearTimeout(hoverTimer);
    if (menu.hidden) {
      openedByHoverAt = Date.now();
      setOpen(true);
    }
  });

  dd.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse' || window.innerWidth <= 860 || !matchMedia('(hover: hover)').matches) return;
    hoverTimer = setTimeout(() => setOpen(false), 140);
  });

  document.addEventListener('click', e => {
    if (!dd.contains(e.target) && !menu.hidden) setOpen(false);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !menu.hidden) {
      setOpen(false);
      trigger.focus();
    }
  });
});

// Shared Search Index loader & matcher (for Global Modal + Homepage Quick Finder)
let searchIndexCache = null;
let searchIndexPromise = null;
function loadSearchIndex() {
  if (searchIndexCache) return Promise.resolve(searchIndexCache);
  if (!searchIndexPromise) {
    searchIndexPromise = fetch(rootPrefix + '/search-index.json')
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        searchIndexCache = Array.isArray(data) ? data : [];
        return searchIndexCache;
      })
      .catch(() => []);
  }
  return searchIndexPromise;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function resolvePath(p) {
  if (!p) return '#';
  if (/^https?:\/\//i.test(p)) return p;
  return p.startsWith('/') ? rootPrefix + p : p;
}

function filterSearchItems(items, query, category) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter(item => {
    if (category && category !== 'all' && item.category !== category) return false;
    if (!tokens.length) return true;
    const hay = [item.code, item.label, item.labelEn || '', item.categoryName, item.categoryNameEn || ''].join(' ').toLowerCase();
    return tokens.every(t => hay.includes(t));
  });
}

function renderSearchCards(container, matches, maxShow = 24) {
  const en = isEn();
  if (!matches.length) {
    container.innerHTML = en
      ? '<p class="search-empty">No matching products found. Try another product code (e.g. WORK-0021, PWRB-0001) or switch categories.</p>'
      : '<p class="search-empty">ไม่พบสินค้าที่ตรงกับคำค้นหา ลองค้นหาด้วยรหัสอื่น (เช่น WORK-0021, PWRB-0001) หรือเปลี่ยนหมวดสินค้า</p>';
    return;
  }
  container.innerHTML = matches.slice(0, maxShow).map(item => {
    const title = en ? (item.labelEn || item.label) : item.label;
    const catName = en ? (item.categoryNameEn || item.categoryName) : item.categoryName;
    const photoBadge = item.count > 1 ? `<span>${item.count} ${en ? 'photos' : 'ภาพ'}</span>` : '';
    const inquireLabel = en ? 'Inquire ↗' : 'สอบถามรุ่นนี้ ↗';
    const viewCatLabel = en ? 'View Category' : 'ดูในหมวด';
    const altText = en ? `${title} Code ${item.code}` : `${title} รหัส ${item.code}`;
    return `
    <article class="search-card">
      <a class="search-card-thumb" href="${resolvePath(item.quoteUrl)}">
        <img src="${resolvePath(item.image)}" alt="${escapeHtml(altText)}" width="240" height="240" loading="lazy">
        ${photoBadge}
      </a>
      <div class="search-card-body">
        <div class="search-card-meta">
          <span class="search-card-code">${escapeHtml(item.code)}</span>
          <span class="search-card-cat">${escapeHtml(catName)}</span>
        </div>
        <h3>${escapeHtml(title)}</h3>
        <div class="search-card-actions">
          <a class="search-act-quote" href="${resolvePath(item.quoteUrl)}">${inquireLabel}</a>
          <a class="search-act-cat" href="${resolvePath(item.pageUrl)}">${viewCatLabel}</a>
        </div>
      </div>
    </article>`;
  }).join('');
}

// Global Search Modal ([data-search-modal])
const searchModal = document.querySelector('[data-search-modal]');
if (searchModal) {
  const input = searchModal.querySelector('[data-global-search-input]');
  const catSelect = searchModal.querySelector('[data-global-search-cat]');
  const statusEl = searchModal.querySelector('[data-global-search-status]');
  const resultsEl = searchModal.querySelector('[data-global-search-results]');
  let lastTrigger = null;

  async function runGlobalSearch() {
    const items = await loadSearchIndex();
    const q = input.value;
    const cat = catSelect.value;
    const matches = filterSearchItems(items, q, cat);
    const en = isEn();
    if (!q.trim() && cat === 'all') {
      statusEl.textContent = en
        ? `Showing featured picks from ${items.length} products — enter a code or product name to search`
        : `แสดงสินค้าไฮไลต์บางส่วนจากทั้งหมด ${items.length} รายการ — พิมพ์รหัสหรือชื่อสินค้าเพื่อค้นหา`;
      renderSearchCards(resultsEl, items.slice(0, 12), 12);
    } else {
      const shown = Math.min(matches.length, 24);
      statusEl.textContent = en
        ? (matches.length > 24 ? `Found ${matches.length} items (showing first ${shown})` : `Found ${matches.length} items`)
        : (matches.length > 24 ? `พบ ${matches.length} รายการ (แสดง ${shown} รายการแรก)` : `พบ ${matches.length} รายการ`);
      renderSearchCards(resultsEl, matches, 24);
    }
  }

  function openSearch(trigger) {
    lastTrigger = trigger || document.activeElement;
    searchModal.hidden = false;
    document.body.classList.add('search-open');
    closeMenu();
    runGlobalSearch();
    setTimeout(() => input.focus(), 30);
  }

  function closeSearch() {
    searchModal.hidden = true;
    document.body.classList.remove('search-open');
    if (lastTrigger && typeof lastTrigger.focus === 'function') lastTrigger.focus();
  }

  document.querySelectorAll('[data-search-open]').forEach(btn => {
    btn.addEventListener('click', () => openSearch(btn));
  });
  searchModal.querySelectorAll('[data-search-close]').forEach(el => {
    el.addEventListener('click', closeSearch);
  });
  input.addEventListener('input', runGlobalSearch);
  catSelect.addEventListener('change', runGlobalSearch);
  searchModal.querySelectorAll('[data-search-chip]').forEach(chip => {
    chip.addEventListener('click', () => {
      const origChip = origChipMap.get(chip) || chip.dataset.searchChip;
      input.value = isEn() ? ((i18nDict && i18nDict.chips && i18nDict.chips[origChip]) || origChip) : origChip;
      catSelect.value = 'all';
      runGlobalSearch();
      input.focus();
    });
  });

  onLangChange(() => {
    if (!searchModal.hidden) runGlobalSearch();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !searchModal.hidden) {
      closeSearch();
    } else if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && searchModal.hidden) {
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      openSearch();
    }
  });
}

// Homepage Quick Finder Bar ([data-inline-finder])
document.querySelectorAll('[data-inline-finder]').forEach(finder => {
  const input = finder.querySelector('[data-inline-search-input]');
  const select = finder.querySelector('[data-inline-cat-select]');
  const goBtn = finder.querySelector('[data-inline-cat-go]');
  const wrap = finder.querySelector('[data-inline-results-wrap]');
  const statusEl = finder.querySelector('[data-inline-search-status]');
  const resultsEl = finder.querySelector('[data-inline-search-results]');
  const clearBtn = finder.querySelector('[data-inline-clear]');

  async function updateFinder() {
    const q = input.value;
    const cat = select.value;
    const en = isEn();
    const selectedOpt = select.selectedOptions[0];
    if (goBtn && selectedOpt && selectedOpt.dataset.url) {
      goBtn.href = selectedOpt.dataset.url;
      goBtn.textContent = en
        ? (cat === 'all' ? 'View All Products ↗' : 'Go to Category ↗')
        : (cat === 'all' ? 'ดูสินค้าทั้งหมด ↗' : 'ไปหน้าหมวดนี้ ↗');
    }
    if (!q.trim() && cat === 'all') {
      wrap.hidden = true;
      return;
    }
    const items = await loadSearchIndex();
    const matches = filterSearchItems(items, q, cat);
    wrap.hidden = false;
    const shown = Math.min(matches.length, 16);
    statusEl.textContent = en
      ? (matches.length > 16 ? `Found ${matches.length} items (showing first ${shown})` : `Found ${matches.length} items`)
      : (matches.length > 16 ? `พบ ${matches.length} รายการ (แสดง ${shown} รายการแรก)` : `พบ ${matches.length} รายการ`);
    renderSearchCards(resultsEl, matches, 16);
  }

  input.addEventListener('input', updateFinder);
  select.addEventListener('change', updateFinder);
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      input.value = '';
      select.value = 'all';
      updateFinder();
      input.focus();
    });
  }
  onLangChange(updateFinder);
});

// Quote summary generator (client-side only)
const form = document.querySelector('#quote-form');
let summary = '';
if (form) {
  const select = form.elements.product;
  const requested = new URLSearchParams(location.search).get('product');
  if ([...select.options].some(o => o.value === requested)) select.value = requested;
  const today = new Date();
  const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
  form.elements.date.min = localDate;
  let lastFormData = null;

  function renderQuoteSummary() {
    if (!lastFormData) return;
    const en = isEn();
    const data = lastFormData;
    const productText = select.selectedOptions[0].textContent;
    summary = en
      ? [
          'ForU — Quotation Request Summary',
          'Status: Draft prepared in browser (not yet sent to sales team)',
          '',
          `Contact Name: ${data.get('name')}`,
          `Company: ${data.get('company') || 'Not specified'}`,
          `Email: ${data.get('email')}`,
          `Phone: ${data.get('phone') || 'Not specified'}`,
          `Product: ${productText}`,
          `Quantity: ${data.get('quantity')} pcs/sets`,
          `Target Budget per Unit: ${data.get('budget') ? data.get('budget') + ' THB' : 'Open / To be quoted'}`,
          `Target Delivery Date: ${data.get('date') || 'Not specified'}`,
          `Additional Details: ${data.get('details') || 'None'}`,
          '',
          'Please confirm unit price, specs, MOQ, sampling, lead time, VAT, and delivery cost before production.'
        ].join('\n')
      : [
          'ForU — สรุปคำขอใบเสนอราคา',
          'สถานะ: ฉบับเตรียมส่ง ยังไม่ได้ส่งถึงทีมขาย',
          '',
          `ชื่อผู้ติดต่อ: ${data.get('name')}`,
          `บริษัท: ${data.get('company') || 'ไม่ระบุ'}`,
          `อีเมล: ${data.get('email')}`,
          `โทรศัพท์: ${data.get('phone') || 'ไม่ระบุ'}`,
          `สินค้า: ${productText}`,
          `จำนวน: ${data.get('quantity')} ชิ้น/ชุด`,
          `งบประมาณต่อชิ้น/ชุด: ${data.get('budget') ? data.get('budget') + ' บาท' : 'รอประเมิน'}`,
          `วันใช้งาน: ${data.get('date') || 'ไม่ระบุ'}`,
          `รายละเอียด: ${data.get('details') || 'ไม่ระบุ'}`,
          '',
          'โปรดยืนยันราคา สเปก ขั้นต่ำ ตัวอย่าง กำหนดส่ง ภาษี และค่าจัดส่งก่อนสั่งผลิต'
        ].join('\n');
    document.querySelector('#quote-summary').textContent = summary;
    const mailSubject = (en ? 'ForU Quotation Request — ' : 'ขอใบเสนอราคา ForU — ') + productText;
    document.querySelector('#email-quote').href = 'mailto:sales@forupremium.com?subject=' + encodeURIComponent(mailSubject) + '&body=' + encodeURIComponent(summary);
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!form.reportValidity()) return;
    lastFormData = new FormData(form);
    renderQuoteSummary();
    const result = document.querySelector('#quote-result');
    result.hidden = false;
    document.querySelector('#copy-status').textContent = '';
    result.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
  });
  document.querySelector('#copy-summary').addEventListener('click', async () => {
    const status = document.querySelector('#copy-status');
    try {
      await navigator.clipboard.writeText(summary);
      status.textContent = isEn() ? 'Summary copied to clipboard' : 'คัดลอกสรุปแล้ว';
    } catch {
      status.textContent = isEn()
        ? 'Clipboard access blocked. Please download the .txt file or copy the text manually.'
        : 'เบราว์เซอร์ไม่อนุญาตให้คัดลอก กรุณาดาวน์โหลดไฟล์หรือเลือกข้อความด้วยตนเอง';
    }
  });
  document.querySelector('#download-summary').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF' + summary], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'foru-quote-request.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  const reference = new URLSearchParams(location.search).get('reference');
  const refTh = reference ? 'สนใจสินค้ารหัส ' + reference + '\n' : '';
  const refEn = reference ? 'Interested in product code ' + reference + '\n' : '';
  if (reference && /^[A-Z0-9-]{3,20}$/i.test(reference)) {
    form.elements.details.value = refTh;
  }
  onLangChange(() => {
    if (reference && (form.elements.details.value === refTh || form.elements.details.value === refEn)) {
      form.elements.details.value = isEn() ? refEn : refTh;
    }
    if (lastFormData) renderQuoteSummary();
  });
}

// Catalog photographs: pagination, category pills + dropdown sync, in-page search & multi-angle switcher
document.querySelectorAll('[data-catalog]').forEach(catalog => {
  function setCardPhoto(card, button) {
    const main = card.querySelector('.catalog-photo img');
    const thumbs = card.querySelector('.catalog-thumbs');
    if (!main || !button) return;
    main.src = button.dataset.gallerySrc;
    main.alt = button.dataset.galleryAlt;
    const allBtns = thumbs ? [...thumbs.querySelectorAll('button[data-gallery-src]')] : [];
    allBtns.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    const counter = card.querySelector('[data-photo-counter]');
    if (counter && allBtns.length) {
      const idx = allBtns.indexOf(button) + 1;
      counter.textContent = `${idx} / ${allBtns.length}`;
    }
    if (typeof button.scrollIntoView === 'function') {
      button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
  }

  catalog.querySelectorAll('.catalog-thumbs').forEach(thumbs => thumbs.addEventListener('click', event => {
    const button = event.target.closest('button[data-gallery-src]');
    if (!button) return;
    setCardPhoto(button.closest('.catalog-card'), button);
  }));

  catalog.querySelectorAll('[data-photo-step]').forEach(arrow => arrow.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    const card = arrow.closest('.catalog-card');
    const allBtns = [...card.querySelectorAll('.catalog-thumbs button[data-gallery-src]')];
    if (!allBtns.length) return;
    const cur = allBtns.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    const step = Number(arrow.dataset.photoStep) || 1;
    const next = (cur + step + allBtns.length) % allBtns.length;
    setCardPhoto(card, allBtns[next]);
  }));

  const cards = [...catalog.querySelectorAll('.catalog-card')];
  const filters = [...catalog.querySelectorAll('[data-filter]')];
  const filterSelect = catalog.querySelector('[data-filter-select]');
  const searchInput = catalog.querySelector('[data-catalog-search]');
  const emptyEl = catalog.querySelector('[data-catalog-empty]');
  const more = catalog.querySelector('.catalog-more');
  const count = catalog.querySelector('.catalog-count');
  const pageSize = Number(catalog.dataset.pageSize) || 12;
  let selected = 'all';
  let query = '';
  let limit = pageSize;

  function update() {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const matching = cards.filter(c => {
      if (selected !== 'all' && c.dataset.category !== selected) return false;
      if (!tokens.length) return true;
      const hay = ((c.dataset.code || '') + ' ' + (c.dataset.label || '') + ' ' + (c.dataset.labelEn || '')).toLowerCase();
      return tokens.every(t => hay.includes(t));
    });
    cards.forEach(c => { c.hidden = true; });
    matching.slice(0, limit).forEach(c => { c.hidden = false; });
    more.hidden = matching.length <= limit;
    if (emptyEl) emptyEl.hidden = matching.length > 0;
    const en = isEn();
    count.textContent = matching.length
      ? (en ? `Showing ${Math.min(limit, matching.length)} of ${matching.length} items` : `แสดง ${Math.min(limit, matching.length)} จาก ${matching.length} รายการ`)
      : (en ? 'No matching items found' : 'ไม่พบรายการที่ค้นหา');
    filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === selected)));
    if (filterSelect && filterSelect.value !== selected) filterSelect.value = selected;
  }

  filters.forEach(b => b.addEventListener('click', () => {
    selected = b.dataset.filter;
    limit = pageSize;
    update();
  }));
  if (filterSelect) {
    filterSelect.addEventListener('change', () => {
      selected = filterSelect.value;
      limit = pageSize;
      update();
    });
  }
  if (searchInput) {
    searchInput.addEventListener('input', () => {
      query = searchInput.value;
      limit = pageSize;
      update();
    });
  }
  more.addEventListener('click', () => { limit += pageSize; update(); });
  onLangChange(update);
  update();
});

const requestedCategory = new URLSearchParams(location.search).get('category');
if (requestedCategory) {
  const filter = [...document.querySelectorAll('[data-filter]')].find(b => b.dataset.filter === requestedCategory);
  if (filter) filter.click();
}

// Interactive Hero Visual Switcher
document.querySelectorAll('[data-hero-switcher]').forEach(stage => {
  const buttons = [...stage.querySelectorAll('[data-hero-switch]')];
  const slides = [...stage.querySelectorAll('[data-hero-slide]')];
  function activate(id) {
    buttons.forEach(btn => {
      const on = btn.dataset.heroSwitch === id;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    slides.forEach(slide => {
      const on = slide.dataset.heroSlide === id;
      slide.hidden = !on;
      slide.classList.toggle('is-active', on);
    });
  }
  buttons.forEach(btn => btn.addEventListener('click', () => activate(btn.dataset.heroSwitch)));
});

// Interactive Homepage Tabbed Product Explorer
document.querySelectorAll('[data-product-shelf]').forEach(shelf => {
  const tabs = [...shelf.querySelectorAll('[data-shelf-tab]')];
  const panels = [...shelf.querySelectorAll('[data-shelf-panel]')];
  function selectTab(id) {
    tabs.forEach(tab => {
      const on = tab.dataset.shelfTab === id;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-pressed', String(on));
    });
    panels.forEach(panel => {
      const on = panel.dataset.shelfPanel === id;
      panel.hidden = !on;
      panel.classList.toggle('is-active', on);
    });
  }
  tabs.forEach(tab => tab.addEventListener('click', () => selectTab(tab.dataset.shelfTab)));
});

// Initialize persisted / URL-requested language
(function initLanguage() {
  let initial = 'th';
  try {
    const param = new URLSearchParams(location.search).get('lang');
    if (param === 'en' || param === 'th') {
      initial = param;
      localStorage.setItem('foru_lang', param);
    } else if (localStorage.getItem('foru_lang') === 'en') {
      initial = 'en';
    }
  } catch (e) {}
  if (initial === 'en') {
    setLanguage('en', false);
  } else {
    document.documentElement.classList.remove('i18n-pending');
  }
})();

(function () {
  'use strict';

  const STORAGE_KEY = 'siyu_portfolio_lang';
  let currentLang = localStorage.getItem(STORAGE_KEY) || 'en';
  if (currentLang !== 'en' && currentLang !== 'zh') currentLang = 'en';

  let activeCategory = 'all';
  let lightboxItems = [];
  let lightboxIndex = 0;
  let lastTriggerEl = null;

  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function t(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[currentLang] || obj.en || obj.zh || '';
  }

  function applyStaticI18n() {
    document.documentElement.lang = currentLang === 'zh' ? 'zh-CN' : 'en';
    const dict = window.PORTFOLIO_DATA.ui;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) {
        el.textContent = t(dict[key]);
      }
    });
    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) {
      langBtn.textContent = currentLang === 'en' ? '中文' : 'EN';
      langBtn.setAttribute(
        'aria-label',
        currentLang === 'en' ? '切换为中文界面' : 'Switch interface to English'
      );
    }
    const yearEl = document.getElementById('copyright-year');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }
  }

  /* =========================================
     ARTWORK PROTECTION
     ========================================= */
  function initProtection() {
    document.addEventListener('contextmenu', (e) => {
      if (e.target.closest('[data-protected], #lightbox')) {
        if (e.target.matches('img, video')) {
          e.preventDefault();
        }
      }
    });
    document.addEventListener('dragstart', (e) => {
      if (e.target.matches('img, video')) {
        e.preventDefault();
      }
    });
  }

  /* =========================================
     HOMEPAGE RENDERER & CARD MECHANICS
     ========================================= */
  function renderHome() {
    const data = window.PORTFOLIO_DATA;
    const filterGroup = document.getElementById('filter-group');
    const grid = document.getElementById('project-grid');
    const countEl = document.getElementById('work-count');
    if (!filterGroup || !grid) return;

    document.title = t(data.ui.homePageTitle);

    // Render Filter Buttons
    filterGroup.innerHTML = data.categories
      .map((cat) => {
        const count =
          cat.id === 'all'
            ? data.projects.length
            : data.projects.filter((p) => p.category === cat.id).length;
        const pressed = cat.id === activeCategory ? 'true' : 'false';
        return `<button type="button" class="filter-btn tabular" data-cat="${cat.id}" aria-pressed="${pressed}">${t(cat.label)} (${count})</button>`;
      })
      .join('');

    filterGroup.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.getAttribute('data-cat');
        updateFilterState();
      });
    });

    // Render Cards
    grid.innerHTML = data.projects
      .map((p, idx) => {
        const num = String(idx + 1).padStart(2, '0');
        const eager = idx < 2 ? 'eager' : 'lazy';
        let mediaHtml = '';

        if (p.isMotion && p.previewVideo) {
          const posterSlide = p.slides[0];
          mediaHtml = `
            <div class="project-cover" data-motion-cover>
              <video class="cover-video" data-video-src="${p.previewVideo}" muted loop playsinline preload="none"></video>
              <img class="cover-poster" src="${posterSlide.src}" alt="${t(p.title)}" loading="${eager}" decoding="async" draggable="false" />
              <span class="cover-pill tabular">
                <i class="motion-dot"></i>
                <span data-motion-label>${t(data.ui.motionBadge)}</span>
              </span>
            </div>
          `;
        } else {
          const slidesHtml = p.slides
            .map((s, sIdx) => {
              const activeCls = sIdx === 0 ? 'is-active' : '';
              const bleedCls = s.bleed ? 'is-bleed' : '';
              const loadAttr = idx < 2 && sIdx === 0 ? 'eager' : 'lazy';
              return `<img class="cover-slide ${activeCls} ${bleedCls}" src="${s.src}" data-dims="${s.dims || ''}" alt="${t(p.title)} — ${sIdx + 1}" loading="${loadAttr}" decoding="async" draggable="false" />`;
            })
            .join('');
          const switcherHtml =
            p.slides.length > 1
              ? `<button type="button" class="cover-pill tabular" data-slide-next aria-label="Next preview slide">1 / ${p.slides.length} ↓</button>`
              : '';
          mediaHtml = `
            <div class="project-cover" data-slide-cover>
              <div class="cover-slides">${slidesHtml}</div>
              ${switcherHtml}
            </div>
          `;
        }

        const firstDims = p.slides[0] && p.slides[0].dims ? p.slides[0].dims : '';

        return `
          <article class="project-card" data-cat="${p.category}" data-span="${p.span || 6}">
            <a class="card-link" href="project.html?id=${encodeURIComponent(p.id)}">
              ${mediaHtml}
              <div class="card-meta">
                <div class="card-title-row">
                  <h2 class="card-title"><span class="card-num tabular">${num}</span>${t(p.title)}</h2>
                  <span class="card-arrow" aria-hidden="true">↗</span>
                </div>
                <div class="card-sub-row">
                  <span>${t(p.cardTag)}</span>
                  <span class="card-dims tabular" data-dims-readout>${firstDims}</span>
                </div>
              </div>
            </a>
          </article>
        `;
      })
      .join('');

    connectMotionCards(grid);
    connectSlideCards(grid);
    updateFilterState();

    function updateFilterState() {
      filterGroup.querySelectorAll('.filter-btn').forEach((b) => {
        b.setAttribute('aria-pressed', b.getAttribute('data-cat') === activeCategory ? 'true' : 'false');
      });
      grid.classList.toggle('is-filtered', activeCategory !== 'all');
      let visible = 0;
      grid.querySelectorAll('.project-card').forEach((card) => {
        const match = activeCategory === 'all' || card.getAttribute('data-cat') === activeCategory;
        card.hidden = !match;
        if (match) visible++;
      });
      if (countEl) {
        if (activeCategory === 'all') {
          countEl.textContent =
            currentLang === 'en' ? 'SELECTED WORK / 01—08' : '精选作品集 / 01—08';
        } else {
          const activeCatObj = data.categories.find((c) => c.id === activeCategory);
          countEl.textContent = `${t(activeCatObj.label).toUpperCase()} / 01—0${visible}`;
        }
      }
    }
  }

  function connectMotionCards(root) {
    const data = window.PORTFOLIO_DATA;
    root.querySelectorAll('[data-motion-cover]').forEach((cover) => {
      const video = cover.querySelector('video');
      const label = cover.querySelector('[data-motion-label]');
      const cardLink = cover.closest('.card-link');
      if (!video || !cardLink) return;

      // Smooth 7-second highlight loop so large videos feel instantaneous
      video.addEventListener('timeupdate', () => {
        if (video.currentTime > 7.5) {
          video.currentTime = 0.4;
        }
      });

      const startPlay = () => {
        if (prefersReducedMotion()) return;
        if (!video.getAttribute('src') && video.dataset.videoSrc) {
          video.src = video.dataset.videoSrc;
        }
        cover.classList.add('is-playing');
        if (label) label.textContent = t(data.ui.playingBadge);
        const p = video.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      };

      const stopPlay = () => {
        cover.classList.remove('is-playing');
        if (label) label.textContent = t(data.ui.motionBadge);
        video.pause();
      };

      cardLink.addEventListener('pointerenter', startPlay);
      cardLink.addEventListener('pointerleave', stopPlay);
      cardLink.addEventListener('focusin', startPlay);
      cardLink.addEventListener('focusout', stopPlay);
    });
  }

  function connectSlideCards(root) {
    root.querySelectorAll('[data-slide-cover]').forEach((cover) => {
      const slides = Array.from(cover.querySelectorAll('.cover-slide'));
      const nextBtn = cover.querySelector('[data-slide-next]');
      const card = cover.closest('.project-card');
      const dimsEl = card ? card.querySelector('[data-dims-readout]') : null;
      if (slides.length <= 1) return;

      let idx = 0;
      let dwellTimer = null;
      let cycleTimer = null;

      function goTo(nextIdx) {
        const prev = slides[idx];
        idx = (nextIdx + slides.length) % slides.length;
        const curr = slides[idx];
        prev.classList.remove('is-active');
        curr.classList.add('is-active');
        if (!prefersReducedMotion() && curr.animate) {
          curr.animate(
            [
              { transform: 'translateY(12%)', opacity: 0.2 },
              { transform: 'translateY(0)', opacity: 1 }
            ],
            { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
        }
        if (nextBtn) {
          nextBtn.textContent = `${idx + 1} / ${slides.length} ↓`;
        }
        if (dimsEl && curr.dataset.dims) {
          dimsEl.textContent = curr.dataset.dims;
        }
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          stopAuto();
          goTo(idx + 1);
        });
      }

      function startAuto() {
        if (prefersReducedMotion()) return;
        stopAuto();
        dwellTimer = window.setTimeout(() => {
          goTo(idx + 1);
          cycleTimer = window.setInterval(() => goTo(idx + 1), 2300);
        }, 1400);
      }

      function stopAuto() {
        if (dwellTimer) {
          clearTimeout(dwellTimer);
          dwellTimer = null;
        }
        if (cycleTimer) {
          clearInterval(cycleTimer);
          cycleTimer = null;
        }
      }

      cover.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse') startAuto();
      });
      cover.addEventListener('pointerleave', stopAuto);
    });
  }

  /* =========================================
     CASE STUDY DETAIL PAGE RENDERER
     ========================================= */
  function renderProject() {
    const data = window.PORTFOLIO_DATA;
    const container = document.getElementById('project-container');
    if (!container) return;

    const params = new URLSearchParams(window.location.search);
    const reqId = params.get('id');
    let pIdx = data.projects.findIndex((p) => p.id === reqId);
    if (pIdx === -1) pIdx = 0;
    const project = data.projects[pIdx];
    const num = String(pIdx + 1).padStart(2, '0');

    // Apply per-project ambient surface color
    const surface = project.surface || '#F6F4EE';
    document.documentElement.style.setProperty('--page-surface', surface);
    document.title = `${t(project.title)} — Siyu Liu`;

    // Reset lightbox registry
    lightboxItems = [];

    const catObj = data.categories.find((c) => c.id === project.category);
    const catName = catObj ? t(catObj.label) : '';

    // Metadata strip
    const metaHtml = (project.meta || [])
      .map(
        (m) => `
        <div class="meta-item">
          <dt>${t(m.label)}</dt>
          <dd>${t(m.value)}</dd>
        </div>
      `
      )
      .join('');

    // Chapter nav anchors
    const subAnchorsHtml = (project.sections || [])
      .filter((sec) => sec.navLabel)
      .map((sec) => `<a href="#${sec.id}">${t(sec.navLabel)}</a>`)
      .join('');

    const totalProcessImages = (project.processGroups || []).reduce(
      (sum, g) => sum + (g.items ? g.items.length : 0),
      0
    );

    const processJumpHtml =
      totalProcessImages > 0
        ? `<button type="button" class="process-jump-btn tabular" id="jump-to-process">02 &nbsp;${t(data.ui.processChapter)} (${totalProcessImages}) +</button>`
        : `<span class="tabular" style="font-size:11.5px;color:var(--muted)">${catName}</span>`;

    // Build sections
    const sectionsHtml = (project.sections || [])
      .map((sec, sIdx) => {
        const secId = sec.id || `sec-${sIdx + 1}`;
        const sNum = String(sIdx + 1).padStart(2, '0');
        let bodyHtml = '';

        if (sec.video) {
          bodyHtml += `
            <div class="cinema-stage">
              <video controls controlslist="nodownload" playsinline preload="metadata" poster="${sec.video.poster || ''}">
                <source src="${sec.video.src}" type="video/mp4" />
              </video>
            </div>
            <div class="cinema-caption">
              <span>${t(sec.video.caption)}</span>
              <span class="tabular">${sec.video.specs || ''}</span>
            </div>
          `;
        }

        if (sec.items && sec.items.length) {
          const colsClass = sec.cols === 3 ? 'cols-3' : sec.cols === 2 ? 'cols-2' : '';
          const figs = sec.items
            .map((item) => {
              const lbIdx = lightboxItems.length;
              lightboxItems.push({
                src: item.src,
                caption: t(item.caption),
                dims: item.dims || ''
              });
              const padCls = item.padded ? 'padded' : '';
              return `
                <figure class="art-figure">
                  <button type="button" class="art-trigger ${padCls}" data-lb-index="${lbIdx}" aria-label="Zoom artwork: ${t(item.caption)}">
                    <img src="${item.src}" alt="${t(item.caption)}" loading="lazy" decoding="async" draggable="false" />
                  </button>
                  <figcaption class="art-caption">
                    <span>${t(item.caption)}</span>
                    <span class="tabular">${item.dims || ''}</span>
                  </figcaption>
                </figure>
              `;
            })
            .join('');
          bodyHtml += `<div class="media-grid ${colsClass}" style="${sec.video ? 'margin-top:28px' : ''}">${figs}</div>`;
        }

        return `
          <section class="case-section" id="${secId}">
            <div class="section-head">
              <span class="section-num tabular">${sNum}</span>
              <h2>${t(sec.title)}</h2>
              ${sec.note ? `<p class="section-note">${t(sec.note)}</p>` : ''}
            </div>
            ${bodyHtml}
          </section>
        `;
      })
      .join('');

    // Build Opt-in Process Book (#process-panel)
    let processHtml = '';
    if (project.processGroups && project.processGroups.length > 0) {
      const groupsHtml = project.processGroups
        .map((grp, gIdx) => {
          const gCols = grp.cols === 3 ? 'cols-3' : grp.cols === 2 ? 'cols-2' : '';
          const pFigs = (grp.items || [])
            .map((item) => {
              const lbIdx = lightboxItems.length;
              lightboxItems.push({
                src: item.src,
                caption: t(item.caption),
                dims: item.dims || ''
              });
              return `
                <figure class="art-figure">
                  <button type="button" class="art-trigger" data-lb-index="${lbIdx}" aria-label="Zoom process board: ${t(item.caption)}">
                    <img data-src="${item.src}" alt="${t(item.caption)}" decoding="async" draggable="false" />
                  </button>
                  <figcaption class="art-caption">
                    <span>${t(item.caption)}</span>
                    <span class="tabular">${item.dims || ''}</span>
                  </figcaption>
                </figure>
              `;
            })
            .join('');

          return `
            <details class="process-group" data-proc-group="${gIdx}">
              <summary>
                <span>${t(grp.title)} <span class="tabular" style="color:var(--muted);font-weight:400">(${grp.items.length})</span></span>
                <span class="group-indicator" aria-hidden="true">+</span>
              </summary>
              <div class="process-group-body">
                ${grp.desc ? `<p class="process-group-desc">${t(grp.desc)}</p>` : ''}
                <div class="media-grid ${gCols}">${pFigs}</div>
              </div>
            </details>
          `;
        })
        .join('');

      processHtml = `
        <section class="process-panel" id="process-panel">
          <details class="process-book" id="process-book">
            <summary>
              <div>
                <p class="eyebrow" style="margin-bottom:4px">${t(data.ui.processEyebrow)}</p>
                <h2 class="process-book-title">${t(data.ui.processTitle)}</h2>
              </div>
              <span class="summary-pill tabular" id="process-book-pill">${t(data.ui.viewProcess)} (${totalProcessImages}) +</span>
            </summary>
            <div class="process-groups-wrap">
              ${groupsHtml}
            </div>
          </details>
        </section>
      `;
    }

    // Prev / Next Projects
    const prevProj = data.projects[(pIdx - 1 + data.projects.length) % data.projects.length];
    const nextProj = data.projects[(pIdx + 1) % data.projects.length];

    container.innerHTML = `
      <a class="back-link" href="index.html#work">← <span>${t(data.ui.allWorks)}</span></a>
      <header class="project-header">
        <p class="eyebrow tabular">${catName.toUpperCase()} / ${num}</p>
        <h1>${t(project.title)}</h1>
        <p class="project-summary">${t(project.summary)}</p>
        <dl class="meta-strip">${metaHtml}</dl>
      </header>

      <nav class="chapter-nav" aria-label="Project sections">
        <div class="chapter-links">
          <a href="#project-main" class="is-primary tabular">01 &nbsp;${t(data.ui.finishedChapter)}</a>
          ${subAnchorsHtml}
        </div>
        ${processJumpHtml}
      </nav>

      <div id="finished-work">${sectionsHtml}</div>
      ${processHtml}

      <nav class="project-pager" aria-label="Project pagination">
        <a class="pager-prev" href="project.html?id=${encodeURIComponent(prevProj.id)}">
          <span class="pager-label">← ${t(data.ui.prevProject)}</span>
          <span class="pager-title">${t(prevProj.title)}</span>
        </a>
        <a class="pager-all tabular" href="index.html#work">${t(data.ui.allWorks)} (01—08)</a>
        <a class="pager-next" href="project.html?id=${encodeURIComponent(nextProj.id)}">
          <span class="pager-label">${t(data.ui.nextProject)} →</span>
          <span class="pager-title">${t(nextProj.title)}</span>
        </a>
      </nav>
    `;

    // Wire up process accordion lazy hydration & mutual exclusion
    const processBook = document.getElementById('process-book');
    const bookPill = document.getElementById('process-book-pill');
    const groups = Array.from(container.querySelectorAll('.process-group'));

    function hydrateGroup(grpEl) {
      grpEl.querySelectorAll('img[data-src]').forEach((img) => {
        img.src = img.getAttribute('data-src');
        img.removeAttribute('data-src');
      });
    }

    if (processBook) {
      processBook.addEventListener('toggle', () => {
        if (bookPill) {
          bookPill.textContent = processBook.open
            ? `${t(data.ui.hideProcess)} (${totalProcessImages}) −`
            : `${t(data.ui.viewProcess)} (${totalProcessImages}) +`;
        }
        const jBtn = document.getElementById('jump-to-process');
        if (jBtn) {
          jBtn.setAttribute('aria-expanded', processBook.open ? 'true' : 'false');
          jBtn.innerHTML = processBook.open
            ? `02 &nbsp;${t(data.ui.processChapter)} (${totalProcessImages}) −`
            : `02 &nbsp;${t(data.ui.processChapter)} (${totalProcessImages}) +`;
        }
        if (processBook.open && groups.length > 0 && !groups.some((g) => g.open)) {
          groups[0].open = true;
          hydrateGroup(groups[0]);
        }
      });
    }

    groups.forEach((grp) => {
      grp.addEventListener('toggle', () => {
        const ind = grp.querySelector('.group-indicator');
        if (ind) ind.textContent = grp.open ? '−' : '+';
        if (grp.open) {
          hydrateGroup(grp);
          groups.forEach((other) => {
            if (other !== grp && other.open) other.open = false;
          });
        }
      });
    });

    const jumpBtn = document.getElementById('jump-to-process');
    if (jumpBtn && processBook) {
      jumpBtn.addEventListener('click', () => {
        processBook.open = true;
        if (groups[0]) {
          groups[0].open = true;
          hydrateGroup(groups[0]);
        }
        document.getElementById('process-panel').scrollIntoView({ behavior: 'smooth' });
      });
    }

    // Wire up Lightbox triggers
    container.querySelectorAll('[data-lb-index]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-lb-index'), 10);
        openLightbox(idx, btn);
      });
    });
  }

  /* =========================================
     LIGHTBOX VIEWER (<dialog id="lightbox">)
     ========================================= */
  function initLightbox() {
    const dialog = document.getElementById('lightbox');
    if (!dialog) return;

    const closeBtn = document.getElementById('lb-close');
    const prevBtn = document.getElementById('lb-prev');
    const nextBtn = document.getElementById('lb-next');

    closeBtn.addEventListener('click', () => dialog.close());
    prevBtn.addEventListener('click', () => stepLightbox(-1));
    nextBtn.addEventListener('click', () => stepLightbox(1));

    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });

    dialog.addEventListener('close', () => {
      if (lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
        lastTriggerEl.focus();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (!dialog.open) return;
      if (e.key === 'ArrowLeft') stepLightbox(-1);
      if (e.key === 'ArrowRight') stepLightbox(1);
    });
  }

  function openLightbox(index, triggerEl) {
    const dialog = document.getElementById('lightbox');
    if (!dialog || !lightboxItems.length) return;
    lastTriggerEl = triggerEl || null;
    lightboxIndex = (index + lightboxItems.length) % lightboxItems.length;
    updateLightboxSlide();
    if (!dialog.open) dialog.showModal();
  }

  function stepLightbox(delta) {
    if (!lightboxItems.length) return;
    lightboxIndex = (lightboxIndex + delta + lightboxItems.length) % lightboxItems.length;
    updateLightboxSlide();
  }

  function updateLightboxSlide() {
    const item = lightboxItems[lightboxIndex];
    if (!item) return;
    const img = document.getElementById('lb-img');
    const cap = document.getElementById('lb-caption');
    const dims = document.getElementById('lb-dims');
    const counter = document.getElementById('lb-counter');

    img.src = item.src;
    img.alt = item.caption || '';
    cap.textContent = item.caption || '';
    dims.textContent = item.dims || '';
    counter.textContent = `${String(lightboxIndex + 1).padStart(2, '0')} / ${String(lightboxItems.length).padStart(2, '0')}`;
  }

  /* =========================================
     ABOUT & CONTACT PAGES
     ========================================= */
  function renderAbout() {
    const data = window.PORTFOLIO_DATA;
    const container = document.getElementById('about-container');
    if (!container) return;
    document.title = t(data.ui.aboutPageTitle);
    const ab = data.about;

    const colsHtml = ab.credentials
      .map(
        (col) => `
        <div class="cred-col">
          <h2>${t(col.heading)}</h2>
          <ul class="cred-list">
            ${col.items
              .map(
                (it) => `
                <li>
                  <strong>${t(it.title)}</strong>
                  <span>${t(it.sub)}</span>
                </li>
              `
              )
              .join('')}
          </ul>
        </div>
      `
      )
      .join('');

    container.innerHTML = `
      <div class="about-grid">
        <div>
          <div class="portrait-card">
            <img src="${ab.portrait}" alt="Siyu Liu illustrated self-portrait" draggable="false" />
          </div>
          <div class="portrait-note">
            <span>${t(ab.portraitCaption)}</span>
            <span>Savannah / Atlanta</span>
          </div>
        </div>
        <div class="about-prose">
          <p class="eyebrow">${t(ab.eyebrow)}</p>
          <h1>${t(ab.greeting)}</h1>
          ${ab.paragraphs.map((p) => `<p>${t(p)}</p>`).join('')}
          <div style="margin-top:28px">
            <a class="inline-cta" href="contact.html">
              <span>${t(data.ui.closingBtn)}</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </div>
      </div>
      <div class="cred-grid">${colsHtml}</div>
    `;
  }

  function renderContact() {
    const data = window.PORTFOLIO_DATA;
    const container = document.getElementById('contact-container');
    if (!container) return;
    document.title = t(data.ui.contactPageTitle);
    const ct = data.contact;

    container.innerHTML = `
      <p class="eyebrow">${t(ct.eyebrow)}</p>
      <h1>${t(ct.heading)}</h1>
      <p class="hero-sub">${t(ct.subtitle)}</p>
      <div>
        <a class="email-display" href="mailto:${ct.email}">${ct.email}</a>
        <button type="button" class="copy-email-btn" id="copy-email-btn">${t(data.ui.copyEmail)}</button>
      </div>
      <div class="social-table">
        ${ct.links
          .map(
            (lnk) => `
            <a class="social-row" href="${lnk.url}" target="${lnk.external ? '_blank' : '_self'}" ${lnk.external ? 'rel="noopener noreferrer"' : ''}>
              <span>${t(lnk.label)}</span>
              <span class="social-handle">${lnk.handle} ${lnk.external ? '↗' : '→'}</span>
            </a>
          `
          )
          .join('')}
      </div>
    `;

    const copyBtn = document.getElementById('copy-email-btn');
    if (copyBtn && navigator.clipboard) {
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(ct.email).then(() => {
          copyBtn.textContent = t(data.ui.copiedEmail);
          setTimeout(() => {
            copyBtn.textContent = t(data.ui.copyEmail);
          }, 2000);
        });
      });
    }
  }

  /* =========================================
     BOOTSTRAP & LANGUAGE TOGGLE
     ========================================= */
  function renderCurrentPage() {
    applyStaticI18n();
    const page = document.body.getAttribute('data-page');
    if (page === 'home') renderHome();
    else if (page === 'project') renderProject();
    else if (page === 'about') renderAbout();
    else if (page === 'contact') renderContact();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initProtection();
    initLightbox();

    const langBtn = document.getElementById('lang-toggle');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        currentLang = currentLang === 'en' ? 'zh' : 'en';
        localStorage.setItem(STORAGE_KEY, currentLang);
        renderCurrentPage();
      });
    }

    renderCurrentPage();
  });
})();

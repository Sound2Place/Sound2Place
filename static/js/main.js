(() => {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  /* 1. Mobile Navigation & Scrollspy */
  const navToggle = $("#nav-toggle");
  const navLinksWrap = $("#nav-links");
  const navLinks = $$(".nav-link");

  if (navToggle && navLinksWrap) {
    navToggle.addEventListener("click", () => {
      const open = navLinksWrap.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });
    navLinks.forEach((link) => {
      link.addEventListener("click", () => {
        navLinksWrap.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const sectionIds = navLinks
    .map((a) => a.getAttribute("href"))
    .filter((h) => h && h.startsWith("#"))
    .map((h) => h.slice(1));
  const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);

  function updateScrollspy() {
    const offset = window.scrollY + window.innerHeight * 0.32;
    let activeId = sectionIds[0] || "";
    for (const sec of sections) {
      if (sec.offsetTop <= offset) activeId = sec.id;
    }
    navLinks.forEach((link) => {
      link.classList.toggle("is-active", link.getAttribute("href") === `#${activeId}`);
    });
  }
  window.addEventListener("scroll", updateScrollspy, { passive: true });
  updateScrollspy();

  /* 2. Toast Helper */
  const toastEl = $("#toast");
  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove("is-visible"), 2200);
  }

  /* 3. Mutually Exclusive Audio Video Playback */
  const audioVideos = $$("video.audio-video");
  audioVideos.forEach((vid) => {
    vid.addEventListener("play", () => {
      audioVideos.forEach((other) => {
        if (other !== vid && !other.paused) other.pause();
      });
    });
  });

  function pauseVideosIn(container) {
    if (!container) return;
    $$("video", container).forEach((v) => {
      if (!v.paused) v.pause();
    });
  }

  /* 4. Occlusion Object Tabs, Wrist View Toggle & Sync */
  const occlusionTabs = $$("[data-occlusion-tab]");
  const occlusionPanels = $$("[data-occlusion-panel]");
  const wristModeBtns = $$("[data-wrist-mode]");
  const occlusionMedias = $$(".occlusion-media");
  let currentWristMode = "pip";

  function syncSlaveTime(master, slave) {
    if (!slave || slave.readyState < 1) return;
    const dur = Number.isFinite(slave.duration) && slave.duration > 0 ? slave.duration : Infinity;
    const target = Math.min(master.currentTime, Math.max(0, dur - 0.04));
    if (Math.abs(slave.currentTime - target) > 0.08) {
      try {
        slave.currentTime = target;
      } catch (_) {}
    }
  }

  $$("[data-sync-master]").forEach((master) => {
    const media = master.closest(".occlusion-media");
    const slave = media ? $("[data-sync-slave]", media) : null;
    if (!slave) return;

    const tryPlaySlave = () => {
      if (currentWristMode === "hide") return;
      slave.playbackRate = master.playbackRate;
      syncSlaveTime(master, slave);
      const p = slave.play();
      if (p && typeof p.catch === "function") p.catch(() => {});
    };

    master.addEventListener("play", tryPlaySlave);
    master.addEventListener("playing", tryPlaySlave);
    master.addEventListener("pause", () => slave.pause());
    master.addEventListener("waiting", () => slave.pause());
    master.addEventListener("ended", () => slave.pause());
    master.addEventListener("seeked", () => syncSlaveTime(master, slave));
    master.addEventListener("ratechange", () => {
      slave.playbackRate = master.playbackRate;
    });
    master.addEventListener("timeupdate", () => {
      if (currentWristMode === "hide" || master.paused || slave.readyState < 2) return;
      const dur = Number.isFinite(slave.duration) && slave.duration > 0 ? slave.duration : Infinity;
      if (master.currentTime < dur - 0.05 && Math.abs(master.currentTime - slave.currentTime) > 0.2) {
        try {
          slave.currentTime = master.currentTime;
        } catch (_) {}
      }
    });
  });

  occlusionTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-occlusion-tab");
      occlusionPanels.forEach((panel) => {
        pauseVideosIn(panel);
        panel.hidden = panel.getAttribute("data-occlusion-panel") !== target;
      });
      occlusionTabs.forEach((btn) => {
        const active = btn === tab;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });
    });
  });

  wristModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-wrist-mode") || "pip";
      currentWristMode = mode;
      wristModeBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      occlusionMedias.forEach((media) => {
        media.classList.remove("mode-pip", "mode-side", "mode-hide");
        media.classList.add(`mode-${mode}`);
        const master = $("[data-sync-master]", media);
        const slave = $("[data-sync-slave]", media);
        if (!slave) return;
        if (mode === "hide") {
          slave.pause();
        } else if (master && !master.paused) {
          syncSlaveTime(master, slave);
          slave.play().catch(() => {});
        }
      });
    });
  });

  /* 5. ReCAudio Object + Release-Height Switcher */
  const recObjTabs = $$("[data-rec-obj]");
  const recHeightBtns = $$("[data-rec-height]");
  const recVidMM = $("#rec-video-mmaudio");
  const recSrcMM = $("#rec-src-mmaudio");
  const recVidOurs = $("#rec-video-recaudio");
  const recSrcOurs = $("#rec-src-recaudio");
  let recObj = "bowl";
  let recHeight = "high";

  function updateRecAudioPair() {
    if (!recVidMM || !recSrcMM || !recVidOurs || !recSrcOurs) return;
    recVidMM.pause();
    recVidOurs.pause();
    recVidMM.poster = `static/videos/posters/recaudio_${recHeight}_${recObj}_mmaudio.jpg`;
    recSrcMM.src = `static/videos/recaudio/${recHeight}_${recObj}_mmaudio.mp4`;
    recVidMM.load();
    recVidOurs.poster = `static/videos/posters/recaudio_${recHeight}_${recObj}_recaudio.jpg`;
    recSrcOurs.src = `static/videos/recaudio/${recHeight}_${recObj}_recaudio.mp4`;
    recVidOurs.load();
  }

  recObjTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      recObj = tab.getAttribute("data-rec-obj") || "bowl";
      recObjTabs.forEach((b) => {
        const active = b === tab;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      updateRecAudioPair();
    });
  });

  recHeightBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      recHeight = btn.getAttribute("data-rec-height") || "high";
      recHeightBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      updateRecAudioPair();
    });
  });

  /* 6. Quantitative Results Table Tabs & Show-All */
  const tableTabs = $$("[data-table-tab]");
  const tablePanels = $$("[data-table-panel]");
  const showAllBtn = $("#toggle-all-tables");
  let activeTableTab = "real";
  let showAllTables = false;

  function renderTables() {
    tablePanels.forEach((panel) => {
      const id = panel.getAttribute("data-table-panel");
      panel.hidden = !showAllTables && id !== activeTableTab;
    });
    tableTabs.forEach((btn) => {
      const active = !showAllTables && btn.getAttribute("data-table-tab") === activeTableTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    if (showAllBtn) {
      showAllBtn.setAttribute("aria-pressed", String(showAllTables));
      showAllBtn.textContent = showAllTables ? "Tabbed View" : "Show All Tables";
    }
  }

  tableTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeTableTab = tab.getAttribute("data-table-tab") || "real";
      showAllTables = false;
      renderTables();
    });
  });

  if (showAllBtn) {
    showAllBtn.addEventListener("click", () => {
      showAllTables = !showAllTables;
      renderTables();
    });
  }

  $$(".booktabs td.num").forEach((td) => {
    if (td.textContent.includes(" / ")) {
      td.innerHTML = td.innerHTML.split(" / ").join('<span class="cell-sep">/</span>');
    }
  });

  /* 7. Click-to-Zoom Figure Lightbox */
  const lightbox = $("#lightbox");
  const lightboxImg = $("#lightbox-img");
  const lightboxCaption = $("#lightbox-caption");
  const lightboxClose = $("#lightbox-close");

  function openLightbox(img) {
    if (!lightbox || !lightboxImg) return;
    lightboxImg.src = img.currentSrc || img.src;
    lightboxImg.alt = img.alt || "";
    if (lightboxCaption) {
      const fig = img.closest("figure");
      const cap = fig ? $("figcaption", fig) : null;
      lightboxCaption.textContent = cap ? cap.textContent.trim() : img.alt || "";
    }
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  $$(".zoomable-figure, .teaser-img").forEach((img) => {
    img.addEventListener("click", () => openLightbox(img));
  });

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox && lightbox.classList.contains("is-open")) closeLightbox();
  });

  /* 8. BibTeX One-Click Copy */
  const copyBtn = $("#copy-bibtex");
  const bibtexEl = $("#bibtex-code");

  if (copyBtn && bibtexEl) {
    copyBtn.addEventListener("click", async () => {
      const text = bibtexEl.textContent.trim();
      let ok = false;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(text);
          ok = true;
        }
      } catch (_) {}

      if (!ok) {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          ok = document.execCommand("copy");
        } catch (_) {}
        document.body.removeChild(ta);
      }

      if (ok) {
        const prev = copyBtn.textContent;
        copyBtn.textContent = "Copied!";
        copyBtn.classList.add("is-copied");
        showToast("BibTeX copied.");
        window.setTimeout(() => {
          copyBtn.textContent = prev;
          copyBtn.classList.remove("is-copied");
        }, 2000);
      }
    });
  }
})();

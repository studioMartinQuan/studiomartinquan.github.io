/* ==========================================================================
   STUDIO MARTIN QUÂN — Interactive Portfolio, Hero Motion & Video Lightbox
   ========================================================================== */

(() => {
  const data = window.STUDIO_GALLERY || {
    site: {},
    hero: { intervalMs: 5500, video: null, slides: [] },
    heroImage: "",
    totalPhotos: 0,
    totalVideos: 0,
    totalAlbums: 0,
    albums: [],
  };

  const state = {
    category: "all",
    albumId: "all",
    visibleLimit: 24,
    filteredPhotos: [],
    lightboxIndex: 0,
    heroIndex: 0,
    heroTimer: null,
  };

  const PAGE_STEP = 24;

  // DOM References
  const navbar = document.getElementById("navbar");
  const themeToggle = document.getElementById("themeToggle");
  const menuToggle = document.getElementById("menuToggle");
  const mobileMenu = document.getElementById("mobileMenu");
  const heroSlidesWrap = document.getElementById("heroSlides");
  const heroControls = document.getElementById("heroControls");
  const heroSlideIndex = document.getElementById("heroSlideIndex");
  const heroSlideTitle = document.getElementById("heroSlideTitle");
  const heroProgressBar = document.getElementById("heroProgressBar");
  const heroDots = document.getElementById("heroDots");
  const heroPrev = document.getElementById("heroPrev");
  const heroNext = document.getElementById("heroNext");
  const statAlbums = document.getElementById("statAlbums");
  const statPhotos = document.getElementById("statPhotos");
  const albumsGrid = document.getElementById("albumsGrid");
  const categoryTabs = document.getElementById("categoryTabs");
  const albumPills = document.getElementById("albumPills");
  const galleryGrid = document.getElementById("galleryGrid");
  const galleryCount = document.getElementById("galleryCount");
  const resetFilterBtn = document.getElementById("resetFilterBtn");
  const loadMoreWrap = document.getElementById("loadMoreWrap");
  const loadMoreBtn = document.getElementById("loadMoreBtn");
  const backToTop = document.getElementById("backToTop");
  const toastEl = document.getElementById("toast");

  // Lightbox References
  const lightbox = document.getElementById("lightbox");
  const lightboxBackdrop = document.getElementById("lightboxBackdrop");
  const lightboxStage = document.getElementById("lightboxStage");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxVideo = document.getElementById("lightboxVideo");
  const lightboxAlbum = document.getElementById("lightboxAlbum");
  const lightboxCounter = document.getElementById("lightboxCounter");
  const lightboxPrev = document.getElementById("lightboxPrev");
  const lightboxNext = document.getElementById("lightboxNext");
  const lightboxClose = document.getElementById("lightboxClose");
  const lightboxZoom = document.getElementById("lightboxZoom");

  // Booking / Contact References
  const bookingForm = document.getElementById("bookingForm");
  const bookingPackage = document.getElementById("bookingPackage");
  const bookingConcept = document.getElementById("bookingConcept");
  const copyPhoneBtn = document.getElementById("copyPhoneBtn");
  const socialLinks = document.getElementById("socialLinks");

  let toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 3200);
  }

  /* --------------------------------------------------------------------------
     Theme Switcher (Dark Magazine Default / Minimalist Light Optional)
     -------------------------------------------------------------------------- */
  function initTheme() {
    const saved = localStorage.getItem("smq-theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.setAttribute("data-theme", saved);
    }
    themeToggle?.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme") || "dark";
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("smq-theme", next);
      showToast(next === "dark" ? "Đã chuyển sang nền Tối sang trọng" : "Đã chuyển sang nền Sáng tối giản");
    });
  }

  /* --------------------------------------------------------------------------
     Navbar & Mobile Drawer
     -------------------------------------------------------------------------- */
  function initNav() {
    const onScroll = () => {
      const y = window.scrollY;
      navbar?.classList.toggle("scrolled", y > 40);
      backToTop?.classList.toggle("visible", y > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const closeMenu = () => {
      menuToggle?.classList.remove("open");
      menuToggle?.setAttribute("aria-expanded", "false");
      mobileMenu?.classList.remove("open");
      mobileMenu?.setAttribute("aria-hidden", "true");
      document.body.classList.remove("no-scroll");
    };

    menuToggle?.addEventListener("click", () => {
      const isOpen = mobileMenu?.classList.toggle("open");
      menuToggle.classList.toggle("open", Boolean(isOpen));
      menuToggle.setAttribute("aria-expanded", String(Boolean(isOpen)));
      mobileMenu?.setAttribute("aria-hidden", String(!isOpen));
      document.body.classList.toggle("no-scroll", Boolean(isOpen));
    });

    mobileMenu?.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    backToTop?.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* --------------------------------------------------------------------------
     Cinematic Animated Hero Banner (Video OR Multi-Photo Ken Burns Slideshow)
     -------------------------------------------------------------------------- */
  function initHero() {
    if (!heroSlidesWrap) return;

    const heroConfig = data.hero || {};
    const heroVideo = heroConfig.video;

    // Mode 1: Looping Background Video if configured
    if (heroVideo && heroVideo.src) {
      const vid = document.createElement("video");
      vid.className = "hero-video";
      vid.src = heroVideo.src;
      if (heroVideo.poster) vid.poster = heroVideo.poster;
      vid.autoplay = true;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      heroSlidesWrap.innerHTML = "";
      heroSlidesWrap.appendChild(vid);
      heroControls?.classList.add("hidden");
      return;
    }

    // Mode 2: Cinematic Ken Burns Crossfade Slideshow
    const slides =
      Array.isArray(heroConfig.slides) && heroConfig.slides.length
        ? heroConfig.slides
        : data.heroImage
          ? [{ src: data.heroImage, title: "Studio Martin Quân", position: "center 15%" }]
          : [];

    if (!slides.length) return;

    const intervalMs = Math.max(3000, Number(heroConfig.intervalMs) || 5500);
    heroSlidesWrap.innerHTML = "";

    const slideEls = slides.map((s, idx) => {
      const el = document.createElement("div");
      el.className = `hero-slide${idx === 0 ? " active" : ""}`;
      el.style.backgroundImage = `url("${s.src}")`;
      el.style.backgroundPosition = s.position || "center 18%";
      heroSlidesWrap.appendChild(el);
      return el;
    });

    if (slides.length <= 1) {
      heroControls?.classList.add("hidden");
      return;
    }

    heroControls?.classList.remove("hidden");
    if (heroDots) {
      heroDots.innerHTML = "";
      slides.forEach((s, idx) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `hero-dot${idx === 0 ? " active" : ""}`;
        dot.setAttribute("aria-label", `Banner ${idx + 1}: ${s.title}`);
        dot.addEventListener("click", () => goToHeroSlide(idx));
        heroDots.appendChild(dot);
      });
    }

    function restartProgress() {
      if (!heroProgressBar) return;
      heroProgressBar.classList.remove("running");
      heroProgressBar.style.animationDuration = `${intervalMs}ms`;
      void heroProgressBar.offsetWidth;
      heroProgressBar.classList.add("running");
    }

    function goToHeroSlide(nextIdx) {
      const total = slides.length;
      const target = (nextIdx + total) % total;
      const prev = state.heroIndex;

      if (target !== prev) {
        slideEls[prev].classList.remove("active");
        slideEls[prev].classList.add("leaving");
        setTimeout(() => slideEls[prev].classList.remove("leaving"), 1400);

        slideEls[target].classList.remove("leaving");
        slideEls[target].classList.add("active");
        state.heroIndex = target;
      }

      if (heroSlideIndex) {
        heroSlideIndex.textContent = `${String(target + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
      }
      if (heroSlideTitle) {
        heroSlideTitle.textContent = slides[target].title || "";
      }
      heroDots?.querySelectorAll(".hero-dot").forEach((d, i) => {
        d.classList.toggle("active", i === target);
      });

      // Preload next slide image
      const upcoming = slides[(target + 1) % total];
      if (upcoming?.src) new Image().src = upcoming.src;

      restartProgress();
      clearInterval(state.heroTimer);
      state.heroTimer = setInterval(() => goToHeroSlide(state.heroIndex + 1), intervalMs);
    }

    heroPrev?.addEventListener("click", () => goToHeroSlide(state.heroIndex - 1));
    heroNext?.addEventListener("click", () => goToHeroSlide(state.heroIndex + 1));

    // Pause autoplay when tab hidden to keep transitions crisp
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearInterval(state.heroTimer);
      } else {
        goToHeroSlide(state.heroIndex);
      }
    });

    goToHeroSlide(0);
  }

  /* --------------------------------------------------------------------------
     Hydrate Metrics & Dynamic Site Metadata
     -------------------------------------------------------------------------- */
  function initSiteMeta() {
    const yearEl = document.getElementById("currentYear");
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    if (statAlbums) {
      statAlbums.textContent = String(data.totalAlbums || data.albums.length).padStart(2, "0");
    }
    if (statPhotos) {
      statPhotos.textContent = `${data.totalPhotos || 0}+`;
    }

    const site = data.site || {};
    if (socialLinks) {
      if (site.facebookUrl) {
        const fb = document.createElement("a");
        fb.href = site.facebookUrl;
        fb.target = "_blank";
        fb.rel = "noopener noreferrer";
        fb.className = "social-pill";
        fb.textContent = "Facebook";
        socialLinks.appendChild(fb);
      }
      if (site.instagramUrl) {
        const ig = document.createElement("a");
        ig.href = site.instagramUrl;
        ig.target = "_blank";
        ig.rel = "noopener noreferrer";
        ig.className = "social-pill";
        ig.textContent = "Instagram";
        socialLinks.appendChild(ig);
      }
    }

    if (bookingConcept && data.albums.length) {
      data.albums.forEach((album) => {
        const opt = document.createElement("option");
        opt.value = `${album.title} (${album.category})`;
        opt.textContent = `${album.title} — ${album.category}`;
        bookingConcept.appendChild(opt);
      });
    }
  }

  /* --------------------------------------------------------------------------
     Render Featured Concept Album Cards
     -------------------------------------------------------------------------- */
  function renderAlbumCards() {
    if (!albumsGrid) return;
    albumsGrid.innerHTML = "";

    data.albums.forEach((album) => {
      const imgCount = album.count - (album.videoCount || 0);
      const countText =
        album.videoCount > 0
          ? `${imgCount} ảnh · ${album.videoCount} clip`
          : `${album.count} ảnh`;

      const card = document.createElement("button");
      card.type = "button";
      card.className = "album-card reveal in-view";
      card.setAttribute("aria-label", `Xem album ${album.title} gồm ${countText}`);
      card.innerHTML = `
        <img src="${album.cover}" alt="${escapeHtml(album.title)}" loading="lazy" decoding="async" />
        <div class="album-card-overlay">
          <div class="album-card-top">
            <span class="album-cat-badge">${escapeHtml(album.category)}</span>
            <span class="album-count-badge">${countText}</span>
          </div>
          <div class="album-card-bottom">
            <h3>${escapeHtml(album.title)}</h3>
            <p>${escapeHtml(album.tag)}</p>
          </div>
        </div>
      `;
      card.addEventListener("click", () => {
        state.category = "all";
        state.albumId = album.id;
        state.visibleLimit = 60;
        syncCategoryTabs();
        renderAlbumPills();
        renderGallery();
        document.getElementById("portfolio")?.scrollIntoView({ behavior: "smooth" });
      });
      albumsGrid.appendChild(card);
    });
  }

  /* --------------------------------------------------------------------------
     Render Album Filter Pills & Masonry Grid (Photos + Videos)
     -------------------------------------------------------------------------- */
  function syncCategoryTabs() {
    categoryTabs?.querySelectorAll(".cat-tab").forEach((btn) => {
      const active = btn.dataset.category === state.category;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function renderAlbumPills() {
    if (!albumPills) return;
    albumPills.innerHTML = "";

    const matchingAlbums =
      state.category === "all"
        ? data.albums
        : data.albums.filter((a) => a.category.toLowerCase() === state.category.toLowerCase());

    const totalInCat = matchingAlbums.reduce((sum, a) => sum + a.count, 0);

    const allPill = document.createElement("button");
    allPill.type = "button";
    allPill.className = `album-pill${state.albumId === "all" ? " active" : ""}`;
    allPill.innerHTML = `Tất cả<span>${totalInCat}</span>`;
    allPill.addEventListener("click", () => {
      state.albumId = "all";
      state.visibleLimit = PAGE_STEP;
      renderAlbumPills();
      renderGallery();
    });
    albumPills.appendChild(allPill);

    matchingAlbums.forEach((album) => {
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `album-pill${state.albumId === album.id ? " active" : ""}`;
      pill.innerHTML = `${escapeHtml(album.title)}<span>${album.count}</span>`;
      pill.addEventListener("click", () => {
        state.albumId = album.id;
        state.visibleLimit = 60;
        renderAlbumPills();
        renderGallery();
      });
      albumPills.appendChild(pill);
    });
  }

  function getFilteredPhotos() {
    let albums = data.albums;
    if (state.category !== "all") {
      albums = albums.filter((a) => a.category.toLowerCase() === state.category.toLowerCase());
    }
    if (state.albumId !== "all") {
      albums = albums.filter((a) => a.id === state.albumId);
    }
    return albums.flatMap((a) => a.photos);
  }

  function renderGallery() {
    if (!galleryGrid) return;
    state.filteredPhotos = getFilteredPhotos();
    const visible = state.filteredPhotos.slice(0, state.visibleLimit);

    galleryGrid.innerHTML = "";

    const frag = document.createDocumentFragment();
    visible.forEach((item, idx) => {
      const isVideo = item.type === "video";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `photo-item${isVideo ? " is-video" : ""}`;
      btn.setAttribute(
        "aria-label",
        isVideo
          ? `Phát video trong ${item.albumTitle}`
          : `Phóng to ảnh ${idx + 1} trong ${item.albumTitle}`
      );
      btn.innerHTML = `
        <img
          src="${item.thumb}"
          alt="${escapeHtml(item.albumTitle)} — Studio Martin Quân"
          width="${item.w}"
          height="${item.h}"
          loading="lazy"
          decoding="async"
        />
        ${
          isVideo
            ? `
          <span class="video-badge">
            <span class="video-badge-dot"></span>
            VIDEO${item.duration ? ` · ${escapeHtml(item.duration)}` : ""}
          </span>
          <span class="video-play-center" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z"></path>
            </svg>
          </span>
        `
            : ""
        }
        <div class="photo-caption">
          <div>
            <strong>${escapeHtml(item.albumTitle)}</strong>
            <span>${escapeHtml(isVideo ? `Video · ${item.tag}` : item.tag)}</span>
          </div>
          <span class="photo-expand" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              ${
                isVideo
                  ? '<path d="M8 5v14l11-7z"></path>'
                  : '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"></path>'
              }
            </svg>
          </span>
        </div>
      `;
      btn.addEventListener("click", () => openLightbox(idx));
      frag.appendChild(btn);
    });
    galleryGrid.appendChild(frag);

    if (galleryCount) {
      const currentAlbum = data.albums.find((a) => a.id === state.albumId);
      const label = currentAlbum
        ? `Album "${currentAlbum.title}"`
        : state.category === "all"
          ? "Toàn bộ Portfolio"
          : `Thể loại ${state.category}`;
      galleryCount.textContent = `Đang hiển thị ${visible.length} / ${state.filteredPhotos.length} tác phẩm — ${label}`;
    }

    const isFiltered = state.category !== "all" || state.albumId !== "all";
    resetFilterBtn?.classList.toggle("hidden", !isFiltered);

    const hasMore = state.filteredPhotos.length > visible.length;
    loadMoreWrap?.classList.toggle("hidden", !hasMore);
  }

  function initFilters() {
    categoryTabs?.querySelectorAll(".cat-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.category = btn.dataset.category || "all";
        state.albumId = "all";
        state.visibleLimit = PAGE_STEP;
        syncCategoryTabs();
        renderAlbumPills();
        renderGallery();
      });
    });

    resetFilterBtn?.addEventListener("click", () => {
      state.category = "all";
      state.albumId = "all";
      state.visibleLimit = PAGE_STEP;
      syncCategoryTabs();
      renderAlbumPills();
      renderGallery();
    });

    loadMoreBtn?.addEventListener("click", () => {
      state.visibleLimit += PAGE_STEP;
      renderGallery();
    });
  }

  /* --------------------------------------------------------------------------
     Fullscreen Lightbox (Photos + Videos, Keyboard + Touch Swipe + Zoom)
     -------------------------------------------------------------------------- */
  function stopLightboxVideo() {
    if (!lightboxVideo) return;
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.load();
    lightboxVideo.classList.add("hidden");
  }

  function openLightbox(index) {
    if (!state.filteredPhotos.length || !lightbox) return;
    state.lightboxIndex = index;
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");
    updateLightboxMedia();
  }

  function closeLightbox() {
    if (!lightbox) return;
    stopLightboxVideo();
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    lightboxStage?.classList.remove("zoomed");
    document.body.classList.remove("no-scroll");
  }

  function stepLightbox(delta) {
    const total = state.filteredPhotos.length;
    if (!total) return;
    state.lightboxIndex = (state.lightboxIndex + delta + total) % total;
    lightboxStage?.classList.remove("zoomed");
    updateLightboxMedia();
  }

  function updateLightboxMedia() {
    const total = state.filteredPhotos.length;
    const item = state.filteredPhotos[state.lightboxIndex];
    if (!item || !lightboxImg) return;

    const isVideo = item.type === "video";
    lightboxAlbum.textContent = `${item.albumTitle} · ${isVideo ? "Video" : item.tag}`;
    lightboxCounter.textContent = `${String(state.lightboxIndex + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

    if (isVideo && lightboxVideo) {
      lightboxImg.classList.add("hidden");
      lightboxZoom?.classList.add("hidden");
      lightboxStage?.classList.remove("loading", "zoomed");
      lightboxVideo.classList.remove("hidden");
      lightboxVideo.poster = item.thumb;
      lightboxVideo.src = item.full;
      lightboxVideo.play().catch(() => {});
      return;
    }

    stopLightboxVideo();
    lightboxImg.classList.remove("hidden");
    lightboxZoom?.classList.remove("hidden");
    lightboxStage?.classList.add("loading");

    const preloader = new Image();
    preloader.onload = () => {
      lightboxImg.src = item.full;
      lightboxImg.alt = `${item.albumTitle} — Studio Martin Quân`;
      lightboxStage?.classList.remove("loading");
    };
    preloader.onerror = () => {
      lightboxImg.src = item.thumb;
      lightboxStage?.classList.remove("loading");
    };
    preloader.src = item.full;

    if (total > 1) {
      const nextItem = state.filteredPhotos[(state.lightboxIndex + 1) % total];
      const prevItem = state.filteredPhotos[(state.lightboxIndex - 1 + total) % total];
      if (nextItem.type !== "video") new Image().src = nextItem.full;
      if (prevItem.type !== "video") new Image().src = prevItem.full;
    }
  }

  function initLightbox() {
    lightboxClose?.addEventListener("click", closeLightbox);
    lightboxBackdrop?.addEventListener("click", closeLightbox);
    lightboxPrev?.addEventListener("click", () => stepLightbox(-1));
    lightboxNext?.addEventListener("click", () => stepLightbox(1));

    const toggleZoom = () => {
      if (lightboxImg?.classList.contains("hidden")) return;
      lightboxStage?.classList.toggle("zoomed");
    };
    lightboxZoom?.addEventListener("click", toggleZoom);
    lightboxImg?.addEventListener("click", toggleZoom);

    document.addEventListener("keydown", (e) => {
      if (!lightbox?.classList.contains("open")) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key.toLowerCase() === "z") toggleZoom();
    });

    let touchStartX = 0;
    lightboxStage?.addEventListener(
      "touchstart",
      (e) => {
        touchStartX = e.changedTouches[0].clientX;
      },
      { passive: true }
    );
    lightboxStage?.addEventListener(
      "touchend",
      (e) => {
        if (lightboxStage.classList.contains("zoomed")) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(dx) > 48) {
          stepLightbox(dx < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );
  }

  /* --------------------------------------------------------------------------
     Booking Helper & Clipboard
     -------------------------------------------------------------------------- */
  function initBooking() {
    document.querySelectorAll(".select-package-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pkg = btn.dataset.package;
        if (bookingPackage && pkg) {
          bookingPackage.value = pkg;
        }
        document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" });
        document.getElementById("bookingName")?.focus({ preventScroll: true });
        showToast("Đã chọn gói chụp — điền nhanh thông tin để gửi Zalo");
      });
    });

    copyPhoneBtn?.addEventListener("click", async () => {
      const phone = copyPhoneBtn.dataset.copy || "0986689213";
      try {
        await navigator.clipboard.writeText(phone);
        showToast("Đã sao chép số Zalo: 098 668 9213");
      } catch {
        showToast("Số Zalo: 098 668 9213");
      }
    });

    bookingForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = (document.getElementById("bookingName")?.value || "").trim();
      const pkg = bookingPackage?.value || "";
      const concept = bookingConcept?.value || "";
      const date = document.getElementById("bookingDate")?.value || "";
      const note = (document.getElementById("bookingNote")?.value || "").trim();

      const lines = [
        "Chào Studio Martin Quân, mình muốn đặt lịch chụp:",
        name ? `- Khách hàng: ${name}` : null,
        `- Gói quan tâm: ${pkg}`,
        `- Concept: ${concept}`,
        date ? `- Ngày dự kiến: ${date}` : null,
        note ? `- Ghi chú: ${note}` : null,
      ].filter(Boolean);

      const message = lines.join("\n");
      try {
        await navigator.clipboard.writeText(message);
        showToast("Đã sao chép tin nhắn đặt lịch! Hãy dán vào Zalo Studio.");
      } catch {
        showToast("Đang mở Zalo Studio Martin Quân...");
      }

      const zaloUrl = data.site?.zaloUrl || "https://zalo.me/0986689213";
      window.open(zaloUrl, "_blank", "noopener,noreferrer");
    });
  }

  /* --------------------------------------------------------------------------
     Scroll Reveal Observer
     -------------------------------------------------------------------------- */
  function initReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("in-view"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    items.forEach((el) => io.observe(el));
  }

  function escapeHtml(str) {
    return String(str || "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  // Boot
  initTheme();
  initNav();
  initHero();
  initSiteMeta();
  renderAlbumCards();
  renderAlbumPills();
  renderGallery();
  initFilters();
  initLightbox();
  initBooking();
  initReveal();
})();

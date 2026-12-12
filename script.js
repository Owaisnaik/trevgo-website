(() => {
  "use strict";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const preference = matchMedia("(prefers-reduced-motion: reduce)");

  // Header and reading progress
  const header = $("#siteHeader");
  const progress = $("#scrollProgress");
  const updateScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, Math.max(0, scrollY/max)) : 0) + ")";
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 40);
  };
  let progressFrame;
  function scheduleProgress() {
    if (!progressFrame) progressFrame = requestAnimationFrame(() => {
      progressFrame = 0;
      updateScroll();
    });
  }
  window.addEventListener("scroll", scheduleProgress, { passive: true });
  window.addEventListener("resize", scheduleProgress);
  const playback = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle("offscreen", !entry.isIntersecting));
  });
  $$(".home main > section").forEach(section => playback.observe(section));
  updateScroll();

  // Mobile navigation
  const menuToggle = $("#menuToggle");
  const mobileNav = $("#mobileNav");
  const closeMenu = () => {
    if (!menuToggle || !mobileNav) return;
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Open navigation");
    mobileNav.classList.remove("is-open");
  };
  if (menuToggle && mobileNav) {
    menuToggle.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
      mobileNav.classList.toggle("is-open", open);
      if (open) {
        mobileNav.scrollTop = 0;
        if (menuToggle.matches(":focus-visible")) $("a",mobileNav).focus({ preventScroll: true });
      }
    });
    $$("a", mobileNav).forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
  }

  // A real layout viewport keeps CSS breakpoints and canvas input coordinates in sync.
  const viewport = $('meta[name="viewport"]');
  const switcher = document.createElement("button");
  switcher.className = "view-switch";
  menuToggle.before(switcher);
  function layout(wide) {
    const width = 1280;
    const scale = Math.min(1, screen.width / width);
    viewport.content = wide ? "width=" + width + ", initial-scale=" + scale : "width=device-width, initial-scale=1";
    document.documentElement.classList.toggle("wide-view", wide);
    const label = wide ? "Mobile" : "Desktop";
    switcher.setAttribute("aria-label", "Switch to " + label.toLowerCase() + " view");
    switcher.title = switcher.getAttribute("aria-label");
    const path = wide ? "M6 2h12v20H6z M11 19h2" : "M2 4h20v13H2z M12 17v3 M8 20h8";
    switcher.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + path + '"/></svg>' + label;
  }
  let wide = false;
  try { wide = localStorage.getItem("trevgo-wide") === "1" && screen.width <= 1024; } catch {}
  layout(wide);
  switcher.onclick = () => {
    const chapter = [...document.querySelectorAll("main > section, .site-footer")].find(el => {
      const box = el.getBoundingClientRect();
      return box.top <= 90 && box.bottom > 90;
    });
    closeMenu();
    wide = !wide;
    try { localStorage.setItem("trevgo-wide", wide ? "1" : "0"); } catch {}
    layout(wide);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (chapter && chapter.id !== "drive") chapter.scrollIntoView({behavior:"instant",block:"start"});
      else if (chapter) scrollTo({top:0,behavior:"instant"});
    }));
  };

  // Use the same links on every page, with visual cues for the five destinations.
  menuToggle.setAttribute("aria-controls", "mobileNav");
  mobileNav.setAttribute("aria-label", "Site navigation");
  const glyphs = [
    "M6 2h12v20H6z M11 19h2 M10 5h4",
    "M3 12l2-6h14l2 6v6H3z M3 12h18 M6 15h2 M16 15h2 M5 18v2 M19 18v2",
    "M4 5l6 7-6 7 M12 5l6 7-6 7",
    "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M3 11h18 M12 21v-6l-5-4 M12 15l5-4",
    "M3 5h18v14H3z M3 6l9 7 9-7"
  ];
  $$("a", mobileNav).forEach((link,i) => {
    const title = link.textContent.replace("↗","").trim();
    link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + glyphs[i] + '"/></svg>';
    link.append(document.createTextNode(title));
  });
  document.addEventListener("pointerdown", e => {
    if (!mobileNav.contains(e.target) && !menuToggle.contains(e.target)) closeMenu();
  });
  document.addEventListener("focusin", e => {
    if (!mobileNav.contains(e.target) && !menuToggle.contains(e.target)) closeMenu();
  });
  mobileNav.addEventListener("keydown", e => {
    if (e.key === "Escape") menuToggle.focus();
  });
  matchMedia("(min-width:901px)").addEventListener("change", closeMenu);
  for (const panel of [mobileNav, $("#reel")].filter(Boolean)) {
    panel.addEventListener("pointermove", e => {
      if (preference.matches || e.pointerType !== "mouse") return;
      const rect = panel.getBoundingClientRect();
      panel.style.setProperty("--glint", (e.clientX-rect.left)+"px "+(e.clientY-rect.top)+"px");
    });
  }

  // Footer links remain expanded on wide screens and without JavaScript.
  $$(".footer-links > div:not(.footer-note)").forEach((group,i) => {
    const title = $("span",group);
    const button = document.createElement("button");
    button.textContent = title.textContent;
    const links = document.createElement("div");
    links.id = "footer-group-" + i;
    links.className = "footer-group";
    links.append(...$$("a",group));
    group.append(button,links);
    button.setAttribute("aria-controls",links.id);
    button.setAttribute("aria-expanded","false");
    button.onclick = () => button.setAttribute("aria-expanded",button.getAttribute("aria-expanded") !== "true");
  });

  const hero = $(".hero");
  if (hero && "IntersectionObserver" in window) {
    const panorama = $(".panorama");
    const shots = $$(".shot");
    const films = $$(".film video");
    const motion = $("#motion");
    const openerMotion = $(".drive-pause");
    let paused = preference.matches;
    let active = 0;

    function changeScene(step) {
      active = (active + step + shots.length) % shots.length;
      shots.forEach((shot, i) => shot.classList.toggle("active", i === active));
      $(".counter b").textContent = "0" + (active + 1);
      $(".counter span").textContent = ["Taxi", "Bike", "Auto"][active];
      $(".counter").style.setProperty("--at", ((active + 1) / shots.length) * 100 + "%");
    }
    let rotation;
    let manual = false;
    function scheduleScene() {
      clearInterval(rotation);
      if (!paused && !manual && !document.hidden && heroInView) {
        rotation = setInterval(() => changeScene(1), 8500);
      }
    }
    let heroInView = false;
    new IntersectionObserver(([entry]) => {
      heroInView = entry.isIntersecting;
      panorama.hidden = !heroInView;
      scheduleScene();
    }).observe(hero);
    for (const [button, step] of [
      [$("#prev"), -1],
      [$("#next"), 1],
    ]) {
      button.onclick = () => {
        manual = true;
        scheduleScene();
        $(".counter").setAttribute("aria-live", "polite");
        changeScene(step);
      };
    }
    hero.addEventListener("pointermove", (event) => {
      if (paused || event.pointerType !== "mouse") return;
      panorama.style.setProperty("--x", (0.5 - event.clientX / innerWidth) * 20 + "px");
      panorama.style.setProperty("--y", (0.5 - event.clientY / innerHeight) * 14 + "px");
    });

    // All scenes share a motion preference. Each road film can also be stopped locally.
    function setIcon(button, playing, label) {
      button.setAttribute("aria-label", (playing ? "Pause " : "Play ") + label);
      $("path", button).setAttribute("d", playing ? "M9 6v12M15 6v12" : "M8 5L18 12L8 19Z");
    }
    function play(video) {
      if (!video.src) video.src = video.dataset.src;
      video.play().catch(() => setIcon(video.nextElementSibling, false, "film"));
    }
    const visible = new Set();
    function syncVideo(video) {
      if (!paused && !document.hidden && visible.has(video) && !video.dataset.stopped) play(video);
      else video.pause();
    }
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
        syncVideo(target);
      }
    });
    films.forEach((video) => {
      const button = motion.cloneNode(true);
      button.removeAttribute("id");
      video.after(button);
      button.onclick = () => {
        if (video.paused) {
          delete video.dataset.stopped;
          play(video);
        } else {
          video.dataset.stopped = "true";
          video.pause();
        }
      };
      const update = () => setIcon(button, !video.paused, "film");
      video.onplay = video.onpause = update;
      update();
      observer.observe(video);
    });

    function setPaused(value) {
      paused = value;
      scheduleScene();
      document.body.classList.toggle("paused", paused);
      setIcon(motion, !paused, "motion");
      if (openerMotion) setIcon(openerMotion, !paused, "motion");
      films.forEach(syncVideo);
      if (paused) {
        panorama.removeAttribute("style");
        films.forEach((video) => video.style.removeProperty("--pan"));
      }
    }
    motion.onclick = () => setPaused(!paused);
    if (openerMotion) openerMotion.onclick = motion.onclick;
    preference.onchange = () => setPaused(preference.matches);
    document.addEventListener("visibilitychange", () => {
      scheduleScene();
      films.forEach(syncVideo);
    });
    setPaused(paused);

    const route = $("#journey");
    const reveal = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        target.classList.remove("pending");
        if (target === route) route.classList.add("drawing");
        reveal.unobserve(target);
      }
    });
    $$(".reveal").forEach((node) => {
      node.classList.add("pending");
      reveal.observe(node);
    });
    reveal.observe(route);
    const rides = $$(".ride-tabs button");
    const options = $$("[data-ride]");
    const panels = $$(".gallery article");
    options.forEach(
      (button) =>
        (button.onclick = () => {
          const ride = button.dataset.ride;
          options.forEach((item) => item.setAttribute("aria-pressed", item.dataset.ride === ride));
          panels.forEach((panel, i) => (panel.hidden = rides[i].dataset.ride !== ride));
          $(".sheet a").textContent = "Explore " + ride[0].toUpperCase() + ride.slice(1) + " ↗";
          route.classList.remove("drawing");
          route.getBoundingClientRect();
          route.classList.add("drawing");
        }),
    );

    let frame;
    window.addEventListener(
      "scroll",
      () => {
        if (frame || paused) return;
        frame = requestAnimationFrame(() => {
          frame = null;
          if (paused) return;
          if (heroInView) {
            const offset = Math.max(0, -hero.getBoundingClientRect().top);
            panorama.style.setProperty("--drift", offset * 0.09 + "px");
          }
          visible.forEach((video) => {
            const rect = video.parentNode.getBoundingClientRect();
            const offset = (innerHeight / 2 - rect.top - rect.height / 2) / (innerHeight + rect.height);
            video.style.setProperty("--pan", offset * 8 + "%");
          });
        });
      },
      { passive: true },
    );
  }

  // Contact form builds an email draft; it does not submit data to a backend.
  const contactForm = $("#contactForm");
  if (contactForm) {
    const requestedTopic = (new URLSearchParams(window.location.search).get("subject") || "").toLowerCase();
    const topicSelect = $('select[name="topic"]', contactForm);
    if (topicSelect && requestedTopic) {
      const topicMapping = [
        [/driver|partner/, "Driver-partner interest"],
        [/launch|update/, "Launch updates"],
        [/bike/, "Ride options"],
        [/auto|taxi|ride/, "Ride options"],
        [/privacy|policy|refund|safety/, "Privacy or policy question"],
      ];
      const match = topicMapping.find(([pattern]) => pattern.test(requestedTopic));
      if (match) topicSelect.value = match[1];
    }
    contactForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(contactForm);
      const name = String(data.get("name") || "").trim();
      const email = String(data.get("email") || "").trim();
      const topic = String(data.get("topic") || "General enquiry").trim();
      const message = String(data.get("message") || "").trim();
      const subject = `[TREVGO website] ${topic}`;
      const body = `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`;
      const status = $("#formStatus");
      if (status)
        status.textContent =
          "Your email app should open with this message ready to send. Nothing has been sent by the website.";
      window.location.href = `mailto:trevgosupport@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
  }

  // Footer year and accessible, deliberately non-transactional ride enquiry flow.
  const year = $("#currentYear");
  if (year) year.textContent = String(new Date().getFullYear());
})();

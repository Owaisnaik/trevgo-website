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
    if (progress) progress.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 40);
  };
  window.addEventListener("scroll", updateScroll, { passive: true });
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
    });
    $$("a", mobileNav).forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
  }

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

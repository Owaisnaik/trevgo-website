(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const compact = matchMedia("(max-width: 760px)");
  const quiet = () => document.body.classList.contains("paused");
  function random(seed) {
    return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  }
  // The portrait layout shows the center strip of each landscape scene.
  const windows = new WeakMap();
  function near(selector, setup) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      setup();
    }, {rootMargin:"850px 0px"});
    observer.observe($(selector));
  }
  function xy(event, node, w, h) {
    const r = node.getBoundingClientRect();
    const inset = windows.get(node) || 0;
    return [inset + ((event.clientX - r.left) * (w - 2*inset)) / r.width, ((event.clientY - r.top) * h) / r.height];
  }

  // Only animate visible spreads. A paused spread can still repaint after direct input.
  function stage(selector, w, h, render) {
    const node = $(selector),
      ctx = node.getContext("2d");
    const panorama = ["#highway","#glass","#lake"].includes(selector);
    let dirty = true, inset = 0;
    function resize() {
      const width = node.clientWidth;
      if (!width || !node.clientHeight) return;
      const pickup = selector === "#pickup" && compact.matches;
      const view = pickup ? 800 : panorama && compact.matches ? Math.min(w, h * width / node.clientHeight) : w;
      inset = pickup ? 600 : (w - view) / 2;
      windows.set(node, inset);
      const scale = clamp(width * devicePixelRatio / view, .65, compact.matches ? 1.15 : 1.35);
      const pixels = Math.round(view * scale), rows = Math.round(h * scale);
      if (node.width !== pixels) node.width = pixels;
      if (node.height !== rows) node.height = rows;
      ctx.setTransform(pixels / view, 0, 0, rows / h, -inset * pixels / view, 0);
      dirty = false;
    }
    let visible = false,
      frame = 0,
      last = 0,
      t = 0;
    function tick(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      if (dirty) resize();
      const dt = quiet() ? 0 : Math.min((now - (last || now)) / 1000, 0.05);
      t += dt;
      last = now;
      const live = render(ctx, t, dt, inset);
      if (!quiet() && live !== false) request();
    }
    function request() {
      if (!frame && visible) frame = requestAnimationFrame(tick);
    }
    new ResizeObserver(() => {
      dirty = true;
      request();
    }).observe(node);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = 0;
      request();
    }).observe(node);
    new MutationObserver(request).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", () => { last = 0; request(); });
    return request;
  }

  function swipe(node, finish, move = () => {}) {
    let start;
    node.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest("button,a")) return;
      start = e.clientX;
      node.setPointerCapture(e.pointerId);
    });
    node.addEventListener("pointermove", (e) => {
      if (start !== undefined && e.isPrimary) move(e.clientX - start);
    });
    node.addEventListener("lostpointercapture", (e) => {
      if (!e.isPrimary || start === undefined) return;
      start = undefined;
      move(0);
    });
    node.addEventListener("pointerup", (e) => {
      if (start === undefined || !e.isPrimary) return;
      const dx = e.clientX - start;
      start = undefined;
      move(0);
      finish(Math.abs(dx) > Math.max(36, node.clientWidth * 0.07) ? -Math.sign(dx) : 0, dx);
    });
  }
  // The handset tilts toward the pointer, while the film shade opens around a touch.
  const phone = $(".phone");
  phone.addEventListener("pointermove", (e) => {
    if (quiet() || e.pointerType === "touch") return;
    const [x, y] = xy(e, phone, 2, 2);
    phone.style.transform = "perspective(950px) rotateY(" + (x - 1) * 11 + "deg) rotateX(" + (1 - y) * 11 + "deg)";
  });
  phone.addEventListener("pointerleave", () => phone.style.removeProperty("transform"));
  all(".film").forEach((section) => {
    function spotlight(e) {
      if (quiet() || e.target.closest("a,button")) return;
      const [x, y] = xy(e, section, 100, 100);
      section.style.setProperty("--spot-x", x + "%");
      section.style.setProperty("--spot-y", y + "%");
      section.classList.add("lit");
    }
    section.addEventListener("pointermove", spotlight);
    section.addEventListener("pointerdown", spotlight);
    section.addEventListener("pointerleave", () => section.classList.remove("lit"));
  });
  const hero = $(".hero");
  swipe(hero, (step) => {
    if (step) $(step > 0 ? "#next" : "#prev").click();
  });
  const tabs = all(".ride-tabs button");
  swipe($(".gallery"), (step) => {
    if (step) tabs[(tabs.findIndex((tab) => tab.getAttribute("aria-pressed") === "true") + step + 3) % 3].click();
  });
  $(".gallery").ondragstart = () => false;
  const titles = [
    ["To the", "", "airport?"],
    ["To the", "", "metro?"],
    ["To the", "", "market?"],
  ];
  const slides = all(".shot");
  const headline = $(".hero h2");
  new MutationObserver(() => {
    const [a, b, c] = titles[slides.findIndex((s) => s.classList.contains("active"))];
    headline.innerHTML = "<span>" + a + "</span> <span>" + b + "<em>" + c + "</em></span>";
  }).observe($(".counter b"), { childList: true });

  // A touch leaves a curved light ribbon. A tap sends sparks from the contact point.
  const traces = [],
    drops = [];
  const paint = stage(".touch-trail", 1440, 850, (ctx, t, dt) => {
    ctx.clearRect(0, 0, 1440, 850);
    if (quiet()) {
      traces.length = drops.length = 0;
      return false;
    }
    ctx.globalCompositeOperation = "lighter";
    for (const p of traces) p.life -= dt * 2.1;
    while (traces.length && traces[0].life <= 0) traces.shift();
    for (let i = 1; i < traces.length; i++) {
      const p = traces[i],
        q = traces[i - 1];
      if (p.cut || Math.hypot(p.x - q.x, p.y - q.y) > 160) continue;
      ctx.strokeStyle = "rgba(193,255,100," + 0.62 * p.life + ")";
      ctx.lineWidth = p.life * 3;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const p = drops[i];
      p.life -= dt * 1.65;
      if (p.life <= 0) {
        drops.splice(i, 1);
        continue;
      }
      p.x += p.u * dt;
      p.y += p.v * dt;
      p.v += 100 * dt;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.life * p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    return !!(traces.length + drops.length);
  });
  function trail(e) {
    if (quiet() || e.target.closest("button,a")) return;
    const [x, y] = xy(e, hero, 1440, 850),
      tap = e.type === "pointerdown";
    traces.push({ x, y, life: 1, cut: tap });
    if (traces.length > 90) traces.shift();
    for (let i = 0; i < (tap ? 46 : 2); i++) {
      const a = Math.random() * Math.PI * 2,
        s = (tap ? 350 : 80) * Math.random();
      drops.push({
        x,
        y,
        u: Math.cos(a) * s,
        v: Math.sin(a) * s,
        life: 1,
        r: 1 + Math.random() * 3,
        color: i % 2 ? "#d0ff55" : "#ffb85b",
      });
    }
    paint();
  }
  hero.addEventListener("pointermove", trail);
  hero.addEventListener("pointerdown", trail);

  // Perspective road, distant skyline and illuminated lamp posts.
  const moods = [
    ["#123853", "#ffac7c", "#ffe8b2", "#ffffe0", "#433259", "#faad73"],
    ["#160d3c", "#da437d", "#ff974f", "#ffec91", "#321641", "#ff5672"],
    ["#030c22", "#084b74", "#00c19d", "#d2fffa", "#09223c", "#49ffcf"],
  ];
  const sky = document.createElement("canvas");
  sky.width = 1600;
  sky.height = 590;
  const pen = sky.getContext("2d");
  const previousSky = surface(sky.width, sky.height);
  let blend = 0;
  function circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  function glow(c, x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col + "ba");
    g.addColorStop(0.33, col + "3e");
    g.addColorStop(1, col + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  let mood = 0,
    boost = false,
    distance = 0,
    steer = 0,
    bend = 0,
    velocity = 1;
  function skyline() {
    const rnd = random(57),
      [top, mid, base, sun, wall, edge] = moods[mood];
    const g = pen.createLinearGradient(0, 0, 0, 590);
    g.addColorStop(0, top);
    g.addColorStop(0.64, mid);
    g.addColorStop(0.92, base);
    pen.fillStyle = g;
    pen.fillRect(0, 0, 1600, 590);
    for (let i = 0; i < 280; i++) circle(pen, rnd() * 1600, rnd() * 422, rnd() * 1.26, "#ffffff88");
    glow(pen, 800, 441, 368, sun);
    const radius = mood === 2 ? 82 : compact.matches ? 113 : 138;
    circle(pen, 800, 440, radius, sun);
    if (mood !== 2)
      for (let i = 0; i < 13; i++) {
        pen.fillStyle = mid + "88";
        pen.fillRect(660, 390 + i * 14, 280, 1 + i * 0.66);
      }
    for (let i = 0; i < 45; i++) {
      pen.fillStyle = "#ffffff19";
      pen.fillRect(rnd() * 1600, 280 + rnd() * 220, rnd() * 250, 1 + rnd() * 3);
    }
    // Layered silhouettes and roof details, fading into the horizon.
    for (let j = 0; j < 3; j++) {
      pen.globalAlpha = [0.28, 0.64, 1][j];
      for (let x = -10; x < 1600;) {
        const w = 17 + rnd() * (33 + j * 33);
        const h = 40 + rnd() * 95 + Math.pow(Math.abs(x - 800) / 800, 0.9) * (rnd() * 310 + 85) - j * 17;
        const y = 590 - h;
        pen.fillStyle = [wall, wall, "#080d20"][j];
        pen.fillRect(x, y, w, h);
        pen.fillRect(x + w * 0.17, y - 10, w * 0.58, 11);
        if (rnd() > 0.6) {
          pen.fillRect(x + w * 0.5, y - 45, 2, 42);
          circle(pen, x + w * 0.5 + 1, y - 45, 2, "#ff6c59");
        }
        pen.fillStyle = edge + "55";
        pen.fillRect(x + (x < 800 ? w - 2 : 0), y, 2, h);
        for (let a = x + 5; a < x + w - 7; a += 9)
          for (let b = y + 9; b < 580; b += 12) {
            const f = rnd();
            if (f > 0.69) {
              pen.fillStyle = f > 0.94 ? sun + "c0" : edge + "66";
              pen.fillRect(a, b, 4, 5);
            }
          }
        x += w + rnd() * 9;
      }
    }
    glow(pen, 800, 561, 225, base);
  }
  skyline();
  compact.addEventListener("change", () => { skyline(); drive(); });
  function quad(c, x, y, w, xx, yy, ww, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x - w, y);
    c.lineTo(x + w, y);
    c.lineTo(xx + ww, yy);
    c.lineTo(xx - ww, yy);
    c.closePath();
    c.fill();
  }
  const drive = stage("#highway", 1440, 900, (c, t, dt, inset) => {
    if (!dt) {
      bend = steer;
      velocity = boost ? 3 : 1;
    }
    velocity += ((boost ? 3 : 1) - velocity) * dt * 4;
    distance += dt * 0.8 * velocity;
    bend += (steer - bend) * dt * 5;
    const curve = (bend * 202 + Math.sin(distance * .31) * 55) * (compact.matches ? .68 : 1);
    if (tunnel && inside === 1) {
      tube(c, curve, dt);
      return;
    }
    const [, , base, sun, , edge] = moods[mood];
    c.fillStyle = "#070a1b";
    c.fillRect(0, 0, 1440, 900);
    c.drawImage(sky, -80 + curve * 0.28, -12);
    if (blend > 0) {
      blend = quiet() ? 0 : Math.max(0, blend - dt * 1.45);
      c.globalAlpha = blend;
      c.drawImage(previousSky.canvas, -80 + curve * 0.28, -12);
      c.globalAlpha = 1;
    }
    const center = (p) => 720 + curve * (0.3 + 0.8 * p - 1.6 * p * p);
    const y = (p) => 548 + 360 * p;
    const ground = c.createLinearGradient(0, 548, 0, 900);
    ground.addColorStop(0, "#362344");
    ground.addColorStop(0.3, "#151329");
    ground.addColorStop(1, "#090c19");
    c.fillStyle = ground;
    c.fillRect(0, 548, 1440, 352);
    for (let j = 0; j < 60; j++) {
      const p = j / 60,
        q = (j + 1) / 60;
      const a = center(p),
        b = center(q);
      for (const side of [-1, 1]) {
        for (const [d, w, col] of [
          [850, 76, "#0a0922"],
          [735, 6, edge],
          [705, 2, sun],
          [660, 4, "#ffe5c1aa"],
          [1040, 3, edge],
        ]) {
          quad(c, a + side * d * p, y(p), w * p + 0.4, b + side * d * q, y(q) + 1, w * q + 0.4, col);
        }
      }
    }
    // The skyline breaks into reflected columns on either side of the causeway.
    c.save();
    c.globalAlpha = 0.27;
    c.translate(-80 + curve * 0.28, 548);
    c.scale(1, -0.72);
    for (let k = 0; k < 145; k++) {
      const x = k * 11,
        side = x < 800 ? -1 : 1;
      if (Math.abs(x - 800) > 815 - inset) continue;
      const depth = clamp((x - 800) * side * 0.4, 0, 290);
      const ripples = Math.sin(k * 52 + t * 2) * 3;
      if (depth > 0) c.drawImage(sky, x, 560 - depth, 10, depth, x + ripples, -depth, 10, depth);
    }
    c.restore();
    for (let j = 42; j > 0; j--) {
      const z = j - (distance % 1);
      const p = Math.min(1.19, 1 / (z + 0.01)),
        q = Math.min(1.19, 1 / (z + 0.37));
      for (const side of [-1, 1]) {
        quad(c, center(p) + side * 235 * p, y(p), 7 * p, center(q) + side * 235 * q, y(q), 7 * q, "#fffbeac9");
        if (p > 1.17) continue;
        const x = center(p) + side * p * 795,
          bot = y(p),
          head = bot - p * 690;
        quad(c, x, bot, 7 * p, x, head, 4 * p, "#080922");
        quad(c, x, head, 5 * p, x - side * 120 * p, head - p * 44, 7 * p, "#080922");
        const lx = x - side * 120 * p,
          ly = head - 42 * p;
        glow(c, lx, ly, 130 * p, sun);
        circle(c, lx, ly, 7 * p, sun);
        glow(c, x, bot, 50 * p, edge);
        circle(c, x, bot, 4 * p, edge);
      }
    }
    const horizon = center(0);
    glow(c, horizon, 546, 110, base);
    for (let i = 0; i < 62; i++) {
      const p = (i * 0.381966 + distance * (0.24 + 0.02 * (i % 4))) % 1;
      const q = Math.max(0, p - (0.018 + 0.024 * velocity) * p);
      const s = i % 2 ? 1 : -1,
        k = 520 + ((i * 43) % 650);
      const d = 300 - ((i * 127) % 550);
      quad(
        c,
        center(p) + s * k * p,
        548 + d * p,
        1.7 * p,
        center(q) + s * k * q,
        548 + d * q,
        0.5 * p,
        i % 3 ? edge + "cd" : sun,
      );
    }
    if (velocity > 1.08) {
      c.globalAlpha = clamp((velocity - 1) * 0.45);
      for (let j = 0; j < 90; j++) {
        const a = 2.4 * j,
          r = (j * 0.33 + distance * 0.32) % 1;
        c.strokeStyle = j % 2 ? "#fff7c580" : edge + "ad";
        c.beginPath();
        c.moveTo(horizon + 1150 * r * Math.cos(a), 548 + 720 * r * Math.sin(a));
        c.lineTo(horizon + 1400 * r * Math.cos(a), 548 + 930 * r * Math.sin(a));
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    if (tunnel || inside > 0) tube(c, curve, dt);
  });
  const street = $(".street");
  function steerRoad(e) {
    if (e.target.closest("button,a") || !e.isPrimary) return;
    steer = clamp(xy(e, street, 2, 1)[0] - 1, -1, 1);
    drive();
  }
  street.onkeydown = (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      steer = clamp(steer + (e.key === "ArrowLeft" ? -0.25 : 0.25), -1, 1);
      drive();
    }
  };
  street.onpointerdown = steerRoad;
  street.onpointermove = steerRoad;
  street.onpointerleave = () => {
    steer = 0;
    drive();
  };
  const skies = all("#drive .sky-pick button");
  skies.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        if (mood === i) return;
        previousSky.drawImage(sky, 0, 0);
        blend = 1;
        mood = i;
        skies.forEach((b) => b.setAttribute("aria-pressed", b === btn));
        skyline();
        drive();
      }),
  );
  $(".boost").onclick = (e) => {
    boost = !boost;
    e.currentTarget.setAttribute("aria-pressed", boost);
    drive();
  };

  // Keep the chapter index usable with the keyboard and touch.
  const reel = $("#reel"),
    toggle = $(".reel-toggle");
  function showReel(open) {
    if (open && $("#mobileNav").classList.contains("is-open")) $("#menuToggle").click();
    reel.hidden = !open;
    toggle.setAttribute("aria-expanded", open);
    if (open) {
      const here = all("main > section").find(el => {
        const box = el.getBoundingClientRect();
        return box.top <= innerHeight * .4 && box.bottom > innerHeight * .4;
      });
      all("#reel a").forEach(link => {
        if (here && link.hash === "#" + here.id) link.setAttribute("aria-current","location");
        else link.removeAttribute("aria-current");
      });
      reel.style.left = Math.min(innerWidth - reel.offsetWidth - 16, toggle.getBoundingClientRect().left - 16) + "px";
    }
  }
  window.addEventListener("resize", () => { if (!reel.hidden) showReel(true); });
  toggle.onclick = () => {
    showReel(reel.hidden);
    if (!reel.hidden) reel.querySelector("a").focus({ preventScroll: true });
  };
  document.addEventListener("click", (e) => {
    if (!toggle.contains(e.target)) showReel(false);
  });
  document.addEventListener("focusin", (e) => {
    if (!toggle.contains(e.target) && !reel.contains(e.target)) showReel(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !reel.hidden) {
      showReel(false);
      toggle.focus();
    }
  });

  // Project luminous ribs along a curved road. Near ribs sweep past the camera.
  let tunnel = false,
    inside = 0;
  $(".tunnel").onclick = (e) => {
    tunnel = !tunnel;
    e.currentTarget.setAttribute("aria-pressed", tunnel);
    street.classList.toggle("in-tunnel", tunnel);
    drive();
  };
  function tube(c, curve, dt) {
    inside = quiet() ? Number(tunnel) : clamp(inside + (tunnel ? 1 : -1) * dt * 1.9);
    if (inside === 0) return;
    const [ice, fire] = [
      ["#ffa04f", "#fff2b9"],
      ["#ff45ae", "#75aaff"],
      ["#31ffeb", "#8776ff"],
    ][mood];
    const x0 = 720 + curve * 0.9,
      y0 = 475;
    c.save();
    if (inside < 1) {
      c.beginPath();
      c.arc(x0, y0, 1420 * inside * inside, 0, Math.PI * 2);
      c.clip();
    }
    const bg = c.createRadialGradient(x0, y0, 0, x0, y0, 720);
    bg.addColorStop(0, fire);
    bg.addColorStop(0.06, "#232038");
    bg.addColorStop(0.32, "#110e21");
    bg.addColorStop(1, "#040611");
    c.fillStyle = bg;
    c.fillRect(0, 0, 1440, 900);
    const center = (p) => x0 - curve * (0.15 * p + 0.82 * p * p);
    const arc = (p, a) => [center(p) + 800 * p * Math.sin(a), y0 - 660 * p * Math.cos(a)];
    const path = (a, b, color, w) => {
      c.strokeStyle = color;
      c.lineWidth = w;
      c.beginPath();
      for (let i = 0; i <= 32; i++) c.lineTo(...arc(a, b * (i / 16 - 1)));
      c.stroke();
    };
    // longitudinal ceiling panels and lamps
    for (let rail = -10; rail <= 10; rail++) {
      const points = [];
      for (let i = 1; i <= 33; i++) points.push(arc(i / 26, rail * 0.171));
      line(c, points, rail % 3 ? fire + "33" : ice + "77", rail % 3 ? 1 : 3);
    }
    for (let i = 42; i > 0; i--) {
      const p = 1.15 / (i - 0.1 - ((distance * 1.3) % 1)),
        w = clamp(p, 0.03, 1.5);
      if (p > 1.75) continue;
      const color = i % 4 === 0 ? fire : ice;
      path(p, 1.76, "#0a081a", 48 * w);
      path(p, 1.76, color + "32", 21 * w);
      path(p, 1.76, color, 4.2 * w);
      path(p, 1.76, "#fff9ee", 1.4 * w);
      for (const sign of [-1, 1]) {
        const [x, y] = arc(p, sign * 1.4);
        glow(c, x, y, 77 * w, color);
        circle(c, x, y, w * 5, "#fffced");
        const [u, v] = arc(p, sign * 0.46);
        quad(c, u, v, 14 * w, center(p * 0.85) + sign * 302 * p, y0 - 505 * p, 11 * w, "#e4fcffbb");
      }
    }
    const road = c.createLinearGradient(0, y0, 0, 900);
    road.addColorStop(0, "#272238");
    road.addColorStop(1, "#060914");
    c.fillStyle = road;
    c.fillRect(0, y0, 1440, 900 - y0);
    for (let k = 0; k < 50; k++) {
      const p = k / 50,
        q = (k + 1) / 50;
      const a = center(p),
        b = center(q),
        ya = y0 + p * 430,
        yb = y0 + q * 430;
      for (const s of [-1, 1]) {
        for (const [off, w, hue] of [
          [1300, 245, fire + "17"],
          [1120, 20, ice + "55"],
          [1040, 6, ice],
          [815, 2, fire],
          [770, 8, ice],
          [734, 2, "#ffffff"],
          [662, 1.6, ice],
          [292, 24, fire + "15"],
        ]) {
          quad(c, a + s * p * off, ya, p * w, b + s * q * off, yb + 0.6, q * w, hue);
        }
      }
    }
    for (let i = 1; i < 25; i++) {
      const p = clamp(1 / (i + 0.1 - ((distance * 2) % 1)), 0, 1.15),
        q = p / (1 + p * 0.39);
      for (const sign of [-1, 1]) {
        quad(
          c,
          center(p) + sign * 252 * p,
          y0 + p * 430,
          7 * p,
          center(q) + sign * 252 * q,
          y0 + q * 430,
          7 * q,
          "#f8f3f4b0",
        );
      }
    }
    glow(c, x0, y0, 120, ice);
    glow(c, x0, y0, 47, "#ffffff");
    for (let j = 0; j < 120; j++) {
      const a = j * 2.4,
        p = ((distance * 0.39 + j * 0.619) % 1) ** 2;
      const x = 1000 * Math.cos(a),
        y = 625 * Math.sin(a),
        q = p * (1 + velocity * 0.13);
      line(
        c,
        [
          [x0 + x * p, y0 + y * p],
          [x0 + x * q, y0 + y * q],
        ],
        (j % 3 ? ice : fire) + "aa",
        p * 2 + 0.1,
      );
    }
    c.restore();
  }

  // Moisture on a second glass layer. Erasing the mask reveals the sharp photo beneath.
  const rain = $("#monsoon"),
    photo = $(".rain-photo");
  function surface(w, h) {
    const node = document.createElement("canvas");
    node.width = w;
    node.height = h;
    return node.getContext("2d");
  }
  let fog, wet, mask;
  const rand = random(7241),
    drips = [];
  let heavy = true,
    noFog = false,
    sweep = 0,
    ready = false,
    lastStroke = null;
  function bead(c, x, y, r) {
    c.fillStyle = "#03182d55";
    c.beginPath();
    c.ellipse(x, y, r, r * 1.33, 0.24, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#ccf6ff9c";
    c.lineWidth = Math.max(0.5, r * 0.19);
    c.beginPath();
    c.arc(x, y, r * 0.86, 0.45, 2.4);
    c.stroke();
    circle(c, x - r * 0.28, y - r * 0.55, r * 0.22, "#e5f7ffbb");
  }
  function wipe(x, y, previous, radius = 60) {
    mask.save();
    mask.lineCap = "round";
    if (previous)
      line(
        mask,
        [
          [previous[0] / 2, previous[1] / 2],
          [x / 2, y / 2],
        ],
        "#fff",
        radius * 1.55,
      );
    const g = mask.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, radius);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.68, "#fff");
    g.addColorStop(1, "#ffffff00");
    circle(mask, x / 2, y / 2, radius, g);
    mask.restore();
  }
  function fogWindow() {
    mask.clearRect(0, 0, 720, 420);
    // The opening in the mist frames the auto until the visitor draws a new one.
    wipe(720, 480, null, 173);
    wipe(860, 495, null, 124);
  }
  function prepareGlass() {
    if (ready || !photo.naturalWidth) return;
    fog = surface(1440, 840);
    wet = surface(1440, 840);
    mask = surface(720, 420);
    const height = (photo.naturalHeight * 1440) / photo.naturalWidth;
    fog.filter = "blur(16px) brightness(.62) saturate(.92)";
    fog.drawImage(photo, -35, 420 - height * 0.525, 1510, height * 1.05);
    fog.filter = "none";
    const shade = fog.createLinearGradient(0, 0, 1100, 840);
    shade.addColorStop(0, "#0a2138bc");
    shade.addColorStop(1, "#08364338");
    fog.fillStyle = shade;
    fog.fillRect(0, 0, 1440, 840);
    for (let i = 0; i < 100; i++) {
      const x = rand() * 1440,
        y = rand() * 720;
      if (x < 560 && y < 260) continue;
      const hue = rand() > 0.53 ? "#ff994c" : "#6adfea";
      fog.globalAlpha = rand() * 0.53;
      const r = 6 + rand() * 26;
      glow(fog, x, y, r * 2, hue);
      circle(fog, x, y, r * 0.72, hue + "85");
    }
    fog.globalAlpha = 1;
    for (let i = 0; i < 2800; i++) bead(fog, rand() * 1440, rand() * 840, 0.4 + rand() ** 4 * 4.8);
    for (let i = 0; i < 105; i++)
      drips.push({ x: rand() * 1440, y: rand() * 840, v: rand() * 90 + 25, r: rand() * 4 + 2 });
    fogWindow();
    ready = true;
    paintGlass();
  }
  const paintGlass = stage("#glass", 1440, 840, (c, t, dt, inset) => {
    if (!ready) return false;
    c.clearRect(0, 0, 1440, 840);
    // Rain falls outside the window, behind the condensation.
    c.strokeStyle = "#d7ffff66";
    c.lineWidth = 1.1;
    c.beginPath();
    for (let i = 0; i < (heavy ? 560 : 140); i++) {
      const y = ((i * 138.7 + t * (heavy ? 640 : 240) * (1 + (i % 5) / 7)) % 950) - 70;
      const x = (i * 241.3 - y * 0.19 + 1510) % 1510;
      if (x < inset || x > 1450 - inset) continue;
      c.moveTo(x, y);
      c.lineTo(x - 4 - (i % 4), y + (heavy ? 34 : 13));
    }
    c.stroke();
    if (!noFog || sweep > 0) {
      wet.save();
      wet.beginPath();
      wet.rect(inset, 0, 1440 - 2 * inset, 840);
      wet.clip();
      wet.globalCompositeOperation = "source-over";
      wet.drawImage(fog.canvas, 0, 0);
      for (const d of drips) {
        d.y = (d.y + dt * d.v * (heavy ? 1 : 0.36)) % 858;
        if (d.x < inset - 10 || d.x > 1450 - inset) continue;
        const x = d.x + Math.sin(d.y * 0.04) * 2;
        line(
          wet,
          [
            [x, d.y],
            [d.x, d.y - d.v * 0.57],
          ],
          "#c7ebff36",
          d.r * 0.78,
        );
        bead(wet, x, d.y, d.r);
      }
      wet.globalCompositeOperation = "destination-out";
      wet.drawImage(mask.canvas, 0, 0, 1440, 840);
      if (sweep > 0) {
        wet.fillStyle = "#000";
        wet.fillRect(0, 0, 1440 * (1 - sweep), 840);
        sweep = quiet() ? 0 : Math.max(0, sweep - dt * 1.55);
      }
      wet.restore();
      c.globalAlpha = heavy ? 1 : 0.77;
      c.drawImage(wet.canvas, 0, 0);
      c.globalAlpha = 1;
    }
    const gradient = c.createLinearGradient(0, 0, 780, 530);
    gradient.addColorStop(0, "#061429c4");
    gradient.addColorStop(1, "#03162600");
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1440, 840);
  });
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      if (photo.complete) prepareGlass();
      else photo.addEventListener("load", prepareGlass, { once: true });
      observer.disconnect();
    },
    { rootMargin: "400px" },
  ).observe(rain);
  const clearView = $("#clear-view");
  clearView.onclick = () => {
    noFog = !noFog;
    clearView.textContent = noFog ? "Mist the glass" : "Clear glass";
    sweep = noFog && !quiet() ? 1 : 0;
    if (!noFog && ready) fogWindow();
    paintGlass();
  };
  function brush(e) {
    if (!ready || !e.isPrimary || e.target.closest("button") || noFog) return;
    const pos = xy(e, $("#glass"), 1440, 840);
    wipe(...pos, lastStroke);
    lastStroke = pos;
    paintGlass();
  }
  rain.onpointerdown = (e) => {
    lastStroke = null;
    brush(e);
  };
  rain.onpointermove = brush;
  rain.onpointerleave =
    rain.onpointerup =
    rain.onpointercancel =
      () => {
        lastStroke = null;
      };
  const weather = all(".weather button");
  weather.forEach(
    (b, i) =>
      (b.onclick = () => {
        heavy = !!i;
        weather.forEach((btn) => btn.setAttribute("aria-pressed", btn === b));
        paintGlass();
      }),
  );

  // A lake reflects the same village, hills and lanterns painted above it.
  let landscape, skyFrame;
  const lake = $("#lanterns"),
    lights = [],
    flares = [],
    ripples = [],
    r = random(88372);
  const golds = ["#ff9d36", "#ff6637", "#ffbb46", "#ff7e2b"];
  function lakeBackdrop() {
    const c = landscape;
    const gradient = c.createLinearGradient(0, 0, 0, 590);
    for (const [k, v] of [
      [0, "#080e2b"],
      [0.44, "#44254e"],
      [0.83, "#b15468"],
      [1, "#ffad66"],
    ])
      gradient.addColorStop(k, v);
    c.fillStyle = gradient;
    c.fillRect(0, 0, 1440, 590);
    for (let i = 0; i < 630; i++) circle(c, r() * 1440, r() * 520, r() ** 4 * 1.6 + 0.3, "#ffe6c299");
    const moonX = compact.matches ? 836 : 1088;
    glow(c, moonX, 299, 176, "#ffc577");
    circle(c, moonX, 299, compact.matches ? 36 : 50, "#fff0bc");
    for (let k = 0; k < 4; k++) {
      c.beginPath();
      c.moveTo(0, 590);
      for (let x = 0; x < 1445; x += 4) {
        const y =
          456 +
          k * 34 -
          (Math.abs(720 - x) / 720) ** 1.3 * (197 - k * 24) +
          Math.cos(x * 0.009 + k * 4) * 49 +
          Math.sin(x * 0.025 + k) * 13 +
          Math.sin(x * 0.08) * 4 +
          r() * 6;
        c.lineTo(x, y);
      }
      c.lineTo(1440, 590);
      c.closePath();
      c.fillStyle = ["#753752", "#532843", "#321e3e", "#16142f"][k];
      c.fill();
    }
    // Terraced houses and small pavilions along the shore.
    for (let i = 0; i < 530; i++) {
      const x = r() * 1440,
        y = 588 - r() ** 2 * (27 + (68 * Math.abs(x - 720)) / 720);
      const w = 10 + r() * 29;
      c.fillStyle = y > 566 ? "#0d1023" : "#21142c";
      c.fillRect(x, y, w, 590 - y);
      for (let j = 3; j < w - 3; j += 7)
        if (r() > 0.43) {
          c.fillStyle = r() > 0.6 ? "#ff9444" : "#ffdd84";
          c.fillRect(x + j, y + 4, 2.8, 3.6);
        }
    }
    for (const [x, y, s] of [
      [115, 455, 1.18],
      [compact.matches ? 565 : 202, 469, 0.68],
      [compact.matches ? 885 : 1197, 488, 0.58],
      [1272, 456, 1],
      [1333, 482, 0.63],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.fillStyle = "#100f24";
      c.fillRect(-25, 0, 50, 240);
      c.fillRect(-1, -71, 2, 70);
      circle(c, 0, -56, 3, "#ffe898");
      c.beginPath();
      c.moveTo(-32, 0);
      c.quadraticCurveTo(-18, -7, 0, -49);
      c.quadraticCurveTo(18, -7, 32, 0);
      c.fillStyle = "#100f24";
      c.fill();
      for (let j = -16; j <= 16; j += 8) {
        c.fillStyle = "#ffb85f";
        c.fillRect(j, 6, 3, 14);
      }
      c.restore();
    }
    for (let j = 0; j < 95; j++) {
      const x = r() * 1440,
        y = 588 - r() * 41;
      glow(c, x, y, r() * 14 + 4, "#ff7824");
      circle(c, x, y, 1.6, "#ffd07c");
    }
  }
  function newLight(x, y, size, col) {
    return { x, y, size, col, phase: r() * 7, speed: 9 + size * 14 };
  }
  function lantern(c, l, t) {
    const { x, y, size, col, phase } = l;
    c.save();
    c.translate(x + Math.sin(phase + t * 0.52) * 14, y);
    c.rotate(Math.sin(phase + t * 0.89) * 0.13);
    c.scale(size, size);
    glow(c, 0, 3, 91, col);
    const paper = c.createLinearGradient(0, -30, 0, 32);
    paper.addColorStop(0, "#ed4921");
    paper.addColorStop(0.45, col);
    paper.addColorStop(1, "#fff18e");
    c.fillStyle = paper;
    c.beginPath();
    c.moveTo(-14, 29);
    c.lineTo(-22, -16);
    c.quadraticCurveTo(-25, -32, 0, -33);
    c.quadraticCurveTo(25, -32, 22, -16);
    c.lineTo(14, 29);
    c.closePath();
    c.fill();
    c.strokeStyle = "#9f2c184a";
    c.lineWidth = 1;
    for (let h = -2; h <= 2; h++) {
      c.beginPath();
      c.moveTo(h * 9, -28);
      c.lineTo(h * 6, 28);
      c.stroke();
    }
    c.fillStyle = "#9a3820";
    c.beginPath();
    c.ellipse(0, 29, 14, 3, 0, 0, 2 * Math.PI);
    c.fill();
    glow(c, 0, 21, 29, "#ffe066");
    circle(c, 0, 21, 5, "#fffac1");
    c.restore();
  }
  let painted = false;
  function burst(x, y) {
    const phase = r() * 7,
      hue = ["#ffc65e", "#ff7248", "#84e6ff", "#e2d2ff"][Math.floor(r() * 4)];
    for (let i = 0; i < 84; i++) {
      const a = i * 2.399 + phase,
        v = 30 + Math.sqrt(r()) * 138;
      flares.push({ x, y, u: v * Math.cos(a), v: v * Math.sin(a), life: 0.85 + r() * 0.9, hue });
    }
    if (flares.length > 680) flares.splice(0, flares.length - 680);
  }
  const lakePaint = stage("#lake", 1440, 840, (c, t, dt, inset) => {
    if (!painted) {
      landscape = surface(1440, 590);
      skyFrame = surface(1440, 590);
      lakeBackdrop();
      for (let i = 0; i < 85; i++) {
        const x = r() * 1440;
        lights.push(newLight(x, 70 + r() * 510, 0.07 + r() ** 3 * 0.4, golds[i % 4]));
      }
      for (const [x, y, k] of [
        [compact.matches ? 640 : 277, 389, 1.18],
        [1261, 253, 0.86],
        [448, 494, 0.73],
        [921, 413, 0.82],
        [102, 173, 0.66],
      ]) {
        lights.push(newLight(x, y, k, golds[0]));
      }
      painted = true;
    }
    const p = skyFrame;
    p.drawImage(landscape.canvas, 0, 0);
    for (let i = flares.length - 1; i >= 0; i--) {
      const f = flares[i];
      f.life -= dt;
      if (f.life < 0 || quiet()) {
        flares.splice(i, 1);
        continue;
      }
      f.x += f.u * dt;
      f.y += f.v * dt;
      f.v += 64 * dt;
      p.globalAlpha = clamp(f.life * 1.6);
      line(
        p,
        [
          [f.x, f.y],
          [f.x - f.u * 0.075, f.y - f.v * 0.075],
        ],
        f.hue,
        1.8,
      );
      circle(p, f.x, f.y, 1.75, "#fff7c8");
    }
    p.globalAlpha = 1;
    for (const l of lights) {
      l.y -= l.speed * dt;
      if (l.y < -56) {
        l.y = 636;
        l.x = r() * 1440;
      }
      if (l.x < inset - 112 || l.x > 1552 - inset) continue;
      // Keep a clear opening around the title as the lanterns rise.
      p.globalAlpha = 1 - 0.86 * clamp((260 - l.y) / 66) * clamp((430 - Math.abs(l.x - 720)) / 84);
      lantern(p, l, t);
    }
    p.globalAlpha = 1;
    c.drawImage(p.canvas, 0, 0);
    c.fillStyle = "#0c1328";
    c.fillRect(0, 590, 1440, 250);
    for (let j = 0; j < 250; j += 2) {
      const offset = Math.sin(j * 2.48 + t * 1.66) * (4 + j * 0.037) + Math.cos(t * 1.6 + j * 0.16) * 7;
      const src = 587 - j * 1.45 + Math.sin(j * 7 + t * 0.7) * 4;
      c.globalAlpha = 0.79 - j * 0.00155;
      c.drawImage(p.canvas, 0, clamp(src, 0, 587), 1440, 2, offset, 590 + j, 1440, 2);
    }
    c.globalAlpha = 1;
    for (let k = ripples.length - 1; k >= 0; k--) {
      const wave = ripples[k];
      wave.age += dt;
      if (wave.age > 1.8 || quiet()) {
        ripples.splice(k, 1);
        continue;
      }
      c.strokeStyle = "#ffdf9b";
      for (let i = 0; i < 4; i++) {
        const age = wave.age - i * 0.14;
        if (age < 0) continue;
        c.globalAlpha = 0.62 * (1 - wave.age / 1.8);
        c.beginPath();
        c.ellipse(wave.x, wave.y, age * 108, age * 24, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;
    }
    for (let i = 0; i < 105; i++) {
      const x = (i * 83.11 + t * 5) % 1440,
        y = 596 + ((i * 12.31) % 225);
      c.fillStyle = i % 4 ? "#ffd98e38" : "#ffe69282";
      c.fillRect(x, y, 4 + (i % 21), 1);
    }
  });
  compact.addEventListener("change", () => { if (painted) { lakeBackdrop(); lakePaint(); } });
  function release(x, y) {
    if (!quiet()) ripples.push({ x, y: clamp(y, 610, 800), age: 0 });
    if (ripples.length > 18) ripples.shift();
    lights.push(newLight(x, Math.min(y, 550), 0.85 + r() * 0.51, golds[lights.length % 4]));
    if (lights.length > 125) lights.shift();
    lakePaint();
  }
  lake.onpointerdown = (e) => {
    if (!e.target.closest("button") && e.isPrimary) release(...xy(e, $("#lake"), 1440, 840));
  };
  $("#release").onclick = () => release(720 + (r() - .5) * (compact.matches ? 345 : 680), 520);
  $("#celebrate").onclick = () => {
    if (quiet()) {
      for (let i = 0; i < 7; i++) release(r() * 1440, 260 + r() * 270);
    } else {
      burst(compact.matches ? 562 : 247, compact.matches ? 316 : 223);
      burst(compact.matches ? 890 : 1162, compact.matches ? 375 : 211);
      burst(731, 365);
    }
    lakePaint();
  };

  // The illustrative street plan is drawn once. Only the traffic, ink and ride move.
  function line(c, points, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  near("#routes", () => {
    const atlas = $("#atlas"),
      plan = document.createElement("canvas");
    plan.width = 1275;
    plan.height = 1020;
    const city = plan.getContext("2d"),
      rng = random(196);
    city.scale(1.5, 1.5);
    city.fillStyle = "#253735";
    city.fillRect(0, 0, 850, 680);
    city.save();
    city.translate(285, 245);
    city.rotate(-0.38);
    for (let i = -8; i < 11; i++)
      for (let j = -8; j < 10; j++) {
        const park = rng() > 0.9,
          x = i * 94 + 3,
          y = j * 70 + 3;
        city.fillStyle = park ? "#244f3a" : "#162725";
        city.beginPath();
        city.roundRect(x, y, 88, 64, 6);
        city.fill();
        for (let k = 0; k < 15; k++) {
          const px = x + 6 + rng() * 67,
            py = y + 7 + rng() * 42;
          if (park) circle(city, px, py, rng() * 6, "#386348");
          else {
            city.fillStyle = k % 4 ? "#1b2e2d" : "#213533";
            city.fillRect(px, py, 8 + rng() * 7, 9 + rng() * 6);
          }
        }
      }
    city.restore();
    const river = [];
    for (let i = -20; i < 100; i++) river.push([560 + 85 * Math.sin(i * 0.071) + 38 * Math.sin(i * 0.035), i * 10]);
    line(city, river, "#355257", 85);
    line(city, river, "#0b2631", 79);
    const roads = [
      [
        [0, 476],
        [820, 138],
      ],
      [
        [110, 680],
        [230, 450],
        [510, 380],
        [850, 445],
      ],
      [
        [240, 0],
        [310, 137],
        [277, 323],
        [416, 680],
      ],
      [
        [0, 120],
        [340, 162],
        [850, 72],
      ],
    ];
    roads.forEach((r) => {
      line(city, r, "#101d1c", 18);
      line(city, r, "#42534e", 11);
      line(city, r, "#75816b", 1);
    });
    const home = [128, 423],
      stops = [
        ["Market", 427, 146],
        ["Station", 726, 426],
        ["Park", 691, 204],
      ];
    const routes = [
      [home, [277, 361], [277, 323], [310, 137], [427, 146]],
      [home, [277, 361], [310, 430], [510, 380], [726, 426]],
      [home, [277, 361], [615, 222], [650, 232], [691, 204]],
    ];
    const stopButtons = all(".stops button");
    let route = routes[0],
      lengths = [],
      travel = 0,
      drawing = false,
      custom = false;
    function measure() {
      lengths = [0];
      for (let i = 1; i < route.length; i++) {
        lengths.push(lengths[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
      }
      travel = 0;
    }
    measure();
    function badge(c, label, x, y, selected) {
      c.font = "600 19px DM, sans-serif";
      const w = c.measureText(label).width + 34;
      const a = clamp(x - w / 2, 6, 844 - w),
        b = y > 70 ? y - 62 : y + 20;
      c.fillStyle = selected ? "#d0ff55" : "#f6f5ed";
      c.beginPath();
      c.roundRect(a, b, w, 38, 19);
      c.fill();
      c.fillStyle = "#101b19";
      c.fillText(label, a + 17, b + 25);
      circle(c, x, y, 12, "#0a1513");
      circle(c, x, y, 7, selected ? "#d0ff55" : "#fafafa");
    }
    const mapFrame = stage("#atlas", 850, 680, (c, t, dt) => {
      c.drawImage(plan, 0, 0, 850, 680);
      for (let j = 0; j < 52; j++) {
        const road = roads[j % roads.length];
        const part = (j * 0.347 + t * 0.045) % (road.length - 1);
        const i = Math.floor(part),
          a = road[i],
          b = road[i + 1];
        circle(
          c,
          a[0] + (b[0] - a[0]) * (part - i),
          a[1] + (b[1] - a[1]) * (part - i),
          2,
          j % 2 ? "#ffaf56" : "#a5e9df",
        );
      }
      c.lineJoin = c.lineCap = "round";
      line(c, route, "#081410", 13);
      line(c, route, "#d0ff55", 6);
      if (!custom) {
        badge(c, "Home", ...home, false);
        stops.forEach(([name, x, y], i) => badge(c, name, x, y, route === routes[i]));
      } else {
        circle(c, ...route[0], 10, "#ffffff");
        circle(c, ...route.at(-1), 11, "#d0ff55");
      }
      if (!drawing) {
        const total = lengths.at(-1);
        travel = quiet() ? total : (travel + dt * 185) % (total + 260);
        const at = Math.min(total, travel);
        const i = Math.max(
          1,
          lengths.findIndex((n) => n >= at),
        );
        const a = route[i - 1],
          b = route[i],
          u = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
        const x = a[0] + (b[0] - a[0]) * u,
          y = a[1] + (b[1] - a[1]) * u;
        glow(c, x, y, 56, "#baff39");
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
        circle(c, 0, 0, 19, "#111e17");
        circle(c, 0, 0, 16, "#d0ff55");
        c.fillStyle = "#111e17";
        c.beginPath();
        c.moveTo(10, 0);
        c.lineTo(-8, -8);
        c.lineTo(-4, 0);
        c.lineTo(-8, 8);
        c.fill();
        c.restore();
      }
    });
    function selectRoute(index) {
      custom = index < 0;
      if (!custom) route = routes[index];
      stopButtons.forEach((b, i) => b.setAttribute("aria-pressed", i === index));
      $("#trip").textContent = custom ? "Your own route" : "Home to " + stops[index][0];
      measure();
      mapFrame();
    }
    stopButtons.forEach((b, i) => (b.onclick = () => selectRoute(i)));
    $("#replay").onclick = () => {
      travel = 0;
      mapFrame();
    };
    function mapPoint(e) {
      const [x, y] = xy(e, atlas, 850, 680);
      return [clamp(x, 20, 830), clamp(y, 20, 530)];
    }
    atlas.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      drawing = true;
      atlas.setPointerCapture(e.pointerId);
      route = [mapPoint(e)];
      custom = true;
      mapFrame();
    };
    atlas.onpointermove = (e) => {
      if (!drawing || !e.isPrimary) return;
      const p = mapPoint(e),
        last = route.at(-1);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 4 && route.length < 2500) route.push(p);
      mapFrame();
    };
    atlas.onlostpointercapture = (e) => {
      if (!drawing || !e.isPrimary) return;
      drawing = false;
      if (route.length < 3) {
        const [x, y] = route[0];
        const stop = stops.findIndex(([, a, b]) => Math.abs(x - a) < 67 && y > b - 74 && y < b + 26);
        if (stop >= 0) {
          selectRoute(stop);
          return;
        }
        route = [home, [x, y]];
      }
      selectRoute(-1);
    };

  });

  // A deck of photographic prints with direct manipulation and keyboard controls.
  const deck = $(".prints"),
    prints = all(".prints figure");
  const stories = [
    [
      "Before the",
      "city wakes.",
      "Shutters roll up. The first kettle whistles. From the back of an auto, you get a front-row seat.",
    ],
    [
      "A table",
      "for two.",
      "Your friend has already ordered. A familiar green auto pulls up, and lunch is back on the cards.",
    ],
    [
      "Caught in",
      "the rain.",
      "The first drops hit the pavement. You slide across the seat to make room for a friend and a dripping umbrella.",
    ],
    [
      "Golden",
      "hour.",
      "One last turn into your street. The light hits the yellow cab just as the bakery switches its sign on.",
    ],
  ];
  let page = 0;
  function stack() {
    prints.forEach((card, i) => {
      const n = (i - page + prints.length) % prints.length;
      card.style.zIndex = 4 - n;
      card.style.setProperty("--tilt", [-4, 7, -10, 2][n] + "deg");
      card.style.setProperty("--size", 1 - 0.035 * n);
      card.setAttribute("aria-hidden", n !== 0);
    });
  }
  stack();
  function turn(step, dx = 0) {
    if (!step) return;
    const old = prints[page];
    page = (page + step + prints.length) % prints.length;
    stack();
    const data = stories[page];
    $("#folio").textContent = "0" + (page + 1) + " / 04";
    $(".post-text h2").innerHTML = data[0] + "<br><em>" + data[1] + "</em>";
    $(".post-text p").textContent = data[2];
    $(".post-line").style.setProperty("--fraction", (page + 1) * 25 + "%");
    if (quiet()) return;
    old.animate(
      [
        { transform: "translateX(" + dx + "px) rotate(" + (dx * 0.033 - 4) + "deg)", zIndex: 6 },
        { transform: "translateX(" + -step * 84 + "%) rotate(" + -step * 19 + "deg)", opacity: 0, zIndex: 6 },
      ],
      { duration: 410, easing: "ease-in" },
    );
    prints[page].animate([{ transform: "rotate(9deg) scale(.93)" }, { transform: "rotate(-4deg)" }], {
      duration: 680,
      easing: "cubic-bezier(.16,.84,.27,1)",
    });
    $(".post-text").animate(
      [
        { opacity: 0, transform: "translateY(26px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 550 },
    );
  }
  swipe(deck, turn, (dx) => {
    const top = prints[page];
    top.style.transition = dx ? "none" : "";
    top.style.transform = dx ? "translateX(" + dx + "px) rotate(" + (dx * 0.033 - 4) + "deg)" : "";
  });
  all(".post-controls button").forEach((btn, i) => (btn.onclick = () => turn(i ? 1 : -1)));

  // Sample the local wordmark into particles that react to the visitor's finger.
  const signal = $("#signal"),
    dust = [],
    pointer = { x: 0, y: 0, life: 0 };
  let settling = 0;
  const scatterFrame = stage("#particles", 1440, 648, (c, t, dt) => {
    c.clearRect(0, 0, 1440, 648);
    settling = Math.max(0, settling - dt);
    const damping = Math.exp(-dt * 6);
    pointer.life = Math.max(0, pointer.life - dt * 2.8);
    const still = quiet() || !settling;
    for (const p of dust) {
      const dx = p.x - pointer.x,
        dy = p.y - pointer.y,
        d = pointer.life ? Math.sqrt(dx * dx + dy * dy) || 1 : 166;
      const push = Math.max(0, 1 - d / 165) * pointer.life;
      if (still) {
        p.x = p.a;
        p.y = p.b;
        p.vx = p.vy = 0;
      } else {
        p.vx = (p.vx + ((p.a - p.x) * 23 + (dx / d) * 4900 * push) * dt) * damping;
        p.vy = (p.vy + ((p.b - p.y) * 23 + (dy / d) * 4900 * push) * dt) * damping;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      c.fillStyle = push > 0.12 ? "#ffb34d" : p.color;
      c.globalAlpha = 0.8 + 0.2 * Math.sin(p.seed + t * 2);
      c.fillRect(p.x, p.y, p.size, p.size);
    }
    c.globalAlpha = 1;
    return !still;
  });
  near("#signal", () => document.fonts.ready.then(() => {
    const sheet = document.createElement("canvas");
    sheet.width = 1440;
    sheet.height = 648;
    const brush = sheet.getContext("2d");
    brush.textAlign = "center";
    brush.textBaseline = "middle";
    brush.font = "900 297px DM, sans-serif";
    brush.fillText("TREVGO", 720, 336, 1310);
    const pixels = brush.getImageData(0, 0, 1440, 648).data;
    const r = random(96);
    for (let y = 100; y < 525; y += 6)
      for (let x = 40; x < 1400; x += 6) {
        if (pixels[(y * 1440 + x) * 4 + 3] < 120) continue;
        dust.push({
          x,
          y,
          a: x,
          b: y,
          vx: 0,
          vy: 0,
          seed: r() * 7,
          size: 3 + r() * 2.5,
          color: r() > 0.7 ? "#f6ffe7" : "#caff59",
        });
      }
    scatterFrame();
  }));
  function repel(e) {
    [pointer.x, pointer.y] = xy(e, $("#particles"), 1440, 648);
    settling = 2.6;
    pointer.life = 1;
    scatterFrame();
  }
  signal.onpointermove = repel;
  signal.onpointerdown = repel;
  $("#scatter").onclick = () => {
    settling = 3;
    const still = quiet();
    for (const p of dust) {
      const a = Math.random() * Math.PI * 2,
        v = 450 + Math.random() * 1650;
      p.vx = v * Math.cos(a);
      p.vy = v * Math.sin(a);
      if (still) p.color = p.color === "#ffb34d" ? "#caff59" : "#ffb34d";
    }
    scatterFrame();
  };

  const gallery = $(".gallery");
  gallery.addEventListener("pointermove", e => {
    if (!quiet() && e.pointerType !== "touch") gallery.style.setProperty("--look", (1 - xy(e, gallery, 2, 1)[0]) * 22 + "px");
  });
  gallery.addEventListener("pointerleave", () => gallery.style.removeProperty("--look"));

  // Project a street grid onto the night scene. Cache the buildings and windows.
  function nightPickup() {
    const point = (i, j) => [1000 + 95 * (i - j), 449 + 48 * (i + j)];
    const blocks = document.createElement("canvas");
    blocks.width = 2160;
    blocks.height = 1350;
    const city = blocks.getContext("2d");
    city.scale(1.5, 1.5);
    const rand = random(739);
    function polygon(path, fill) {
      city.beginPath();
      path.forEach(([x, y]) => city.lineTo(x, y));
      city.closePath();
      city.fillStyle = fill;
      city.fill();
    }
    city.fillStyle = "#182534";
    city.fillRect(0, 0, 1440, 900);
    for (let row = -12; row < 12; row++) {
      for (let i = -14; i <= 12; i++) {
        const [x, y] = point(i, row - i);
        if (x < 300 || x > 1540) continue;
        polygon([[x,y+7],[x+81,y+48],[x,y+89],[x-81,y+48]], "#080f19");
        for (let k = 0; k < 4; k++) {
          const a = x + [0,-39,39,0][k], b = y + [46,66,66,86][k];
          const h = 6 + Math.floor(rand() ** 3 * (x > 650 && row < 4 ? 45 : 106));
          for (const side of [-1, 1]) {
            polygon([[a,b],[a+side*34,b-17],[a+side*34,b-17-h],[a,b-h]],
              side === -1 ? "#101927" : "#070e17");
            for (let f = 4; f < h; f += 5) {
              for (let w = 3; w < 32; w += 6) {
                if (rand() > .3) continue;
                city.fillStyle = rand() < .66 ? "#ffc575" : "#86bfff";
                city.globalAlpha = .25 + rand() * .7;
                city.fillRect(a+side*w, b-w/2-f, 2.8, 1.6);
              }
            }
            city.globalAlpha = 1;
          }
          polygon([[a,b-h],[a+34,b-h-17],[a,b-h-34],[a-34,b-h-17]],
            ["#27394e","#203044","#172538","#314259"][Math.floor(rand()*4)]);
          polygon([[a,b-h-6],[a+17,b-h-15],[a,b-h-24],[a-17,b-h-15]], "#060a142e");
        }
      }
    }
    const stops = [[0,3],[0,1],[1,1],[1,-1],[-1,-1],[-1,-4]].map(p => point(...p));
    // Bake the stationary gradient and glow into the city texture once.
    city.save();
    const fade = city.createLinearGradient(0,0,1440,0);
    fade.addColorStop(0,"#050b12");
    fade.addColorStop(.32,"#050b12f7");
    fade.addColorStop(.54,"#050b1233");
    fade.addColorStop(1,"#050b120f");
    city.fillStyle = fade;
    city.fillRect(0,0,1440,900);
    city.lineJoin = city.lineCap = "round";
    city.shadowColor = "#baff39";
    city.shadowBlur = 24;
    line(city,stops,"#baff3966",10);
    line(city,stops,"#d0ff55",4);
    city.restore();
    const lengths = [0,2,3,5,7,10];
    const distance = $("#distance");
    const follow = $("#follow"), status = $(".pickup-status");
    let progress = 0, moving = false;
    function updateButton() {
      follow.innerHTML = moving ? "Pause drive <span>Ⅱ</span>" :
        progress === 1 ? "Replay pickup <span>↻</span>" :
        progress ? "Resume drive <span>→</span>" : "Drive to pickup <span>→</span>";
      status.textContent = moving ? "On the way" : progress === 1 ? "Arrived at Gate 2" : "Drive paused";
    }
    const paintPickup = stage("#pickup", 1440, 900, (c,t,dt) => {
      if (moving) {
        progress = Math.min(1, progress + dt / 7);
        if (progress === 1) {
          moving = false;
          updateButton();
        }
      }
      const meters = Math.ceil(68 * (1 - progress)) * 10;
      const remaining = meters ? meters + " m" : "Arrived";
      if (distance.textContent !== remaining) distance.textContent = remaining;
      c.drawImage(blocks, 0, 0, 1440, 900);
      c.save();
      c.globalCompositeOperation = "lighter";
      for (let n = 0; n < 125; n++) {
        const u = ((n * 3.642 + t * .38) % 20) - 10, v = n % 14 - 7;
        const [x,y] = n % 3 ? point(v,-u) : point(u,v);
        if (x < 485 || x > 1445 || y < -4 || y > 904) continue;
        c.globalAlpha = clamp((x - 485) / 290);
        c.fillStyle = n % 3 ? "#ff925c" : "#80c4ff";
        c.beginPath();
        c.ellipse(x,y,4,1,n % 3 ? -.47 : .47,0,Math.PI*2);
        c.fill();
      }
      c.restore();
      const d = progress * 10;
      const i = lengths.findIndex(n => n >= d && n > 0);
      const [ax,ay] = stops[i-1], [bx,by] = stops[i];
      const f = (d-lengths[i-1]) / (lengths[i]-lengths[i-1]);
      const x = ax+(bx-ax)*f, y = ay+(by-ay)*f;
      c.save();
      c.lineJoin = c.lineCap = "round";
      if (progress) line(c,[...stops.slice(0,i),[x,y]],"#efffce",5);
      const [px,py] = stops[5];
      function circle(cx,cy,r,color) {
        c.fillStyle = color;
        c.beginPath();
        c.arc(cx,cy,r,0,Math.PI*2);
        c.fill();
      }
      circle(px,py,24+12*Math.sin(t*3),"#cfff5530");
      circle(px,py,9,"#d0ff55");
      c.fillStyle = "#d0ff55";
      c.beginPath();
      c.roundRect(px-57,py-70,114,43,21);
      c.fill();
      c.fillRect(px-1,py-30,2,30);
      c.fillStyle = "#091420";
      c.font = "bold 19px DM, sans-serif";
      c.textAlign = "center";
      c.fillText("Gate 2",px,py-42);
      c.translate(x,y);
      // Ease the heading through a bend instead of snapping at each junction.
      const angle = k => Math.atan2(stops[k][1]-stops[k-1][1], stops[k][0]-stops[k-1][0]);
      let heading = angle(i);
      const near = d-lengths[i-1] < .18 ? i-1 : i;
      if (near > 0 && near < stops.length-1 && Math.abs(d-lengths[near]) < .18) {
        const delta = angle(near+1) - angle(near);
        const u = .5 + (d-lengths[near]) / .36;
        heading = angle(near) + Math.atan2(Math.sin(delta),Math.cos(delta))*u*u*(3-2*u);
      }
      c.rotate(heading);
      polygonLights();
      function polygonLights() {
        const glow = c.createLinearGradient(16,0,100,0);
        glow.addColorStop(0,"#fff8cebb");
        glow.addColorStop(1,"#fff8ce00");
        c.fillStyle = glow;
        c.beginPath();
        c.moveTo(12,-7); c.lineTo(100,-29); c.lineTo(100,29); c.lineTo(12,7); c.fill();
      }
      c.shadowColor = "#060b12";
      c.shadowBlur = 9;
      c.fillStyle = "#ffbe33";
      c.beginPath();
      c.roundRect(-20,-10,40,20,6);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = "#141f2a";
      c.fillRect(-14,-8,24,16);
      c.fillStyle = "#ffcb49";
      c.fillRect(-9,-6,13,12);
      for (const side of [-6,6]) {
        circle(17,side,2.5,"white");
        circle(-18,side,2,"#ff533c");
      }
      c.restore();
    });
    follow.onclick = () => {
      if (progress === 1) progress = 0;
      moving = !moving;
      if (quiet()) { progress = 1; moving = false; }
      updateButton();
      paintPickup();
    };
  }
  near("#partners", nightPickup);
})();

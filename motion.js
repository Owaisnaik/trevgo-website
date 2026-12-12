(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const all = (s) => [...document.querySelectorAll(s)];
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const quiet = () => document.body.classList.contains("paused") || reduced.matches;
  function random(seed) {
    return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  }
  function xy(event, node, w, h) {
    const r = node.getBoundingClientRect();
    return [((event.clientX - r.left) * w) / r.width, ((event.clientY - r.top) * h) / r.height];
  }

  // Only animate visible spreads. A paused spread can still repaint after direct input.
  function stage(selector, w, h, render) {
    const node = $(selector),
      ctx = node.getContext("2d");
    let visible = false,
      frame = 0,
      last = 0,
      t = 0;
    function tick(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      const dt = quiet() ? 0 : Math.min((now - (last || now)) / 1000, 0.05);
      t += dt;
      last = now;
      const live = render(ctx, t, dt);
      if (!quiet() && live !== false) request();
    }
    function request() {
      if (!frame && visible) frame = requestAnimationFrame(tick);
    }
    new ResizeObserver(() => {
      const scale = clamp((node.clientWidth * devicePixelRatio) / w, 0.65, 1.5);
      node.width = Math.round(w * scale);
      node.height = Math.round(h * scale);
      ctx.setTransform(node.width / w, 0, 0, node.height / h, 0, 0);
      request();
    }).observe(node);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = 0;
      request();
    }).observe(node);
    new MutationObserver(request).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    document.addEventListener("visibilitychange", request);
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
    if (quiet()) return;
    const [x, y] = xy(e, phone, 2, 2);
    phone.style.transform = "perspective(950px) rotateY(" + (x - 1) * 11 + "deg) rotateX(" + (1 - y) * 11 + "deg)";
  });
  phone.addEventListener("pointerleave", () => phone.style.removeProperty("transform"));
  all(".film").forEach((section) => {
    function spotlight(e) {
      if (quiet() || e.target.closest("a,button")) return;
      const [x, y] = xy(e, section, 100, 100);
      section.style.setProperty("--spot-x", (section.id === "partners" ? 100 - x : x) + "%");
      section.style.setProperty("--spot-y", (section.id === "partners" ? 100 - y : y) + "%");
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
    ["Move with", "the ", "city."],
    ["Zip across", "the ", "city."],
    ["Ride like", "a ", "local."],
  ];
  const slides = all(".shot");
  const headline = $(".hero h1");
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
  let mood = 1,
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
    const radius = mood === 2 ? 82 : 138;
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
  const drive = stage("#highway", 1440, 900, (c, t, dt) => {
    if (!dt) {
      bend = steer;
      velocity = boost ? 3 : 1;
    }
    velocity += ((boost ? 3 : 1) - velocity) * dt * 4;
    distance += dt * 0.8 * velocity;
    bend += (steer - bend) * dt * 5;
    const curve = bend * 202 + Math.sin(distance * 0.31) * 55;
    const [, , base, sun, , edge] = moods[mood];
    c.fillStyle = "#070a1b";
    c.fillRect(0, 0, 1440, 900);
    c.drawImage(sky, -80 + curve * 0.28, -12);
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
  });
  const street = $(".street");
  function steerRoad(e) {
    if (e.target.closest("button") || !e.isPrimary) return;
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
  const skies = all(".sky-pick button");
  skies.forEach(
    (btn, i) =>
      (btn.onclick = () => {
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

  // The illustrative street plan is drawn once. Only the traffic, ink and ride move.
  const atlas = $("#atlas"),
    plan = document.createElement("canvas");
  plan.width = 1275;
  plan.height = 1020;
  const city = plan.getContext("2d"),
    rng = random(196);
  city.scale(1.5, 1.5);
  function line(c, points, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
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
  const scatterFrame = stage("#particles", 1440, 648, (c, t, dt) => {
    c.clearRect(0, 0, 1440, 648);
    const damping = Math.exp(-dt * 6);
    pointer.life = Math.max(0, pointer.life - dt * 2.8);
    const still = quiet();
    for (const p of dust) {
      const dx = p.x - pointer.x,
        dy = p.y - pointer.y,
        d = Math.hypot(dx, dy) || 1;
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
  });
  document.fonts.ready.then(() => {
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
  });
  function repel(e) {
    [pointer.x, pointer.y] = xy(e, signal, 1440, 648);
    pointer.life = 1;
    scatterFrame();
  }
  signal.onpointermove = repel;
  signal.onpointerdown = repel;
  $("#scatter").onclick = () => {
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
})();

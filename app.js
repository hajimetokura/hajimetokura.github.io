(() => {
  const WORKS = window.WORKS || [];
  const META = window.META || {};
  const PROFILE = window.PROFILE || {};
  const CATS = { architecture: "Architecture", furniture: "Furniture", products: "Products", art: "Art" };


  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else n.setAttribute(k, v);
    }
    n.append(...kids.filter(Boolean));
    return n;
  };
  const pretty = (s) => s.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const srcset = (name) => `img/${name}-800.webp 800w, img/${name}-1600.webp 1600w`;

  const works = WORKS.map((w) => {
    const m = META[w.id] || {};
    return { ...w, ...m, title: m.title || pretty(w.file), tags: m.tags || [], team: m.by || "hajimetokura" };
  });

  // 名前とリンク
  if (PROFILE.name) document.getElementById("name").textContent = PROFILE.name;
  document.getElementById("line").textContent = PROFILE.line || "";
  const links = document.getElementById("links");
  for (const l of PROFILE.links || []) links.append(el("a", { href: l.url, rel: "me noopener", target: "_blank", text: l.label }));
  document.getElementById("year").textContent = new Date().getFullYear();

  // 作品のカード
  const strip = document.getElementById("strip");
  works.forEach((w, i) => {
    const first = w.images[0];
    const img = el("img", {
      class: "ph", src: `img/${first.src}-800.webp`, srcset: srcset(first.src),
      sizes: "(max-width: 600px) 100vw, 520px", alt: w.title,
      loading: i < 3 ? "eager" : "lazy", decoding: "async",
    });
    const title = el("div", { class: "title" }, w.title, w.ja ? el("span", { class: "ja", text: w.ja }) : null);
    const meta = el("div", { class: "meta" },
      el("span", { class: "tag cat", text: CATS[w.category] }),
      el("span", { class: "tag", text: w.team }),
      ...w.tags.map((t) => el("span", { class: "tag", text: t })),
      w.year ? el("span", { text: String(w.year) }) : null,
    );
    const btn = el("button", { type: "button", "aria-label": `${w.title} — open` }, img,
      w.images.length > 1 ? el("span", { class: "count", text: `1 / ${w.images.length}` }) : null);
    btn.addEventListener("click", () => open(w));
    strip.append(el("li", { class: "card", "data-cat": w.category, "data-team": w.team }, btn, el("div", { class: "info" }, title, meta)));
  });

  // 絞り込み
  const filters = document.getElementById("filters");
  const chipRow = el("div", { class: "chips" });
  filters.append(chipRow);
  // 種類（Architecture など）と、誰の作品か（VUILD / hajimetokura）で絞り込む
  const keys = [
    { key: "all", label: "All", hit: () => true },
    ...Object.keys(CATS).filter((c) => works.some((w) => w.category === c))
      .map((c) => ({ key: c, label: CATS[c], hit: (w) => w.category === c })),
    ...["VUILD", "hajimetokura"].filter((t) => works.some((w) => w.team === t))
      .map((t) => ({ key: t, label: t, hit: (w) => w.team === t, team: true })),
  ];
  const chips = keys.map((k) => {
    const n = works.filter(k.hit).length;
    const b = el("button", { class: k.team ? "chip team" : "chip", type: "button", "aria-pressed": String(k.key === "all") },
      k.label, el("span", { class: "n", text: String(n) }));
    b.addEventListener("click", () => {
      chips.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      [...strip.children].forEach((card, i) => { card.hidden = !k.hit(works[i]); });
      strip.scrollTo({ left: 0 });
      if (isGrid()) scrollTo({ top: 0, behavior: "smooth" });
    });
    chipRow.append(b);
    return b;
  });

  // 全部を並べて見る（グリッド）との切り替え
  const isGrid = () => document.body.classList.contains("grid");
  const gridBtn = el("button", { class: "chip mode", type: "button", "aria-pressed": "false" }, "Grid");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function setGrid(on, animate = true) {
    const cards = [...strip.children].filter((c) => !c.hidden);
    const before = new Map(cards.map((c) => [c, c.getBoundingClientRect()]));
    // いま見ている作品（スライドなら左端、グリッドなら上の段の左）を覚えておき、切り替えたあとも見える場所に置く
    const top = filters.getBoundingClientRect().bottom;
    const anchor = cards.find((c) => {
      const r = before.get(c);
      return on ? r.left >= -4 : r.top >= top - 4;
    }) || cards[0];
    document.body.classList.toggle("grid", on);
    gridBtn.setAttribute("aria-pressed", String(on));
    gridBtn.textContent = on ? "Slide" : "Grid";
    history.replaceState(null, "", on ? "#grid" : location.pathname + location.search);
    if (on) {
      strip.scrollTo({ left: 0, behavior: "instant" });
      const r = anchor && anchor.getBoundingClientRect();
      if (r && (r.top < top || r.bottom > innerHeight)) {
        const fh = filters.getBoundingClientRect().height;
        scrollTo({ top: scrollY + r.top - fh - 12, behavior: "instant" });
      }
    } else {
      scrollTo({ top: 0, behavior: "instant" });
      const pad = parseFloat(getComputedStyle(strip).paddingLeft);
      if (anchor) strip.scrollTo({ left: anchor.offsetLeft - pad, behavior: "instant" });
    }
    if (!animate || calm) return;
    // 画面に入っているカードに上から順に番号をふり、少しずつずらしてふわっと出す
    cards.forEach((c) => c.style.removeProperty("--i"));
    cards.map((c) => [c, c.getBoundingClientRect()])
      .filter(([, b]) => b.width && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth)
      .sort(([, x], [, y]) => (x.top - y.top) || (x.left - y.left))
      .forEach(([c], i) => c.style.setProperty("--i", Math.min(i, 24)));
    strip.classList.remove("enter");
    void strip.offsetWidth;
    strip.classList.add("enter");
    clearTimeout(setGrid.t);
    setGrid.t = setTimeout(() => strip.classList.remove("enter"), 1600);
  }
  gridBtn.addEventListener("click", () => { setGrid(!isGrid()); pause(); });  // 切り替えた直後は自動で送らない
  filters.append(gridBtn);
  if (location.hash === "#grid") setGrid(true, false);

  // パソコンでは、ホイールの縦の動きで横に送る
  strip.addEventListener("wheel", (e) => {
    if (!isGrid() && Math.abs(e.deltaY) > Math.abs(e.deltaX) && strip.scrollWidth > strip.clientWidth) {
      strip.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  // 画面の幅にぴったり何枚か収まるように、カードの幅を決める（端で切れたカードを出さない）
  function fitCards() {
    const cs = getComputedStyle(strip);
    const pad = parseFloat(cs.paddingLeft), gap = parseFloat(cs.columnGap) || 0;
    const avail = strip.clientWidth - pad * 2;
    const maxW = Math.min(innerHeight * 0.62, 520);  // 1 枚の大きさの上限
    const n = Math.max(1, Math.ceil((avail + gap) / (maxW + gap)));
    document.documentElement.style.setProperty("--card-w", `${(avail - gap * (n - 1)) / n}px`);
  }
  fitCards();
  addEventListener("resize", fitCards);

  // 数秒ごとに次の作品へ送る。触ったり動かしたりしたら止め、少したつと再開する。全画面の間も止める
  const AUTO_MS = 5000, RESUME_MS = 6000;  // 送る間隔、触ったあと再開するまで
  const GLIDE_MS = 1400, BACK_MS = 2000;   // 1 枚送る時間、最後から先頭へ戻る時間
  let pausedUntil = 0, glideId = 0;
  const stopGlide = () => { if (glideId) { cancelAnimationFrame(glideId); glideId = 0; strip.style.scrollSnapType = ""; } };
  const pause = () => { pausedUntil = Date.now() + RESUME_MS; stopGlide(); };
  ["pointerdown", "touchstart", "wheel", "keydown"].forEach((t) => strip.addEventListener(t, pause, { passive: true }));
  chips.forEach((b) => b.addEventListener("click", pause));
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);  // ゆっくり出てゆっくり止まる
  function glide(to, ms) {
    stopGlide();
    const from = strip.scrollLeft, t0 = performance.now();
    strip.style.scrollSnapType = "none";  // 動いている間は吸いつかせない
    const step = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      strip.scrollLeft = from + (to - from) * ease(t);
      if (t < 1) glideId = requestAnimationFrame(step);
      else { glideId = 0; strip.style.scrollSnapType = ""; }
    };
    glideId = requestAnimationFrame(step);
  }
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setInterval(() => {
      if (Date.now() < pausedUntil || document.hidden || viewer.open || glideId || isGrid()) return;
      const cards = [...strip.children].filter((c) => !c.hidden);
      const pad = parseFloat(getComputedStyle(strip).paddingLeft);
      const next = cards.find((c) => c.offsetLeft - pad > strip.scrollLeft + 4);
      const atEnd = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
      if (!next || atEnd) glide(0, BACK_MS);
      else glide(Math.min(next.offsetLeft - pad, strip.scrollWidth - strip.clientWidth), GLIDE_MS);
    }, AUTO_MS);
  }

  // 全画面で見る
  const viewer = document.getElementById("viewer");
  const slides = document.getElementById("slides");
  const cap = document.getElementById("cap");
  function open(w) {
    slides.replaceChildren(...w.images.map((im) => el("figure", {},
      el("img", { src: `img/${im.src}-1600.webp`, srcset: srcset(im.src), sizes: "100vw", alt: w.title, width: im.w, height: im.h }))));
    const credit = [w.role, w.by ? `© ${w.by}` : null].filter(Boolean).join(" · ");
    counter.textContent = w.images.length > 1 ? `1 / ${w.images.length}` : "";
    cap.replaceChildren(
      el("div", { class: "title" }, counter, w.title, w.ja ? el("span", { class: "ja", text: w.ja }) : null),
      el("div", {}, credit),
      el("div", {}, w.photo ? `Photo: ${w.photo}` : ""),
    );
    viewer.showModal();
    slides.scrollLeft = 0;
  }
  const counter = el("span", { class: "n" });
  slides.addEventListener("scroll", () => {
    const n = slides.children.length;
    if (n > 1) counter.textContent = `${Math.round(slides.scrollLeft / slides.clientWidth) + 1} / ${n}`;
  }, { passive: true });
  // パソコンでは ← → で送る
  viewer.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") slides.scrollBy({ left: slides.clientWidth, behavior: "smooth" });
    if (e.key === "ArrowLeft") slides.scrollBy({ left: -slides.clientWidth, behavior: "smooth" });
  });
  document.getElementById("close").addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
  slides.addEventListener("click", (e) => { if (e.target === slides || e.target.tagName === "FIGURE") viewer.close(); });
})();

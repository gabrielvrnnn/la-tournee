(() => {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  // ---------- Stockage local (protégé : peut échouer en navigation privée) ----------
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v ? JSON.parse(v) : fallback;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
    },
  };

  let players = store.get("lt.players", []);
  let mode = store.get("lt.mode", "soft");
  if (!MODES[mode]) mode = "soft";

  // ---------- Utilitaires ----------
  const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  const shuffle = (arr) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };
  const escapeHtml = (s) =>
    s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const fill = (text, names) =>
    escapeHtml(text).replace(/\{([AB])\}/g, (_, k) => `<span class="name">${escapeHtml(names[k] || "")}</span>`);

  const placeholdersOf = (card) => {
    const all = card[1] + (card[2] || "");
    return ["A", "B"].filter((k) => all.includes(`{${k}}`));
  };

  const showScreen = (id) => {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    window.scrollTo(0, 0);
  };

  // ---------- Accueil ----------
  function renderPlayers() {
    const list = $("#player-list");
    list.innerHTML = "";
    players.forEach((name, i) => {
      const li = document.createElement("li");
      const span = document.createElement("span");
      span.textContent = name;
      const del = document.createElement("button");
      del.type = "button";
      del.textContent = "✕";
      del.setAttribute("aria-label", `Retirer ${name}`);
      del.addEventListener("click", () => {
        players.splice(i, 1);
        store.set("lt.players", players);
        renderPlayers();
      });
      li.append(span, del);
      list.append(li);
    });
    $("#player-count").textContent = players.length ? `(${players.length})` : "";
    $("#player-hint").textContent =
      players.length < 2 ? `Ajoute au moins ${2 - players.length} joueur${players.length === 1 ? "" : "s"}.` : "";
    $("#start").disabled = players.length < 2;
  }

  function renderModes() {
    const box = $("#mode-list");
    box.innerHTML = "";
    Object.entries(MODES).forEach(([key, m]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "mode" + (key === mode ? " selected" : "");
      b.innerHTML =
        `<span class="mode-emoji">${m.emoji}</span>` +
        `<span class="mode-name">${escapeHtml(m.name)}</span>` +
        `<span class="mode-desc">${escapeHtml(m.desc)}</span>`;
      b.addEventListener("click", () => {
        mode = key;
        store.set("lt.mode", mode);
        renderModes();
      });
      box.append(b);
    });
  }

  $("#add-player").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("#player-input");
    const name = input.value.trim().replace(/\s+/g, " ");
    if (!name) return;
    if (players.some((p) => p.toLowerCase() === name.toLowerCase())) {
      input.select();
      return;
    }
    players.push(name);
    store.set("lt.players", players);
    input.value = "";
    renderPlayers();
    input.focus();
  });

  // ---------- Partie ----------
  let game = null;

  function startGame() {
    const m = MODES[mode];
    game = {
      mode: m,
      deck: shuffle(m.cards.slice()),
      total: m.cards.length,
      drawn: 0,
      turn: 0,
      pending: [], // règles et rôles en cours : { at, type, html, endHtml }
      uses: Object.fromEntries(players.map((p) => [p, 0])),
      lastType: null,
      lastA: null,
    };
    $("#mode-chip").textContent = `${m.emoji} ${m.name}`;
    showScreen("game");
    next();
  }

  // Choisit des joueurs en équilibrant : ceux qui ont été le moins désignés passent en priorité.
  function pickPlayers(keys) {
    const pool = shuffle(players.slice()).sort((a, b) => game.uses[a] - game.uses[b]);
    // Évite que la même personne soit le joueur principal deux cartes de suite.
    if (pool.length > 2 && pool[0] === game.lastA) pool.push(pool.shift());
    const names = {};
    keys.forEach((k, i) => {
      names[k] = pool[i];
      game.uses[pool[i]]++;
    });
    if (names.A) game.lastA = names.A;
    return names;
  }

  // Pioche une carte, en évitant si possible deux cartes du même type à la suite.
  function drawCard() {
    const d = game.deck;
    for (let i = d.length - 1; i >= Math.max(0, d.length - 6); i--) {
      if (d[i][0] !== game.lastType) return d.splice(i, 1)[0];
    }
    return d.pop();
  }

  function next() {
    game.turn++;

    // Une règle ou un rôle arrive à expiration ? On l'annonce d'abord.
    let dueIndex = game.pending.findIndex((p) => p.at <= game.turn);
    if (dueIndex < 0 && !game.deck.length && game.pending.length) dueIndex = 0;
    if (dueIndex >= 0) {
      const p = game.pending.splice(dueIndex, 1)[0];
      render("fin", p.endHtml, `<s>${p.html}</s>`, p.type === "role" ? "Fin du rôle" : "Fin de la règle");
      return;
    }

    if (!game.deck.length) {
      showScreen("end");
      return;
    }

    const card = drawCard();
    const [type, text, endText, min, max] = card;
    game.drawn++;
    game.lastType = type;

    const names = pickPlayers(placeholdersOf(card));
    const html = fill(text, names);

    if (type === "regle" || type === "role") {
      game.pending.push({ at: game.turn + rand(min, max), type, html, endHtml: fill(endText, names) });
    }

    const hint = game.mode.hints[type] ? escapeHtml(game.mode.hints[type]) : "";
    render(type, html, hint);
  }

  function render(type, html, hintHtml, label) {
    const card = $("#card");
    card.dataset.type = type;
    $("#card-emoji").textContent = TYPES[type].emoji;
    $("#card-label").textContent = label || TYPES[type].label;
    $("#card-text").innerHTML = html;
    $("#card-hint").innerHTML = hintHtml || "";

    card.classList.remove("anim");
    void card.offsetWidth; // relance l'animation
    card.classList.add("anim");

    $("#progress-bar").style.width = `${(game.drawn / game.total) * 100}%`;
    const n = game.pending.length;
    $("#rules-btn").hidden = n === 0;
    $("#rules-count").textContent = n;
  }

  // Avance à la carte suivante (anti double-tap).
  let lastTap = 0;
  $("#card-zone").addEventListener("click", () => {
    const now = Date.now();
    if (now - lastTap < 350) return;
    lastTap = now;
    if (navigator.vibrate) navigator.vibrate(8);
    next();
  });

  $("#quit").addEventListener("click", () => {
    if (confirm("Quitter la partie en cours ?")) showScreen("home");
  });

  // ---------- Panneau des règles en cours ----------
  $("#rules-btn").addEventListener("click", () => {
    const list = $("#sheet-list");
    list.innerHTML = "";
    game.pending
      .slice()
      .sort((a, b) => a.at - b.at)
      .forEach((p) => {
        const li = document.createElement("li");
        li.style.setProperty("--c", `var(--c-${p.type})`);
        li.innerHTML = `${TYPES[p.type].emoji} ${p.html}`;
        list.append(li);
      });
    $("#sheet").hidden = false;
  });
  const closeSheet = () => { $("#sheet").hidden = true; };
  $("#sheet-close").addEventListener("click", closeSheet);
  $("#sheet").addEventListener("click", (e) => { if (e.target.id === "sheet") closeSheet(); });

  // ---------- Fin ----------
  $("#replay").addEventListener("click", startGame);
  $("#home-btn").addEventListener("click", () => showScreen("home"));
  $("#start").addEventListener("click", () => { if (players.length >= 2) startGame(); });

  renderPlayers();
  renderModes();

  // ---------- Hors ligne ----------
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();

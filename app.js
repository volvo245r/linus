"use strict";
/*
 * Multiplikationskollen – ren JS, inga beroenden.
 * Allt sparas i localStorage under nycklarna nedan.
 */

// ---- Regler (lätta att ändra) ----
const TABLES = 12;          // tabellerna 1–12
const FACTORS = 12;         // varje tabell går upp till ×12
const POINTS_RIGHT = 10;    // rätt svar
const POINTS_SKIP = -5;     // hoppa över
const POINTS_WRONG = 0;     // fel svar
const HARD_ROUND = 10;      // antal frågor i "Öva svåra"
const TOP_N = 10;           // antal rader per topplista

const KEY_SETTINGS = "mk.settings";
const KEY_SCORES = "mk.scores";
const KEY_STATS = "mk.stats";
const KEY_NAME = "mk.name";

// ---- Lagring ----
const load = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

let settings = Object.assign({ table: 7, answerMode: "input", timer: "0" }, load(KEY_SETTINGS, {}));
let stats = load(KEY_STATS, {});      // { "7x8": { seen, wrong, skipped } }
let scores = load(KEY_SCORES, []);    // [{ name, score, table, answerMode, timer, correct, total, date }]

// ---- Hjälpare ----
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rand = (n) => Math.random() * n | 0;
const tableName = (t) => (+t === 0 ? "Blandat" : `${t}:ans tabell`);
const factKey = (q) => `${q.a}x${q.b}`;

function show(name) {
  $$(".screen").forEach((s) => s.classList.toggle("active", s.id === `screen-${name}`));
  window.scrollTo(0, 0);
}

// ---- Svårighet ----
function difficulty(key) {
  const s = stats[key];
  if (!s || !s.seen) return 0;
  return (s.wrong + s.skipped) / s.seen;
}
function hardFacts() {
  return Object.keys(stats)
    .filter((k) => stats[k].wrong + stats[k].skipped > 0)
    .sort((x, y) => difficulty(y) - difficulty(x) || (stats[y].wrong + stats[y].skipped) - (stats[x].wrong + stats[x].skipped));
}
function record(q, result) {
  const k = factKey(q);
  const s = stats[k] || (stats[k] = { seen: 0, wrong: 0, skipped: 0 });
  s.seen++;
  if (result === "wrong") s.wrong++;
  if (result === "skip") s.skipped++;
  save(KEY_STATS, stats);
}

// ---- Frågor ----
function makeQ(a, b) { return { a, b, answer: a * b }; }

function testQuestions(table) {
  if (+table === 0) return Array.from({ length: FACTORS }, () => makeQ(1 + rand(TABLES), 1 + rand(FACTORS)));
  return shuffle(Array.from({ length: FACTORS }, (_, i) => makeQ(+table, i + 1)));
}

// Övning: slumpa, men ge svåra frågor större chans att komma.
function practiceQuestion(table, prev) {
  const pool = [];
  const tables = +table === 0 ? Array.from({ length: TABLES }, (_, i) => i + 1) : [+table];
  for (const a of tables) for (let b = 1; b <= FACTORS; b++) {
    const q = makeQ(a, b);
    if (prev && factKey(prev) === factKey(q)) continue;
    pool.push({ q, w: 1 + 4 * difficulty(factKey(q)) });
  }
  return weightedPick(pool);
}

function hardQuestions() {
  const keys = hardFacts().slice(0, 20);
  if (!keys.length) return [];
  const pool = keys.map((k) => { const [a, b] = k.split("x").map(Number); return { q: makeQ(a, b), w: 1 + difficulty(k) * 4 }; });
  const out = [];
  for (let i = 0; i < HARD_ROUND; i++) {
    const candidates = pool.filter((p) => !out.length || factKey(p.q) !== factKey(out[out.length - 1]) || pool.length === 1);
    out.push(weightedPick(candidates));
  }
  return out;
}

function weightedPick(pool) {
  let r = Math.random() * pool.reduce((s, p) => s + p.w, 0);
  for (const p of pool) { if ((r -= p.w) <= 0) return p.q; }
  return pool[pool.length - 1].q;
}

// Fyra alternativ: rätt svar + troliga felsvar (grannprodukter).
function choicesFor(q) {
  const { a, b, answer } = q;
  const cands = shuffle([a * (b + 1), a * (b - 1), (a + 1) * b, (a - 1) * b, answer + 1, answer - 1, answer + 10, answer - 10, answer + a, answer - b]);
  const set = new Set([answer]);
  for (const c of cands) { if (set.size >= 4) break; if (c > 0) set.add(c); }
  while (set.size < 4) set.add(answer + set.size * 2 + rand(5) + 1);
  return shuffle([...set]);
}

// ---- Spelets tillstånd ----
let game = null;
let timerId = null;
let busy = false;

function start(mode) {
  let queue = [];
  if (mode === "test") queue = testQuestions(settings.table);
  if (mode === "hard") {
    queue = hardQuestions();
    if (!queue.length) { $("#hard-hint").textContent = "Inga svåra frågor än – öva eller gör ett prov först!"; return; }
  }
  game = {
    mode, queue, index: 0, score: 0, correct: 0, wrong: 0, skipped: 0,
    misses: [], current: null, typed: "",
    timeLeft: mode === "test" ? +settings.timer : 0,
    table: settings.table, answerMode: settings.answerMode, timer: mode === "test" ? settings.timer : "0",
  };
  $("#quiz-label").textContent = mode === "test" ? `Prov – ${tableName(game.table)}` : mode === "hard" ? "Öva svåra" : `Öva – ${tableName(game.table)}`;
  $("#answer-input").hidden = game.answerMode !== "input";
  $("#answer-choice").hidden = game.answerMode !== "choice";
  $("#btn-skip").textContent = mode === "test" ? `Hoppa över (${POINTS_SKIP} p)` : "Hoppa över";
  show("quiz");
  startTimer();
  next();
}

function startTimer() {
  clearInterval(timerId);
  const el = $("#quiz-timer");
  if (!game.timeLeft) { el.textContent = ""; return; }
  const draw = () => {
    const m = Math.floor(game.timeLeft / 60), s = game.timeLeft % 60;
    el.textContent = `${m}:${String(s).padStart(2, "0")}`;
    el.classList.toggle("low", game.timeLeft <= 10);
  };
  draw();
  timerId = setInterval(() => {
    game.timeLeft--;
    draw();
    if (game.timeLeft <= 0) { clearInterval(timerId); finish(true); }
  }, 1000);
}

function next() {
  busy = false;
  const g = game;
  if (g.mode === "practice") {
    g.current = practiceQuestion(g.table, g.current);
  } else {
    if (g.index >= g.queue.length) return finish(false);
    g.current = g.queue[g.index];
  }
  g.index++;
  g.typed = "";
  g.startedAt = Date.now();
  $("#question").textContent = `${g.current.a} × ${g.current.b}`;
  $("#feedback").textContent = "";
  $("#feedback").className = "feedback";
  $("#typed").innerHTML = "&nbsp;";
  $("#quiz-progress").textContent = g.mode === "practice" ? `Fråga ${g.index}` : `${g.index} / ${g.queue.length}`;
  updateScore();
  if (g.answerMode === "choice") {
    const box = $("#answer-choice");
    box.innerHTML = "";
    for (const c of choicesFor(g.current)) {
      const btn = document.createElement("button");
      btn.textContent = c;
      btn.onclick = () => answer(c, btn);
      box.appendChild(btn);
    }
  }
}

function updateScore() {
  const g = game;
  $("#quiz-score").textContent = g.mode === "test" ? `${g.score} p` : `✓ ${g.correct}  ✗ ${g.wrong}`;
}

function answer(value, btn) {
  if (busy || !game) return;
  const g = game, q = g.current;
  if (value === "" || value == null) return;
  busy = true;
  const right = +value === q.answer;
  record(q, right ? "right" : "wrong");
  const fb = $("#feedback");
  if (right) {
    g.correct++;
    if (g.mode === "test") g.score += POINTS_RIGHT;
    fb.textContent = "Rätt! 🎉";
    fb.className = "feedback good";
  } else {
    g.wrong++;
    if (g.mode === "test") g.score += POINTS_WRONG;
    g.misses.push(q);
    fb.textContent = `Fel – ${q.a} × ${q.b} = ${q.answer}`;
    fb.className = "feedback bad";
  }
  if (btn) {
    btn.classList.add(right ? "right" : "wrong");
    if (!right) $$("#answer-choice button").forEach((b) => { if (+b.textContent === q.answer) b.classList.add("right"); });
  }
  updateScore();
  setTimeout(next, right ? 600 : 1600);
}

function skip() {
  if (busy || !game) return;
  busy = true;
  const g = game, q = g.current;
  record(q, "skip");
  g.skipped++;
  g.misses.push(q);
  if (g.mode === "test") g.score += POINTS_SKIP;
  const fb = $("#feedback");
  fb.textContent = `Överhoppad – ${q.a} × ${q.b} = ${q.answer}`;
  fb.className = "feedback bad";
  updateScore();
  setTimeout(next, 1200);
}

function finish(timeUp) {
  clearInterval(timerId);
  const g = game;
  if (!g) return;
  busy = true;
  let bonus = 0;
  if (g.mode === "test" && !timeUp && g.timeLeft > 0) bonus = g.timeLeft;  // 1 p per sekund kvar
  g.score = Math.max(0, g.score + bonus);

  $("#result-title").textContent = timeUp ? "Tiden är slut!" : g.mode === "test" ? "Provet är klart!" : "Bra övat!";
  const answered = g.correct + g.wrong + g.skipped;
  if (g.mode === "test") {
    $("#result-score").textContent = `${g.score} p`;
    $("#result-detail").textContent =
      `${g.correct} rätt, ${g.wrong} fel, ${g.skipped} överhoppade av ${g.queue.length}` + (bonus ? ` · tidsbonus +${bonus}` : "");
  } else {
    $("#result-score").textContent = `${g.correct} / ${answered}`;
    $("#result-detail").textContent = `${g.correct} rätt, ${g.wrong} fel, ${g.skipped} överhoppade`;
  }

  const form = $("#name-form");
  form.hidden = true;
  if (g.mode === "test" && g.score > 0 && qualifies(g)) {
    form.hidden = false;
    const best = topFor(g.table)[0];
    $("#new-high").textContent = !best || g.score > best.score ? "Nytt rekord! 🏆" : "Du kom in på topplistan!";
    $("#player-name").value = load(KEY_NAME, "");
    $("#btn-save-score").disabled = false;
  }

  const ul = $("#result-misses");
  ul.innerHTML = "";
  const uniq = [...new Map(g.misses.map((q) => [factKey(q), q])).values()];
  for (const q of uniq) {
    const li = document.createElement("li");
    li.innerHTML = `<span>${q.a} × ${q.b} = <b>${q.answer}</b></span><small>öva mer</small>`;
    ul.appendChild(li);
  }
  show("result");
}

// ---- Topplista ----
function topFor(table) {
  return scores.filter((s) => table === "all" || +s.table === +table).sort((a, b) => b.score - a.score).slice(0, TOP_N);
}
function qualifies(g) {
  const top = topFor(g.table);
  return top.length < TOP_N || g.score > top[top.length - 1].score;
}
function saveScore() {
  const g = game;
  const name = $("#player-name").value.trim() || "Anonym";
  save(KEY_NAME, name);
  scores.push({ name, score: g.score, table: +g.table, answerMode: g.answerMode, timer: +g.timer, correct: g.correct, total: g.queue.length, date: new Date().toISOString().slice(0, 10) });
  save(KEY_SCORES, scores);
  $("#btn-save-score").disabled = true;
  $("#new-high").textContent = "Sparat!";
  $("#score-filter").value = String(g.table);
  renderScores();
  show("scores");
}

function renderScores() {
  const filter = $("#score-filter").value;
  const ol = $("#score-list");
  ol.innerHTML = "";
  topFor(filter).forEach((s, i) => {
    const li = document.createElement("li");
    const extra = [filter === "all" ? tableName(s.table) : "", s.answerMode === "choice" ? "4 alt." : "skriv", s.timer ? `${s.timer} s` : "utan tid", s.date].filter(Boolean).join(" · ");
    li.innerHTML = `<span>${i + 1}. ${escapeHtml(s.name)} <small>${extra}</small></span><b>${s.score}</b>`;
    ol.appendChild(li);
  });

  const hl = $("#hard-list");
  hl.innerHTML = "";
  for (const k of hardFacts().slice(0, 10)) {
    const s = stats[k], [a, b] = k.split("x");
    const li = document.createElement("li");
    li.innerHTML = `<span>${a} × ${b} = <b>${a * b}</b></span><small>${s.wrong} fel, ${s.skipped} överhopp av ${s.seen}</small>`;
    hl.appendChild(li);
  }
}
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---- Startsida ----
function renderStart() {
  const grid = $("#table-grid");
  grid.innerHTML = "";
  for (let t = 1; t <= TABLES; t++) grid.appendChild(tableBtn(t, t));
  const mix = tableBtn(0, "Blandat");
  mix.style.gridColumn = "1 / -1";
  grid.appendChild(mix);
  $$(".seg").forEach((seg) => {
    const key = seg.dataset.setting;
    seg.querySelectorAll("button").forEach((b) => b.classList.toggle("selected", b.dataset.value === String(settings[key])));
  });
  const n = hardFacts().length;
  $("#hard-hint").textContent = n ? `${n} frågor du haft svårt för sparade.` : "";
}
function tableBtn(t, label) {
  const b = document.createElement("button");
  b.textContent = label;
  b.classList.toggle("selected", +settings.table === t);
  b.onclick = () => { settings.table = t; save(KEY_SETTINGS, settings); renderStart(); };
  return b;
}

function initScoreFilter() {
  const sel = $("#score-filter");
  sel.innerHTML = `<option value="all">Alla tabeller</option>` +
    Array.from({ length: TABLES }, (_, i) => `<option value="${i + 1}">${tableName(i + 1)}</option>`).join("") +
    `<option value="0">Blandat</option>`;
  sel.onchange = renderScores;
}

// ---- Händelser ----
$$(".seg").forEach((seg) => seg.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  settings[seg.dataset.setting] = b.dataset.value;
  save(KEY_SETTINGS, settings);
  renderStart();
}));

$("#btn-practice").onclick = () => start("practice");
$("#btn-test").onclick = () => start("test");
$("#btn-hard").onclick = () => start("hard");
$("#btn-scores").onclick = () => { renderScores(); show("scores"); };
$("#btn-skip").onclick = skip;
$("#btn-quit").onclick = () => {
  if (game && game.mode === "practice" && game.correct + game.wrong + game.skipped > 0) return finish(false);
  clearInterval(timerId); game = null; renderStart(); show("start");
};
$("#btn-again").onclick = () => start(game.mode);
$("#btn-home").onclick = () => { game = null; renderStart(); show("start"); };
$("#btn-save-score").onclick = saveScore;
$("#player-name").addEventListener("keydown", (e) => { if (e.key === "Enter") saveScore(); });
$$("[data-go]").forEach((b) => b.onclick = () => { renderStart(); show(b.dataset.go); });
$("#btn-reset").onclick = () => {
  if (!confirm("Radera topplista och statistik?")) return;
  scores = []; stats = {};
  save(KEY_SCORES, scores); save(KEY_STATS, stats);
  renderScores();
};

function typeKey(k) {
  if (!game || busy || game.answerMode !== "input") return;
  if (k === "ok") return answer(game.typed);
  if (k === "back") game.typed = game.typed.slice(0, -1);
  else if (game.typed.length < 3) game.typed += k;
  $("#typed").innerHTML = game.typed || "&nbsp;";
}
$(".keypad").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) typeKey(b.dataset.key);
});

// Tangentbord på dator
document.addEventListener("keydown", (e) => {
  if (!$("#screen-quiz").classList.contains("active") || !game) return;
  if (game.answerMode === "input") {
    if (/^[0-9]$/.test(e.key)) typeKey(e.key);
    else if (e.key === "Backspace") typeKey("back");
    else if (e.key === "Enter") typeKey("ok");
  } else if (/^[1-4]$/.test(e.key)) {
    $$("#answer-choice button")[+e.key - 1]?.click();
  }
});

initScoreFilter();
renderStart();

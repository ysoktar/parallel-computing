// Interactive Final Mock Exam runner: reuses mock-exam-model scoring with FINAL_QUESTIONS and a separate localStorage key.
import { h, highlightC } from "./lib/ui.js";
import { t, EN } from "./lib/i18n.js";
import { scoreAnswer, scoreSummary } from "./mock-exam-model.js";
import { FINAL_QUESTIONS, FINAL_EXAM_MINUTES } from "./final-mock-questions.js";
import { suggestedAnswerWidth } from "./mock-field-width.js";

const tr = (a, b) => t(a, b);
const root = document.getElementById("final-mock-exam");
const STORE = "parallel-computing-final-mock-v1";
const btn = (label, action, className = "") => {
  const el = h("button", { type: "button", class: "btn mock-action " + className }, label);
  el.addEventListener("click", action);
  return el;
};
const node = (tag, cls, ...children) => h(tag, { class: cls }, ...children);

function restore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORE) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch { return {}; }
}
const saved = restore();
const answers = (saved.answers && typeof saved.answers === "object") ? saved.answers : {};
let clock = Number.isFinite(saved.clock) && saved.clock >= 0 ? Math.min(FINAL_EXAM_MINUTES * 60, saved.clock) : FINAL_EXAM_MINUTES * 60;
let running = Boolean(saved.running), lastTick = Date.now();
if (running) clock = Math.max(0, clock - Math.floor((Date.now() - (Number(saved.lastTick) || Date.now())) / 1000));

function persist() {
  try { localStorage.setItem(STORE, JSON.stringify({ answers, clock, running, lastTick: Date.now() })); } catch {}
}
const safeEntry = (q) => {
  if (!answers[q.id] || typeof answers[q.id] !== "object") {
    answers[q.id] = { response: q.type === "essay" ? "" : {}, revealed: false, selfScore: null, solutionVisible: false };
  }
  return answers[q.id];
};

const cards = new Map();
function sumUI() {
  const progress = document.querySelector(".mock-progress");
  const s = scoreSummary(FINAL_QUESTIONS, answers);
  const checked = FINAL_QUESTIONS.filter((q) => answers[q.id]?.revealed).length;
  progress.textContent = tr("Kontrol edilen soru: ", "Checked questions: ") + checked + "/" + FINAL_QUESTIONS.length +
    "  •  " + tr("Puan: ", "Score: ") + (s.autoEarned + s.manualEarned).toFixed(2) + "/" + s.totalPossible +
    (s.unassessedPoints ? "  •  " + tr("Henüz değerlendirilmeyen: ", "Not yet assessed: ") + s.unassessedPoints : "");
  for (const [, render] of cards) render();
  persist();
}

function renderCodeBlanks(q, entry, rerender) {
  const wrap = node("div", "mock-code");
  q.code.split("\n").forEach((line, i) => {
    const row = node("div", "mock-code-line");
    row.append(node("span", "mock-ln", String(i + 1)));
    const text = node("span", "mock-code-text");
    const parts = line.split(/(\{\{[a-z0-9_]+\}\})/gi);
    for (const part of parts) {
      const m = part.match(/^\{\{([a-z0-9_]+)\}\}$/i);
      if (!m) { text.append(h("span", { innerHTML: highlightC(part) })); continue; }
      const slot = m[1];
      const inp = h("input", {
        type: "text",
        class: "mock-blank",
        value: entry.response[slot] || "",
        "aria-label": q.labels?.[slot] || slot,
        placeholder: q.labels?.[slot] || slot,
        size: Math.max(8, suggestedAnswerWidth(q.answers?.[slot] || [slot])),
      });
      inp.addEventListener("input", () => {
        entry.response[slot] = inp.value;
        entry.revealed = false;
        sumUI();
      });
      text.append(inp);
    }
    row.append(text);
    wrap.append(row);
  });
  return wrap;
}

if (root) {
  const bar = node("div", "mock-bar");
  const timeEl = node("span", "mock-clock");
  const progEl = node("span", "mock-progress");
  const fmt = (sec) => `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  const syncClock = () => { timeEl.textContent = tr("Kalan süre: ", "Time left: ") + fmt(clock); };
  syncClock();
  const toggleBtn = btn(running ? tr("Duraklat", "Pause") : tr("Başlat / sürdür", "Start / resume"), () => {
    running = !running;
    toggleBtn.textContent = running ? tr("Duraklat", "Pause") : tr("Başlat / sürdür", "Start / resume");
    persist();
  });
  const resetBtn = btn(tr("Sıfırla", "Reset"), () => {
    for (const k of Object.keys(answers)) delete answers[k];
    clock = FINAL_EXAM_MINUTES * 60;
    running = false;
    toggleBtn.textContent = tr("Başlat / sürdür", "Start / resume");
    syncClock();
    sumUI();
    for (const q of FINAL_QUESTIONS) {
      const sec = document.getElementById("question-" + q.id);
      if (sec) sec.querySelectorAll("input,textarea").forEach((el) => { el.value = ""; });
    }
  });
  setInterval(() => {
    if (!running || clock <= 0) return;
    clock = Math.max(0, clock - 1);
    syncClock();
    persist();
  }, 1000);
  bar.append(timeEl, toggleBtn, resetBtn, progEl);
  root.before(bar);

  for (const [idx, q] of FINAL_QUESTIONS.entries()) {
    const entry = safeEntry(q);
    const sec = document.getElementById("question-" + q.id) || node("section", "mock-card", "");
    sec.className = "mock-card";
    sec.id = "question-" + q.id;
    sec.replaceChildren();
    const head = node("div", "mock-head",
      node("span", "mock-num", `Q${idx + 1} · ${q.topic}`),
      node("h3", "", EN ? q.title_en : q.title),
      node("span", "mock-pts", `${q.points} ${tr("puan", "pts")} · ~${q.minutes} ${tr("dk", "min")}`));
    const prompt = node("p", "mock-prompt", EN ? q.prompt_en : q.prompt);
    const body = q.type === "essay"
      ? (() => {
          const ta = h("textarea", {
            class: "mock-essay",
            rows: 6,
            placeholder: EN ? q.placeholder_en : q.placeholder,
          });
          ta.value = entry.response || "";
          ta.addEventListener("input", () => { entry.response = ta.value; persist(); });
          return ta;
        })()
      : renderCodeBlanks(q, entry, () => sumUI());

    const feedback = node("div", "mock-feedback");
    const hintBox = node("div", "mock-hint", EN ? q.hint_en : q.hint);
    hintBox.hidden = true;
    const solBox = node("div", "mock-solution");
    solBox.hidden = !entry.solutionVisible;

    const renderStatus = () => {
      feedback.replaceChildren();
      solBox.replaceChildren(
        node("p", "", node("strong", "", tr("Örnek çözüm: ", "Model solution: ")), EN ? q.solution_en : q.solution),
        node("p", "", node("strong", "", tr("Değerlendirme ölçütü: ", "Rubric: ")), EN ? q.rubric_en : q.rubric),
      );
      solBox.hidden = !entry.solutionVisible;
      if (!entry.revealed) return;
      const res = scoreAnswer(q, entry.response);
      if (res.manual) {
        const row = node("div", "mock-self");
        row.append(node("span", "", tr("Öz değerlendirme puanın (0–" + q.points + "): ", "Self-assessed score (0–" + q.points + "): ")));
        const numIn = h("input", { type: "number", min: 0, max: q.points, step: 1, value: entry.selfScore ?? "" });
        numIn.addEventListener("input", () => {
          const v = Number(numIn.value);
          entry.selfScore = Number.isFinite(v) ? Math.max(0, Math.min(q.points, v)) : null;
          sumUI();
        });
        row.append(numIn);
        feedback.append(row);
      } else {
        const okCount = res.checks.filter((c) => c.correct).length;
        const p = node("p", res.correct ? "good" : "bad",
          `${tr("Sonuç", "Result")}: ${okCount}/${res.checks.length} (${res.earned}/${res.max} ${tr("puan", "pts")})`);
        const ul = node("ul", "mock-checks");
        for (const c of res.checks) {
          ul.append(node("li", c.correct ? "good" : "bad",
            `${q.labels?.[c.slot] || c.slot}: ${c.correct ? "✓" : `✗ (${tr("beklenen", "expected")}: ${c.answer})`}`));
        }
        feedback.append(p, ul);
      }
    };
    cards.set(q.id, renderStatus);

    const actions = node("div", "mock-actions",
      btn(tr("Cevabı kontrol et", "Check answer"), () => { entry.revealed = true; sumUI(); }),
      btn(tr("İpucu", "Hint"), () => { hintBox.hidden = !hintBox.hidden; }),
      btn(tr("Örnek çözümü göster/gizle", "Toggle model solution"), () => {
        entry.solutionVisible = !entry.solutionVisible;
        if (q.type === "essay") entry.revealed = true;
        sumUI();
      }));

    sec.append(head, prompt, body, actions, feedback, hintBox, solBox);
    if (!sec.parentElement) root.append(sec);
  }
  sumUI();
}

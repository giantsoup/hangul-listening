"use strict";
const $ = (id) => document.getElementById(id);
const key = "hangul-listening-v1";
const criteria = ["naturalness", "clarity", "practice"];
const labels = ["More natural", "Clearer", "Preferred for practice"];
const names = ["Human", "Course", "Tie"];
const el = (tag, t, cls) => {
  const v = document.createElement(tag);
  v.textContent = t;
  if (cls) v.className = cls;
  return v;
};
function fresh() {
  const flip = Math.random() < 0.5 ? 1 : 0;
  const sides = bank.map((_, i) => (i + flip) % 2);
  for (let i = sides.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [sides[i], sides[j]] = [sides[j], sides[i]];
  }
  return {
    index: 0,
    rows: sides.map((first) => ({
      order: [first, 1 - first],
      plays: [0, 0],
      picks: [null, null, null],
      note: "",
    })),
  };
}
function restore() {
  try {
    const s = JSON.parse(localStorage.getItem(key));
    if (
      s?.rows?.length === bank.length &&
      Number.isInteger(s.index) &&
      s.index >= 0 &&
      s.index <= bank.length
    )
      return s;
  } catch {}
  return fresh();
}
let state = restore(),
  current = null;
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
    $("saved").textContent = "Saved on this device";
  } catch {
    $("saved").textContent = "Storage unavailable · export before closing";
  }
}
const complete = (r) =>
  r.plays.every(Boolean) && r.picks.every((p) => p !== null);
const source = (i, n) =>
  n === 0 ? bank[i].author : "Supertonic 3 · " + bank[i].voice;
const audioPath = (i, n) => "audio/" + i + "-" + n + ".mp3";
function stop() {
  if (!current) return;
  const old = current;
  current = null;
  if (old.audio) {
    old.audio.pause();
    old.audio.removeAttribute("src");
    old.audio.load();
  } else speechSynthesis.cancel();
  old.button.classList.remove("playing");
  if (old.button.classList.contains("sample"))
    old.button.querySelector(".disc").textContent = "▶";
}
function msg(id, text) {
  $(id).textContent = text;
  $(id).classList.add("warn");
}
function play(i, n, button, blind) {
  const same = current?.button === button;
  stop();
  if (same) return;
  const a = new Audio(audioPath(i, n));
  current = { button, audio: a };
  button.classList.add("playing");
  if (blind) button.querySelector(".disc").textContent = "Ⅱ";
  const error = () => {
    if (current?.audio !== a) return;
    stop();
    msg(
      blind ? "help" : "playerror",
      "Playback failed. Check your connection and tap the voice again.",
    );
  };
  a.onerror = error;
  a.onended = () => {
    if (current?.audio !== a) return;
    stop();
    if (blind) {
      state.rows[i].plays[n]++;
      save();
      update();
    }
  };
  a.play().catch(error);
}
function update() {
  const r = state.rows[state.index],
    heard = r.plays.every(Boolean);
  $("help").classList.remove("warn");
  $("help").textContent = heard
    ? "Choose A, B or Tie for each question. Replay either voice anytime."
    : "Listen to both clips all the way through to unlock the ratings.";
  document.querySelectorAll(".sample").forEach((b, k) => {
    const done = r.plays[r.order[k]] > 0;
    b.classList.toggle("heard", done);
    b.querySelector(".label").textContent =
      (done ? "Replay " : "Play ") + (k ? "B" : "A") + (done ? "  ✓" : "");
  });
  document.querySelectorAll(".choices").forEach((group, j) => {
    [...group.children].forEach((b, k) => {
      b.disabled = !heard;
      b.setAttribute("aria-pressed", r.picks[j] === k + "");
    });
  });
  $("next").disabled = !complete(r);
  document.querySelector("#partial .export").disabled = !state.rows.some((x) =>
    x.plays.some(Boolean),
  );
}
function show() {
  stop();
  const i = state.index,
    r = state.rows[i],
    item = bank[i];
  $("filemsg").textContent = "";
  $("trial").hidden = $("partial").hidden = !r;
  $("results").hidden = !!r;
  save();
  window.scrollTo(0, 0);
  if (!r) {
    results();
    return;
  }
  $("step").textContent = "Round " + (i + 1) + " / " + bank.length;
  $("track").replaceChildren(
    ...state.rows.map((v, j) =>
      el("i", "", j === i ? "current" : complete(v) ? "done" : ""),
    ),
  );
  $("word").textContent = item.words.join(" · ");
  $("meaning").textContent = item.gloss.join(" · ");
  const multi = item.words.length > 1;
  $("hint").textContent = multi
    ? "Listen for the change in the first consonant of each word."
    : "The same word in two voices. Letters are shuffled each round.";
  $("samples").replaceChildren(
    ...r.order.map((n, k) => {
      const b = el("button", "", "sample"),
        group = el("span", ""),
        disc = el("span", "▶", "disc");
      disc.setAttribute("aria-hidden", "true");
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 256 56");
      svg.setAttribute("preserveAspectRatio", "none");
      svg.setAttribute("aria-hidden", "true");
      const wave = item.wave[n],
        peak = Math.max(...wave);
      for (let j = 0; j < wave.length; j++) {
        const line = document.createElementNS(svg.namespaceURI, "path"),
          h = Math.max(1, (wave[j] * 25) / peak);
        line.setAttribute(
          "d",
          "M" + (2 + 4 * j) + " " + (28 - h) + "v" + 2 * h,
        );
        line.setAttribute("stroke", "currentColor");
        line.setAttribute("stroke-width", 2.3);
        line.setAttribute("stroke-linecap", "round");
        svg.append(line);
      }
      b.setAttribute("aria-label", "Play voice " + (k ? "B" : "A"));
      group.append(el("span", "", "label"), svg);
      b.append(disc, group);
      b.onclick = () => play(i, n, b, true);
      return b;
    }),
  );
  $("questions").replaceChildren(
    ...[
      "Which sounds more natural?",
      multi
        ? "Which makes the sounds easier to tell apart?"
        : "Which pronunciation is clearer?",
      "Which would you practice with?",
    ].map((title, j) => {
      const row = el("div", "", "question"),
        opts = el("div", "", "choices");
      opts.setAttribute("role", "group");
      opts.setAttribute("aria-label", title);
      for (const [k, label] of ["A", "B", "Tie"].entries()) {
        const b = el("button", label);
        b.onclick = () => {
          r.picks[j] = String(k);
          save();
          update();
        };
        opts.append(b);
      }
      row.append(el("strong", title), opts);
      return row;
    }),
  );
  $("note").value = r.note;
  $("memo").open = !!r.note;
  $("back").disabled = !i;
  $("next").textContent =
    i === bank.length - 1 ? "Reveal voices →" : "Next round →";
  update();
}
$("note").oninput = () => {
  state.rows[state.index].note = $("note").value;
  save();
};
$("back").onclick = () => {
  if (state.index > 0) {
    state.index--;
    show();
  }
};
$("next").onclick = () => {
  if (complete(state.rows[state.index])) {
    state.index++;
    show();
  }
};
$("reset").onclick = () => {
  if (
    confirm(
      "Clear your ratings on this device and shuffle a new test? Save your export first.",
    )
  ) {
    state = fresh();
    show();
  }
};
function pick(r, j) {
  const k = r.picks[j];
  return k === null ? null : names[k === "2" ? 2 : r.order[Number(k)]];
}
function report() {
  return {
    test: "hangul-listening-v1",
    finished: !state.rows[state.index],
    trials: state.rows.flatMap((r, i) =>
      r.plays.some(Boolean)
        ? [
            {
              round: i + 1,
              words: bank[i].words,
              complete: complete(r),
              samples: r.order.map((n, k) => ({
                letter: k ? "B" : "A",
                type: names[n],
                source: source(i, n),
                completedPlays: r.plays[n],
              })),
              ratings: Object.fromEntries(
                criteria.map((c, j) => [c, pick(r, j)]),
              ),
              note: r.note,
            },
          ]
        : [],
    ),
  };
}
function file() {
  return new File(
    [JSON.stringify(report(), null, 2)],
    "hangul-listening-" + Date.now() + ".json",
    { type: "application/json" },
  );
}
document.querySelectorAll(".export").forEach(
  (b) =>
    (b.onclick = () => {
      const f = file(),
        a = el("a", "");
      a.href = URL.createObjectURL(f);
      a.download = f.name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $("filemsg").textContent = "Check Files for " + f.name;
    }),
);
const share = document.querySelector(".share");
try {
  share.hidden = !navigator.canShare?.({ files: [file()] });
} catch {}
share.onclick = async () => {
  try {
    await navigator.share({ files: [file()] });
  } catch (e) {
    if (e.name !== "AbortError") msg("filemsg", "Use Export JSON instead.");
  }
};
function localVoice() {
  return window.speechSynthesis
    ?.getVoices()
    .find((v) => v.localService && /^ko(-|_|$)/i.test(v.lang));
}
function device(i, b, v) {
  stop();
  $("playerror").textContent = "";
  const u = new SpeechSynthesisUtterance(bank[i].words.join(". "));
  u.voice = v;
  u.lang = v.lang;
  current = { button: b, utterance: u };
  b.classList.add("playing");
  u.onend = u.onerror = (e) => {
    if (current?.utterance !== u) return;
    current = null;
    b.classList.remove("playing");
    if (e.type === "error")
      msg(
        "playerror",
        "Device voice unavailable. The recorded samples still work.",
      );
  };
  speechSynthesis.speak(u);
}
function reveal() {
  if ($("results").hidden) return;
  const v = localVoice();
  $("deviceinfo").textContent = v
    ? "Tap a voice to replay. Your local Korean voice (" +
      v.name +
      ") is also available for an unscored comparison."
    : "Tap a voice to replay. No local Korean device voice was detected for the optional extra comparison.";
  $("reveal").replaceChildren(
    ...state.rows.map((r, i) => {
      const line = el("div", "", "row"),
        list = el("div", "");
      for (const [k, n] of r.order.entries()) {
        const b = el(
          "button",
          "▷ " +
            (k ? "B" : "A") +
            " · " +
            (n ? "Course " + bank[i].voice : "Human"),
        );
        b.onclick = () => play(i, n, b, false);
        list.append(b);
      }
      if (v) {
        const b = el("button", "▷ Device");
        b.onclick = () => device(i, b, v);
        list.append(b);
      }
      const title = el("b", bank[i].words.join(" · "));
      title.lang = "ko";
      line.append(title, list);
      return line;
    }),
  );
}
function results() {
  $("totals").replaceChildren(
    ...labels.map((label, j) => {
      const row = el("div", "", "line");
      row.append(
        el("b", label),
        el(
          "span",
          names
            .map(
              (n) =>
                n + " " + state.rows.filter((r) => pick(r, j) === n).length,
            )
            .join("   ·   "),
        ),
      );
      return row;
    }),
  );
  reveal();
}
window.speechSynthesis?.addEventListener?.("voiceschanged", reveal);
window.addEventListener("pagehide", stop);
for (const author of new Set(bank.map((t) => t.author))) {
  const line = el("div", author + " · ");
  for (const word of new Set(
    bank.filter((t) => t.author === author).flatMap((t) => t.words),
  )) {
    const link = el("a", "Ko-" + word + ".ogg");
    link.href =
      "https://commons.wikimedia.org/wiki/File:Ko-" +
      encodeURIComponent(word) +
      ".ogg";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    line.append(link);
  }
  $("credits").append(line);
}
show();

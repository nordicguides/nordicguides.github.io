(function () {
  "use strict";

  var WORD_LEN = 5;
  var RESULT_LIMIT = 80;
  var DEBOUNCE_MS = 200;
  var allWords = window.DA_WORDS || [];
  var WORD_COUNT = allWords.length;
  var timer = 0;
  var form = document.getElementById("finder");
  var statusEl = document.getElementById("status");
  var resultsEl = document.getElementById("results");
  var hasEl = document.getElementById("has");
  var notEl = document.getElementById("not");
  var slotEls = [
    document.getElementById("g0"),
    document.getElementById("g1"),
    document.getElementById("g2"),
    document.getElementById("g3"),
    document.getElementById("g4")
  ];

  function isLetter(ch) {
    return ch.length === 1 && ch >= "a" && ch <= "z" || ch === "æ" || ch === "ø" || ch === "å";
  }

  function normalizeChar(ch) {
    if (!ch) return "";
    ch = ch.toLowerCase();
    return isLetter(ch) ? ch : "";
  }

  function lettersOf(str) {
    var out = [];
    str = (str || "").toLowerCase();
    for (var i = 0; i < str.length; i++) {
      var ch = str[i];
      if (isLetter(ch)) out.push(ch);
    }
    return out;
  }

  function readState() {
    var greens = ["", "", "", "", ""];
    var i;
    for (i = 0; i < WORD_LEN; i++) greens[i] = normalizeChar(slotEls[i].value);
    return {
      greens: greens,
      present: lettersOf(hasEl.value),
      absent: lettersOf(notEl.value)
    };
  }

  function isEmpty(state) {
    var i;
    for (i = 0; i < WORD_LEN; i++) if (state.greens[i]) return false;
    return state.present.length === 0 && state.absent.length === 0;
  }

  function filterWords(state) {
    var greens = state.greens;
    var present = state.present;
    var absent = state.absent;
    var need = Object.create(null);
    var exact = Object.create(null);
    var i, ch, w, ok, j, counts, c;

    for (i = 0; i < WORD_LEN; i++) {
      ch = greens[i];
      if (ch) need[ch] = (need[ch] || 0) + 1;
    }
    for (i = 0; i < present.length; i++) {
      ch = present[i];
      need[ch] = (need[ch] || 0) + 1;
    }
    for (i = 0; i < absent.length; i++) {
      ch = absent[i];
      if (exact[ch] === undefined) exact[ch] = need[ch] || 0;
    }

    var hits = [];
    for (i = 0; i < allWords.length; i++) {
      w = allWords[i];
      ok = true;
      for (j = 0; j < WORD_LEN; j++) {
        if (greens[j] && w[j] !== greens[j]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      counts = Object.create(null);
      for (j = 0; j < WORD_LEN; j++) {
        c = w[j];
        counts[c] = (counts[c] || 0) + 1;
      }
      for (ch in need) {
        if ((counts[ch] || 0) < need[ch]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      for (ch in exact) {
        if ((counts[ch] || 0) !== exact[ch]) {
          ok = false;
          break;
        }
      }
      if (ok) hits.push(w);
    }
    return hits;
  }

  function render(hits, emptyQuery) {
    if (emptyQuery) {
      statusEl.textContent = "Indtast et par bogstaver for at filtrere " + WORD_COUNT.toLocaleString("da-DK") + " danske 5-bogstavsord.";
      resultsEl.textContent = "";
      return;
    }
    var total = hits.length;
    statusEl.textContent = total.toLocaleString("da-DK") + " mulige ord" + (total === 0 ? " – prøv at justere filtrene." : ".");
    var show = total > RESULT_LIMIT ? RESULT_LIMIT : total;
    var frag = document.createDocumentFragment();
    var i, el, extra;
    for (i = 0; i < show; i++) {
      el = document.createElement("span");
      el.className = "hit";
      el.textContent = hits[i];
      frag.appendChild(el);
    }
    if (total > show) {
      extra = document.createElement("span");
      extra.className = "hit";
      extra.textContent = "+" + (total - show);
      frag.appendChild(extra);
    }
    resultsEl.replaceChildren(frag);
  }

  function runFilter() {
    var state = readState();
    if (isEmpty(state)) {
      render([], true);
      return;
    }
    render(filterWords(state), false);
  }

  function scheduleFilter() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = 0;
      runFilter();
    }, DEBOUNCE_MS);
  }

  function keepSingleLetter(input) {
    var letters = lettersOf(input.value);
    var next = letters.length ? letters[letters.length - 1] : "";
    if (input.value !== next) input.value = next;
  }

  form.addEventListener("input", function (ev) {
    var target = ev.target;
    if (target && target.id && target.id.charAt(0) === "g") {
      keepSingleLetter(target);
    }
    scheduleFilter();
  });

  form.addEventListener("keydown", function (ev) {
    var target = ev.target;
    if (!target || !target.id || target.id.charAt(0) !== "g") return;
    var idx = target.id.charCodeAt(1) - 48;
    if (ev.key === "Backspace" && !target.value && idx > 0) {
      ev.preventDefault();
      slotEls[idx - 1].value = "";
      slotEls[idx - 1].focus();
      scheduleFilter();
      return;
    }
    if (ev.key === "ArrowLeft" && idx > 0) {
      ev.preventDefault();
      slotEls[idx - 1].focus();
      return;
    }
    if (ev.key === "ArrowRight" && idx < WORD_LEN - 1) {
      ev.preventDefault();
      slotEls[idx + 1].focus();
    }
  });

  form.addEventListener("keyup", function (ev) {
    var target = ev.target;
    if (!target || !target.id || target.id.charAt(0) !== "g") return;
    if (!normalizeChar(ev.key) && ev.key.length !== 1) return;
    if (!target.value) return;
    var idx = target.id.charCodeAt(1) - 48;
    if (idx < WORD_LEN - 1) slotEls[idx + 1].focus();
  });

  form.addEventListener("reset", function () {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    setTimeout(function () {
      runFilter();
      slotEls[0].focus();
    }, 0);
  });

  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    runFilter();
  });

  runFilter();
})();

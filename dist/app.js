"use strict";

const $ = selector => document.querySelector(selector);
const home = $("#home");
const game = $("#game");
const bank = $("#word-bank");
const bankButton = $("#bank-button");
const storageKey = "food-club-unit-4-v1";
const alphabet = "abcdefghijklmnopqrstuvwxyz";
const spellingTypes = ["spell", "listen"];
const writingTypes = [...spellingTypes, "reply", "own"];
const icons = {
  picture: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9" r="1.5"/><path d="m3 17 5-4 3 2 4-5 6 6"/>',
  mix: '<path d="M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c1.2 0 2.2-1 3.2-2.5m4.5-7.5c.8-1.3 1.5-2 2.3-2h5m-4-4 4 4-4 4"/>',
  guess: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4M9 10a1.5 1.5 0 1 1 2.5 1.1c-.6.5-1 .9-1 1.6m0 1.5h.02"/>',
  spell: '<path d="m14 5 5 5M4 20l5-.8L20 8l-4-4L4.8 15 4 20Z"/>',
  listen: '<path d="M3 9h4l5-4v14l-5-4H3V9Zm12.5-.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6"/>',
  taste: '<path d="M3 11h18a9 9 0 0 1-18 0Zm6 8.6V21h6v-1.4M8 3c-1.8 1.9 1.6 2.9 0 5m5-5c-1.8 1.9 1.6 2.9 0 5m5-5c-1.8 1.9 1.6 2.9 0 5"/>',
  meal: '<path d="M20 5H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3v4l5-4h8a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2ZM7 10h10M7 13h7"/>',
};

let saved = readProgress();
let activeMode = null;
let round = null;

function readProgress() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (value && Number.isInteger(value.stars) && value.rounds) return value;
  } catch {
    // This browser may disable storage for local files.
  }
  return { stars: 0, rounds: {} };
}

function saveProgress() {
  $("#stars").textContent = saved.stars;
  try {
    localStorage.setItem(storageKey, JSON.stringify(saved));
  } catch {
    // Keep the game playable for this visit without storage.
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
}

function icon(mode) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[mode]}</svg>`;
}

function foodImage(word) {
  return `<img class="food-art" src="assets/${foods[word].image}.webp" alt="" draggable="false">`;
}

function modeFor(type) {
  if (type === "odd") return "taste";
  return modes[type] ? type : "meal";
}

function renderHome(moveFocus) {
  $("#word-audio")?.pause();
  activeMode = null;
  round = null;
  game.hidden = true;
  home.hidden = false;
  bankButton.hidden = false;
  const mixed = saved.rounds.mixed;
  $("#mixed-label").textContent = mixed ? "Continue mixed test" : "Start mixed test";
  $("#mixed-count").textContent = mixed
    ? `Question ${mixed.index + 1} of ${mixed.questions.length}`
    : `${modes.mixed.count} questions`;
  $("#modes").innerHTML = Object.entries(modes).filter(([id]) => id !== "mixed").map(([id, mode]) => {
    const progress = saved.rounds[id];
    return `<button class="mode-card theme-${mode.color}" type="button" data-mode="${id}">
      <span class="mode-top"><span class="mode-icon">${icon(id)}</span><span class="mode-count">${progress ? `Resume ${progress.index + 1}/${progress.questions.length}` : `${mode.count} questions`}</span></span>
      <span class="mode-name">${mode.name}</span>
      <span class="mode-description">${mode.description}</span>
    </button>`;
  }).join("");
  if (moveFocus) focusTop($("#home-title"));
}

function focusTop(heading) {
  window.scrollTo(0, 0);
  heading.focus({ preventScroll: true });
}

function newDraft() {
  return { picked: null, typed: "", tiles: [], guessed: [], assisted: false, hint: false, hadWrongAnswer: false, result: null };
}

function startRound(mode) {
  activeMode = mode;
  round = saved.rounds[mode] ?? { questions: makeRound(mode), index: 0, results: [], draft: newDraft() };
  saved.rounds[mode] = round;
  saveProgress();
  home.hidden = true;
  game.hidden = false;
  renderQuestion();
}

function question() {
  return round.questions[round.index];
}

function directions(q) {
  const vocabulary = vocabularyClues[q.word];
  switch (q.type) {
    case "picture": return ["What food is this?", "Tap the right word."];
    case "mix": return ["Put the letters in order", "Tap a letter to move it. Tap it again to take it back."];
    case "guess": return [`Guess the ${vocabulary?.category ?? "food"} word`, "Tap letters or type them on your keyboard."];
    case "spell": return [`Write the ${vocabulary?.category ?? "food"} word`, vocabulary ? "Read the clue. Type the word in English." : "Look at the picture. Type the word in English."];
    case "listen": return ["Listen, then spell it", "Tap Play word. Listen carefully, then type what you hear."];
    case "taste": return ["How does it taste?", "Think of the taste from your book."];
    case "odd": return [`Which food is not ${q.taste}?`, "Tap the food with a different taste."];
    case "meal":
    case "reply": return [`What food does ${q.person} like for ${q.meal}?`, q.type === "reply" ? "Type a sentence that starts with He likes or She likes." : "Tap the answer that matches the meal."];
    case "ask": return [`Ask about ${q.person}’s ${q.meal}`, "Put the words in order to make a question."];
    case "preference": return ["Do you like burgers?", "Pretend you are Mia. Pick your answer."];
    case "own": return [`What food do you like for ${q.meal}?`, "Choose a food you like. Write a whole sentence about it."];
  }
}

function renderQuestion() {
  $("#word-audio")?.pause();
  const q = question();
  bankButton.hidden = q.type === "listen";
  const mode = modeFor(q.type);
  const [title, directionsText] = directions(q);
  const note = ["meal", "reply", "ask", "preference"].includes(q.type);
  const clue = q.type === "listen" ? audioClue(q) : note ? mealNote(q) : q.word ? wordClue(q.word) : "";
  game.innerHTML = `
    <div class="game-top">
      <button type="button" class="button button-outline" data-action="home">All games</button>
      <div class="game-progress">
        <label class="progress-label" for="round-progress">Question ${round.index + 1} of ${round.questions.length}</label>
        <progress id="round-progress" aria-label="Questions finished" value="${round.index + Number(Boolean(round.draft.result))}" max="${round.questions.length}"></progress>
      </div>
    </div>
    <article class="game-card">
      <span class="game-kicker theme-${modes[mode].color}">${icon(mode)} ${modes[mode].name}</span>
      <h1 id="game-title" tabindex="-1">${title}</h1>
      <p class="game-helper">${directionsText}</p>
      ${clue}
      <form id="answer-form" novalidate>
        <div class="answer-area" id="answer-area"></div>
        <p id="feedback" class="feedback" role="status" aria-atomic="true"></p>
        <p id="hint-box" class="hint-box" role="status" aria-atomic="true"></p>
        <div class="game-actions" id="game-actions"></div>
      </form>
    </article>`;
  updateAnswer();
  if (round.draft.result) {
    setFeedback(round.draft.result.message, round.draft.result.correct ? "good" : "info");
  }
  focusTop($("#game-title"));
}

function wordClue(word) {
  const vocabulary = vocabularyClues[word];
  if (vocabulary) {
    return `<figure class="vocabulary-clue">
      <div class="food-clue">${foodImage(vocabulary.example)}</div>
      <figcaption>${vocabulary.clue}</figcaption>
    </figure>`;
  }
  return `<div class="food-clue" role="img" aria-label="${escapeHtml(foods[word].clue)}">${foodImage(word)}</div>`;
}

function audioClue(q) {
  const file = foods[q.word]?.image ?? q.word;
  return `<div class="audio-clue theme-mint">
    <audio id="word-audio" preload="auto" src="assets/audio/${file}.wav"></audio>
    <button type="button" class="button audio-button" data-action="play-word">${icon("listen")} Play word</button>
    <p id="audio-status" role="status"></p>
  </div>`;
}

function playWord() {
  const clip = $("#word-audio");
  const status = $("#audio-status");
  status.textContent = "";
  clip.currentTime = 0;
  clip.play().catch(error => {
    if (error.name !== "AbortError" && clip.isConnected && !game.hidden) {
      status.textContent = "The sound didn’t play. Tap Play word to try again.";
    }
  });
}

function mealNote(q) {
  const text = q.type === "preference"
    ? `${q.person} doesn’t like ${q.word}.`
    : `${q.person}’s ${q.meal} · ${q.word}`;
  return `<div class="meal-note">${foodImage(q.word)}<span>${text}</span></div>`;
}

function optionsMarkup(q, draft, locked) {
  return `<div class="options" aria-label="Answers" role="group">${q.options.map((option, id) => {
    const selected = id === draft.picked;
    const correct = option === (q.choice ?? q.answer);
    const feedbackClass = locked && correct ? " is-correct" : selected && draft.badChoice === id ? " is-wrong" : "";
    return `<button type="button" class="option${feedbackClass}" data-action="pick" data-id="${id}"
      aria-pressed="${selected}" ${locked ? "disabled" : ""}>${escapeHtml(option)}</button>`;
  }).join("")}</div>`;
}

function tileMarkup(q, draft, locked) {
  const letterPuzzle = q.type === "mix";
  const tileClass = letterPuzzle ? "tile" : "tile word-tile";
  const tokens = q.tiles;
  const chosen = draft.tiles;
  const tileButton = (id, used) => `<button type="button" class="${tileClass}${!used && chosen.includes(id) ? " is-used" : ""}"
    data-action="${used ? "take-out" : "put-in"}" data-id="${id}"
    aria-label="${used ? "Remove " : "Add "}${escapeHtml(tokens[id])}" ${locked ? "disabled" : ""}>${escapeHtml(tokens[id])}</button>`;
  const display = letterPuzzle ? [...q.word].map((letter, index) => {
    if (letter === " ") return '<span class="tile-gap" aria-hidden="true"></span>';
    const slot = index - (q.word.slice(0, index).match(/ /g)?.length ?? 0);
    return slot < chosen.length ? tileButton(chosen[slot], true) : '<span class="tile-slot" aria-hidden="true"></span>';
  }) : chosen.map(id => tileButton(id, true));
  return `<div class="tile-answer" role="group" aria-label="Your ${letterPuzzle ? "letters" : "question"}">
    ${display.length ? display.join("") : '<span class="empty-line">Your words go here.</span>'}
    </div><div class="tile-pool" role="group" aria-label="${letterPuzzle ? "Letters" : "Words"} to choose from">
    ${tokens.map((_, id) => tileButton(id, false)).join("")}</div>`;
}

function misses(q, draft) {
  return draft.guessed.filter(letter => !q.word.includes(letter)).length;
}

function guessMarkup(q, draft, locked) {
  const groups = q.word.split(" ").map(word => {
    const letters = [...word].map(letter => {
      const shown = locked || draft.guessed.includes(letter);
      return `<span class="guess-slot" aria-label="${shown ? letter : "blank"}">${shown ? letter : "&nbsp;"}</span>`;
    }).join("");
    return `<span class="guess-group">${letters}</span>`;
  }).join("");
  const letters = [...alphabet].map(letter => {
    const used = draft.guessed.includes(letter);
    const klass = !used ? "" : q.word.includes(letter) ? " is-right" : " is-wrong";
    return `<button type="button" class="letter${klass}" data-action="guess" data-id="${letter}" ${locked || used ? "disabled" : ""}>${letter}</button>`;
  }).join("");
  const left = 6 - misses(q, draft);
  return `<div class="guess-word" role="group" aria-label="Letters you found">${groups}</div>
    ${locked ? "" : `<p class="guess-count">${left} ${left === 1 ? "miss" : "misses"} left</p>
    <div class="letter-bank" role="group" aria-label="Guess a letter">${letters}</div>`}`;
}

function writingMarkup(q, draft, locked) {
  const singleWord = spellingTypes.includes(q.type);
  const attributes = `id="writing" class="answer-field${singleWord ? "" : " sentence-field"}" spellcheck="false"
    autocomplete="off" autocorrect="off" autocapitalize="off" aria-describedby="hint-box"
    placeholder="${singleWord ? "Type the word" : "Type your sentence"}" ${locked ? "readonly" : ""}`;
  const input = singleWord
    ? `<input type="text" ${attributes} maxlength="40" value="${escapeHtml(draft.typed)}">`
    : `<textarea ${attributes} rows="2" maxlength="160">${escapeHtml(draft.typed)}</textarea>`;
  const picker = q.type === "own" ? `<fieldset class="food-picker"><legend class="sr-only">Choose a food</legend>${q.options.map((option, id) =>
    `<button class="food-pick" type="button" data-action="pick" data-id="${id}" aria-pressed="${id === draft.picked}" ${locked ? "disabled" : ""}>${foodImage(option)} ${option}</button>`
  ).join("")}</fieldset>` : "";
  return `${picker}<label class="sr-only" for="writing">${singleWord ? "Word to spell" : "Your sentence"}</label>${input}`;
}

function hintText(q) {
  switch (q.type) {
    case "mix":
    case "picture":
    case "spell": return `It starts with “${q.word[0]}”. ${q.word.split(" ").map(part => part.length).join(" + ")} letters.`;
    case "guess": return "A letter has been filled in for you.";
    case "taste": return `${foods[q.word].clue} Think of the word “${q.answer[0]}…”.`;
    case "odd": return `Two foods taste ${q.taste}. Pick the one that tastes different.`;
    case "ask": return `Start with “What food does ${q.person} …”.`;
    case "reply":
    case "meal": return `Start with “${q.pronoun} likes …”. Look at the food on the menu.`;
    case "own": return `Start with “For ${q.meal} I like to eat …”.`;
    case "preference": return "Mia doesn’t like this food. Start with “No”.";
  }
}

function updateAnswer() {
  const q = question();
  const draft = round.draft;
  const locked = Boolean(draft.result);
  let body;
  if (["mix", "ask"].includes(q.type)) body = tileMarkup(q, draft, locked);
  else if (q.type === "guess") body = guessMarkup(q, draft, locked);
  else if (writingTypes.includes(q.type)) body = writingMarkup(q, draft, locked);
  else body = optionsMarkup(q, draft, locked);
  $("#answer-area").innerHTML = body;

  const actions = $("#game-actions");
  if (locked) {
    $("#round-progress").value = round.index + 1;
    const last = round.index === round.questions.length - 1;
    actions.innerHTML = `<button type="button" class="button button-primary" data-action="next">${last ? "See results" : "Next question"}</button>`;
  } else {
    actions.innerHTML = [
      q.type === "guess" ? "" : '<button type="submit" class="button button-primary" data-action="check">Check</button>',
      q.type === "listen" ? "" : `<button type="button" class="button button-outline" data-action="hint" aria-disabled="${draft.hint}">Hint</button>`,
      ["mix", "ask"].includes(q.type) && draft.tiles.length ? '<button type="button" class="button button-outline" data-action="clear">Clear</button>' : "",
      draft.hint || draft.hadWrongAnswer ? '<button type="button" class="button button-outline" data-action="reveal">Show answer</button>' : "",
    ].join("");
  }
  $("#hint-box").textContent = draft.hint && !locked ? hintText(q) : "";
}

function setFeedback(message, style = "") {
  const feedback = $("#feedback");
  feedback.textContent = message;
  feedback.className = `feedback ${style}`;
}

function simplify(text) {
  return text.toLowerCase().replace(/[,.!?]/g, " ").trim().replace(/\s+/g, " ");
}

function compareAnswer(q, draft) {
  if (q.type === "mix") {
    if (draft.tiles.length < q.tiles.length) return { empty: "Use all the letters first." };
    return { correct: draft.tiles.map(id => q.tiles[id]).join("") === q.answer.replaceAll(" ", "") };
  }
  if (q.type === "ask") {
    if (draft.tiles.length < q.tiles.length) return { empty: "Use all the words first." };
    return { correct: draft.tiles.map(id => q.tiles[id]).join(" ") === q.answer };
  }
  if (spellingTypes.includes(q.type)) {
    if (!draft.typed.trim()) return { empty: "Type the word first." };
    return { correct: draft.typed.trim().toLowerCase().replace(/\s+/g, " ") === q.answer };
  }
  if (q.type === "own") {
    if (draft.picked === null) return { empty: "Choose a food first." };
    if (!draft.typed.trim()) return { empty: "Type a sentence about your food." };
    const food = q.options[draft.picked];
    const accepted = [
      `for ${q.meal} i like to eat ${food}`,
      `i like to eat ${food} for ${q.meal}`,
      `for ${q.meal} i like ${food}`,
      `i like ${food} for ${q.meal}`,
    ];
    return { correct: accepted.includes(simplify(draft.typed)) };
  }
  if (q.type === "reply") {
    if (!draft.typed.trim()) return { empty: "Type your answer as a sentence." };
    const accepted = [q.pronoun, q.person].flatMap(subject => [
      `${subject} likes ${q.word}`, `${subject} likes ${q.word} for ${q.meal}`,
    ]);
    return { correct: accepted.some(answer => answer.toLowerCase() === simplify(draft.typed)) };
  }
  if (draft.picked === null) return { empty: "Tap an answer first." };
  return { correct: q.options[draft.picked] === (q.choice ?? q.answer) };
}

function modelAnswer(q, draft) {
  if (q.type === "own") return `For ${q.meal} I like to eat ${q.options[draft.picked ?? 0]}.`;
  if (q.type === "taste") return `${q.word[0].toUpperCase()}${q.word.slice(1)} ${q.word === "crisps" ? "are" : "is"} ${q.answer}.`;
  if (q.type === "odd") return `${q.answer[0].toUpperCase()}${q.answer.slice(1)} is the odd one out.`;
  return q.answer;
}

function punctuationTip(text) {
  const trimmed = text.trim();
  if (/^[a-z]/.test(trimmed) || /(^|\s)i\b/.test(trimmed)) {
    return " Use a capital letter at the start and for “I”.";
  }
  return trimmed.endsWith(".") ? "" : " Remember the full stop at the end.";
}

function completeQuestion(correct, revealed = false) {
  $("#word-audio")?.pause();
  const q = question();
  const draft = round.draft;
  const ownStar = correct && !draft.assisted && !draft.hadWrongAnswer;
  const writing = correct && ["reply", "own"].includes(q.type);
  const answer = modelAnswer(q, draft);
  const message = correct
    ? `${ownStar ? "★ Great job!" : "You got it!"} ${writing ? punctuationTip(draft.typed).trimStart() || answer : answer}`
    : `${revealed ? "Here’s the answer." : "All your guesses are used."} ${answer}`;
  draft.result = { correct, ownStar, message, answer };
  if (ownStar) saved.stars++;
  saveProgress();
  updateAnswer();
  setFeedback(message, correct ? "good" : "info");
  $('[data-action="next"]').focus();
}

function refreshWithFocus(action, id) {
  updateAnswer();
  let target = action === "writing" ? $("#writing") :
    game.querySelector(`[data-action="${action}"]${id === undefined ? "" : `[data-id="${id}"]`}:not(:disabled):not(.is-used)`);
  if (!target && action === "put-in") target = game.querySelector('[data-action="put-in"]:not(.is-used)');
  if (!target && action === "guess") target = game.querySelector('[data-action="guess"]:not(:disabled)');
  (target ?? $('[data-action="check"]'))?.focus({ preventScroll: true });
}

function checkAnswer(event) {
  event.preventDefault();
  if (!round || round.draft.result) return;
  const q = question();
  if (q.type === "guess") return;
  const draft = round.draft;
  const outcome = compareAnswer(q, draft);
  if (outcome.empty) {
    setFeedback(outcome.empty, "info");
    $("#writing")?.focus({ preventScroll: true });
    return;
  }
  if (outcome.correct) {
    completeQuestion(true);
    return;
  }
  draft.hadWrongAnswer = true;
  draft.badChoice = draft.picked;
  saveProgress();
  const messages = {
    mix: "Some letters are out of order. Tap a letter to move it back.",
    ask: "Try a different word order. A question starts with What.",
    spell: "Almost! Look at the clue and try spelling it again.",
    listen: "Almost! Play the word again and try another spelling.",
    own: "Try a whole sentence with your chosen food and meal.",
    reply: `Try again. Start with “${q.pronoun} likes”.`,
  };
  refreshWithFocus(writingTypes.includes(q.type) ? "writing" : "check");
  setFeedback(messages[q.type] ?? "Try a different answer.", "retry");
}

function guessLetter(letter) {
  const draft = round.draft;
  const q = question();
  if (draft.guessed.includes(letter)) return;
  draft.guessed.push(letter);
  if ([...q.word.replaceAll(" ", "")].every(char => draft.guessed.includes(char))) {
    completeQuestion(true);
  } else if (misses(q, draft) >= 6) {
    completeQuestion(false);
  } else {
    saveProgress();
    refreshWithFocus("guess");
    setFeedback(q.word.includes(letter) ? `Yes! There’s an “${letter}”.` : `There’s no “${letter}”. Try another letter.`,
      q.word.includes(letter) ? "good" : "retry");
  }
}

function nextQuestion() {
  if (!round.draft.result) return;
  round.results.push(round.draft.result);
  round.index++;
  if (round.index === round.questions.length) {
    delete saved.rounds[activeMode];
    saveProgress();
    renderResults();
  } else {
    round.draft = newDraft();
    saveProgress();
    renderQuestion();
  }
}

function renderResults() {
  $("#word-audio")?.pause();
  bankButton.hidden = false;
  const unassisted = round.results.filter(result => result.ownStar).length;
  const correct = round.results.filter(result => result.correct).length;
  const review = [...new Set(round.results.filter(result => !result.ownStar).map(result => result.answer))];
  game.innerHTML = `
    <article class="result-card">
      <span class="result-icon" aria-hidden="true">★</span>
      <h1 id="result-title" tabindex="-1">Round complete!</h1>
      <p class="game-helper">${modes[activeMode].name}</p>
      <div class="result-stats">
        <div class="result-stat"><span>${correct}/${round.results.length}</span> Answers correct</div>
        <div class="result-stat"><span>${unassisted}</span> Stars this round</div>
      </div>
      ${review.length ? `<details class="review"><summary>Words and sentences to practise</summary>
        <ul>${review.map(answer => `<li>${escapeHtml(answer)}</li>`).join("")}</ul></details>` : ""}
      <div class="game-actions">
        <button type="button" class="button button-primary" data-action="again">Play again</button>
        <button type="button" class="button button-outline" data-action="home">All games</button>
      </div>
    </article>`;
  focusTop($("#result-title"));
}

function openBank() {
  if (bankButton.hidden) return;
  if (round && !game.hidden && round.index < round.questions.length && !round.draft.result) {
    round.draft.assisted = true;
    saveProgress();
  }
  bank.showModal();
}

function renderBank() {
  const wordList = words => words.map(word => `<div class="bank-word">${foodImage(word)}<span>${word}</span></div>`).join("");
  $("#bank-content").innerHTML = `
    <section><h3>Foods and flavours</h3><div class="bank-grid">${wordList(tasteWords)}</div></section>
    <section><h3>Foods at mealtimes</h3><div class="bank-grid">${wordList(mealWords)}</div></section>
    <section><h3>Taste words</h3><div class="bank-tastes">${tastes.map(taste => `<span>${taste}</span>`).join("")}</div>
      <p>Ice cream, cola and jam are sweet. Cheese is salty.</p>
    </section>
    <section><h3>Meal words and sentences</h3>
      <p><strong>${meals.join(" · ")}</strong></p>
      <p>What food does Mia like for breakfast? <strong>She likes toast.</strong></p>
      <p>What food do you like for dinner? <strong>For dinner I like to eat pizza.</strong></p>
    </section>`;
}

$("#home-link").addEventListener("click", event => {
  event.preventDefault();
  renderHome(true);
});
$("#mixed-button").addEventListener("click", () => startRound("mixed"));
$("#modes").addEventListener("click", event => {
  const card = event.target.closest("[data-mode]");
  if (card) startRound(card.dataset.mode);
});
bankButton.addEventListener("click", openBank);
$("#close-bank").addEventListener("click", () => bank.close());
bank.addEventListener("close", () => bankButton.focus());
game.addEventListener("submit", checkAnswer);
game.addEventListener("input", event => {
  if (event.target.id !== "writing" || round.draft.result) return;
  round.draft.typed = event.target.value;
  saveProgress();
});
game.addEventListener("keydown", event => {
  if (event.target.id === "writing" && event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    $("#answer-form").requestSubmit();
  }
});
game.addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, id } = button.dataset;
  if (action === "home") return renderHome(true);
  if (action === "again") return startRound(activeMode);
  if (action === "next") return nextQuestion();
  if (action === "play-word") return playWord();
  if (!round || round.draft.result) return;
  const draft = round.draft;
  if (action === "pick") {
    draft.picked = Number(id);
    draft.badChoice = null;
  } else if (action === "put-in") {
    draft.tiles.push(Number(id));
  } else if (action === "take-out") {
    draft.tiles = draft.tiles.filter(tile => tile !== Number(id));
  } else if (action === "clear") {
    draft.tiles = [];
  } else if (action === "guess") {
    return guessLetter(id);
  } else if (action === "hint") {
    if (draft.hint) return;
    draft.hint = true;
    draft.assisted = true;
    if (question().type === "guess") {
      const missing = [...question().word].find(char => char !== " " && !draft.guessed.includes(char));
      return guessLetter(missing);
    }
  } else if (action === "reveal") {
    return completeQuestion(false, true);
  } else {
    return;
  }
  saveProgress();
  refreshWithFocus(action, id);
  setFeedback("");
});
document.addEventListener("keydown", event => {
  if (!round || game.hidden || bank.open || round.draft.result || question().type !== "guess") return;
  if (!event.ctrlKey && !event.metaKey && !event.altKey && /^[a-z]$/i.test(event.key)) {
    event.preventDefault();
    guessLetter(event.key.toLowerCase());
  }
});

renderHome(false);
renderBank();
saveProgress();

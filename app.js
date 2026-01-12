const CSV_PATH = "assets/Copy of HEDTKD 14_12_2025 - Knowledges.csv";
const BELT_NAMES = [
  "10th Kup",
  "9th Kup",
  "8th Kup",
  "7th Kup",
  "6th Kup",
  "5th Kup",
  "4th Kup",
  "3rd Kup",
  "2nd Kup",
  "1st Kup",
  "1st Dan",
  "2nd Dan",
  "3rd Dan",
  "4th Dan",
  "5th Dan",
];
const BELT_STREAK_THRESHOLD = 3;
const BELT_STYLES = {
  1: { primary: "#fff", center: "", stripes: 0 },
  2: { primary: "#fff", center: "#c8c353", stripes: 0 },
  3: { primary: "#c8c353", center: "", stripes: 0 },
  4: { primary: "#c8c353", center: "#1a7b56", stripes: 0 },
  5: { primary: "#1a7b56", center: "", stripes: 0 },
  6: { primary: "#1a7b56", center: "#2c6ba9", stripes: 0 },
  7: { primary: "#2c6ba9", center: "", stripes: 0 },
  8: { primary: "#2c6ba9", center: "#e92326", stripes: 0 },
  9: { primary: "#e92326", center: "", stripes: 0 },
  10: { primary: "#e92326", center: "#171717", stripes: 0 },
  11: { primary: "#171717", center: "", stripes: 1 },
  12: { primary: "#171717", center: "", stripes: 2 },
  13: { primary: "#171717", center: "", stripes: 3 },
  14: { primary: "#171717", center: "", stripes: 4 },
  15: { primary: "#171717", center: "", stripes: 5 },
};

const elements = {
  levelSelect: document.getElementById("levelSelect"),
  startBtn: document.getElementById("startBtn"),
  status: document.getElementById("status"),
  questionText: document.getElementById("questionText"),
  questionCount: document.getElementById("questionCount"),
  answers: document.getElementById("answers"),
  feedback: document.getElementById("feedback"),
  nextBtn: document.getElementById("nextBtn"),
  scoreValue: document.getElementById("scoreValue"),
  streakValue: document.getElementById("streakValue"),
  multiplierValue: document.getElementById("multiplierValue"),
  timerValue: document.getElementById("timerValue"),
  timerToggle: document.getElementById("timerToggle"),
  timerSelect: document.getElementById("timerSelect"),
  timerControl: document.getElementById("timerControl"),
  timerStat: document.getElementById("timerStat"),
  soundToggle: document.getElementById("soundToggle"),
  endBtn: document.getElementById("endBtn"),
  beltModal: document.getElementById("beltModal"),
  beltTitle: document.getElementById("beltTitle"),
  beltMessage: document.getElementById("beltMessage"),
  beltClose: document.getElementById("beltClose"),
  beltSwatch: document.getElementById("beltSwatch"),
  beltStripes: document.getElementById("beltStripes"),
  summary: document.getElementById("summary"),
  summaryScore: document.getElementById("summaryScore"),
  summaryTotal: document.getElementById("summaryTotal"),
  summaryBelts: document.getElementById("summaryBelts"),
  summaryEmpty: document.getElementById("summaryEmpty"),
};

const state = {
  allQuestions: [],
  activeQuestions: [],
  currentIndex: 0,
  score: 0,
  streak: 0,
  multiplier: 1,
  locked: false,
  quizActive: false,
  timerEnabled: true,
  timerSeconds: 15,
  timeLeft: 0,
  timerId: null,
  audioEnabled: true,
  audioContext: null,
  unlockedBelts: new Set(),
};

function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
      continue;
    }

    if (char === ",") {
      row.push(field);
      field = "";
      continue;
    }

    if (char === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      continue;
    }

    if (char === "\r") {
      continue;
    }

    field += char;
  }

  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }

  const headers = rows.shift() || [];

  return rows.map((values) => {
    const entry = {};
    headers.forEach((header, index) => {
      entry[header] = values[index] || "";
    });
    return entry;
  });
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildQuestions(rows) {
  return rows
    .filter((row) => row.Name && row.Answer && row.Draft !== "true")
    .map((row) => {
      const wrongs = Object.keys(row)
        .filter((key) => key.toLowerCase().startsWith("wrong answer"))
        .map((key) => row[key])
        .filter((value) => value && value.trim().length);

      return {
        question: row.Name.trim(),
        answer: row.Answer.trim(),
        level: row.Level ? row.Level.trim() : "",
        wrongs,
      };
    });
}

function updateStatus(message) {
  elements.status.textContent = message;
}

function getBeltName(levelValue) {
  const levelNumber = Number(levelValue);
  if (!levelNumber || levelNumber < 1 || levelNumber > BELT_NAMES.length) {
    return "";
  }
  return BELT_NAMES[levelNumber - 1];
}

function getBeltStyle(levelNumber) {
  return BELT_STYLES[levelNumber] || { primary: "#fff", center: "", stripes: 0 };
}

function renderBeltStyle(levelNumber) {
  if (!elements.beltSwatch || !elements.beltStripes) {
    return;
  }
  const style = getBeltStyle(levelNumber);
  elements.beltSwatch.style.setProperty("--belt-primary", style.primary);
  elements.beltSwatch.style.setProperty("--belt-center", style.center || "transparent");
  elements.beltStripes.innerHTML = "";
  for (let i = 0; i < style.stripes; i += 1) {
    const stripe = document.createElement("span");
    stripe.className = "belt-stripe";
    elements.beltStripes.appendChild(stripe);
  }
}

function createBeltSwatch(levelNumber, isSmall) {
  const swatch = document.createElement("div");
  swatch.className = isSmall ? "belt-swatch small" : "belt-swatch";
  const style = getBeltStyle(levelNumber);
  swatch.style.setProperty("--belt-primary", style.primary);
  swatch.style.setProperty("--belt-center", style.center || "transparent");
  if (style.stripes > 0) {
    const stripes = document.createElement("div");
    stripes.className = "belt-stripes";
    for (let i = 0; i < style.stripes; i += 1) {
      const stripe = document.createElement("span");
      stripe.className = "belt-stripe";
      stripes.appendChild(stripe);
    }
    swatch.appendChild(stripes);
  }
  return swatch;
}

function renderSummary() {
  if (!elements.summary) {
    return;
  }
  elements.summaryScore.textContent = `${state.score}`;
  elements.summaryTotal.textContent = `/ ${state.activeQuestions.length}`;
  elements.summaryBelts.innerHTML = "";
  const unlocked = Array.from(state.unlockedBelts).sort((a, b) => a - b);
  if (!unlocked.length) {
    elements.summaryEmpty.classList.remove("is-hidden");
    return;
  }
  elements.summaryEmpty.classList.add("is-hidden");
  unlocked.forEach((levelNumber) => {
    const beltName = getBeltName(levelNumber);
    const row = document.createElement("div");
    row.className = "summary-belt";
    row.appendChild(createBeltSwatch(levelNumber, true));
    const name = document.createElement("span");
    name.className = "summary-belt-name";
    name.textContent = beltName ? beltName : `Level ${levelNumber}`;
    row.appendChild(name);
    elements.summaryBelts.appendChild(row);
  });
}

function addUnlockedBelt(levelNumber) {
  state.unlockedBelts.add(levelNumber);
  renderSummary();
}

function spawnConfetti() {
  const confetti = document.createElement("div");
  confetti.className = "confetti";
  const colors = ["#e92326", "#2c6ba9", "#1a7b56", "#c8c353", "#fff"];
  for (let i = 0; i < 70; i += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.top = `${Math.random() * 40}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.4}s`;
    piece.style.transform = `translateY(-60px) rotate(${Math.random() * 220}deg)`;
    confetti.appendChild(piece);
  }
  document.body.appendChild(confetti);
  setTimeout(() => confetti.remove(), 1800);
}

function setNextEnabled(enabled) {
  elements.nextBtn.disabled = !enabled;
}

function populateLevels(questions) {
  const levels = Array.from(
    new Set(
      questions
        .map((item) => item.level)
        .filter((level) => level && level.length)
    )
  ).sort((a, b) => Number(a) - Number(b));

  levels.forEach((level) => {
    const option = document.createElement("option");
    option.value = level;
    const beltName = getBeltName(level);
    option.textContent = beltName ? `Level ${level} · ${beltName}` : `Level ${level}`;
    elements.levelSelect.appendChild(option);
  });

  elements.levelSelect.disabled = false;
}

function setScore(value) {
  elements.scoreValue.textContent = value;
}

function setStreak(value) {
  state.streak = value;
  elements.streakValue.textContent = value;
  updateMultiplier();
}

function updateMultiplier() {
  state.multiplier = 1 + Math.floor(state.streak / 3);
  elements.multiplierValue.textContent = `${state.multiplier}x`;
}

function updateTimerDisplay() {
  if (!state.timerEnabled) {
    elements.timerValue.textContent = "Off";
    return;
  }
  elements.timerValue.textContent = `${state.timeLeft}s`;
}

function stopTimer() {
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
}

function startTimer() {
  stopTimer();
  if (!state.timerEnabled) {
    updateTimerDisplay();
    return;
  }
  state.timeLeft = state.timerSeconds;
  updateTimerDisplay();
  state.timerId = setInterval(() => {
    state.timeLeft -= 1;
    updateTimerDisplay();
    if (state.timeLeft <= 0) {
      stopTimer();
      handleTimeout();
    }
  }, 1000);
}

function getAudioContext() {
  if (!state.audioContext) {
    state.audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  return state.audioContext;
}

function playTone(frequency, duration, delay = 0, type = "sine") {
  if (!state.audioEnabled) {
    return;
  }
  const ctx = getAudioContext();
  if (ctx.state === "suspended") {
    ctx.resume();
  }
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + delay + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay);
  osc.stop(ctx.currentTime + delay + duration + 0.05);
}

function playSound(type) {
  if (!state.audioEnabled) {
    return;
  }
  if (type === "correct") {
    playTone(740, 0.12);
    playTone(960, 0.12, 0.08);
  } else if (type === "wrong") {
    playTone(220, 0.2, 0, "triangle");
  } else if (type === "belt") {
    playTone(392, 0.18, 0);
    playTone(523, 0.18, 0.08);
    playTone(659, 0.2, 0.16);
    playTone(784, 0.22, 0.24);
    playTone(1046, 0.25, 0.32, "triangle");
  }
}

function showBeltModal(levelNumber, beltName) {
  elements.beltTitle.textContent = beltName;
  elements.beltMessage.textContent = `Level ${levelNumber} belt unlocked for your streak!`;
  renderBeltStyle(levelNumber);
  elements.beltModal.hidden = false;
  elements.beltModal.classList.add("show");
  elements.beltModal.setAttribute("aria-hidden", "false");
  elements.beltClose.focus();
  spawnConfetti();
}

function hideBeltModal() {
  elements.beltModal.classList.remove("show");
  elements.beltModal.setAttribute("aria-hidden", "true");
  elements.beltModal.hidden = true;
  elements.nextBtn.focus();
}

function maybeUnlockBelt(question) {
  if (state.streak < BELT_STREAK_THRESHOLD) {
    return;
  }
  const selectedLevel = elements.levelSelect.value;
  const levelValue = selectedLevel === "all" ? question.level : selectedLevel;
  const levelNumber = Number(levelValue);
  if (!levelNumber || levelNumber < 1 || levelNumber > BELT_NAMES.length) {
    return;
  }
  if (state.unlockedBelts.has(levelNumber)) {
    return;
  }
  addUnlockedBelt(levelNumber);
  const beltName = BELT_NAMES[levelNumber - 1];
  playSound("belt");
  showBeltModal(levelNumber, beltName);
}

function renderQuestion() {
  const question = state.activeQuestions[state.currentIndex];
  if (!question) {
    updateStatus("No questions available for that selection.");
    return;
  }

  elements.questionCount.textContent = `Question ${state.currentIndex + 1} of ${state.activeQuestions.length}`;
  elements.questionText.textContent = question.question;
  elements.questionText.classList.add("reveal");
  setTimeout(() => elements.questionText.classList.remove("reveal"), 400);

  elements.answers.innerHTML = "";
  const options = shuffle([question.answer, ...shuffle(question.wrongs).slice(0, 3)]);
  options.forEach((option) => {
    const button = document.createElement("button");
    button.className = "answer";
    button.type = "button";
    button.textContent = option;
    button.addEventListener("click", () => handleAnswer(option, question.answer));
    elements.answers.appendChild(button);
  });

  elements.feedback.textContent = "";
  setNextEnabled(false);
  state.locked = false;
  updateStatus("Choose the best answer.");
  startTimer();
}

function lockAnswers(choice, correct) {
  const answers = Array.from(elements.answers.querySelectorAll("button"));
  answers.forEach((btn) => {
    if (btn.textContent === correct) {
      btn.classList.add("correct");
    }
    if (choice && btn.textContent === choice && choice !== correct) {
      btn.classList.add("wrong");
    }
    btn.disabled = true;
  });
}

function applyResult({ isCorrect, correct, question, timedOut }) {
  if (isCorrect) {
    setStreak(state.streak + 1);
    state.score += state.multiplier;
    elements.feedback.textContent = `Correct! +${state.multiplier}`;
    playSound("correct");
    maybeUnlockBelt(question);
  } else {
    setStreak(0);
    elements.feedback.textContent = timedOut
      ? `Time's up! Correct answer: ${correct}`
      : `Not quite. Correct answer: ${correct}`;
    playSound("wrong");
  }

  setScore(state.score);
  setNextEnabled(true);
}

function handleAnswer(choice, correct) {
  if (state.locked) {
    return;
  }
  state.locked = true;
  stopTimer();
  lockAnswers(choice, correct);

  const question = state.activeQuestions[state.currentIndex];
  applyResult({
    isCorrect: choice === correct,
    correct,
    question,
    timedOut: false,
  });
}

function handleTimeout() {
  if (state.locked) {
    return;
  }
  state.locked = true;
  const question = state.activeQuestions[state.currentIndex];
  if (!question) {
    return;
  }
  lockAnswers(null, question.answer);
  applyResult({
    isCorrect: false,
    correct: question.answer,
    question,
    timedOut: true,
  });
}

function endQuiz(reason = "completed") {
  stopTimer();
  elements.questionCount.textContent =
    reason === "ended" ? "Session ended" : "Session complete";
  elements.questionText.textContent = "Nice work. Review your score and try again.";
  elements.answers.innerHTML = "";
  elements.feedback.textContent = "";
  renderSummary();
  elements.summary.classList.remove("is-hidden");
  setQuizActive(false);
  updateStatus("Pick a level to restart.");
}

function nextQuestion() {
  if (state.currentIndex >= state.activeQuestions.length - 1) {
    endQuiz();
    return;
  }
  state.currentIndex += 1;
  renderQuestion();
}

function startQuiz() {
  const selectedLevel = elements.levelSelect.value;
  const filtered =
    selectedLevel === "all"
      ? state.allQuestions
      : state.allQuestions.filter((item) => item.level === selectedLevel);

  state.activeQuestions = shuffle(filtered);
  state.currentIndex = 0;
  state.score = 0;
  state.locked = false;
  setStreak(0);
  setScore(state.score);
  elements.feedback.textContent = "";
  elements.summary.classList.add("is-hidden");

  setQuizActive(true);
  renderQuestion();
}

function setQuizActive(active) {
  state.quizActive = active;
  elements.startBtn.classList.toggle("is-hidden", active);
  elements.nextBtn.classList.toggle("is-hidden", !active);
  elements.endBtn.classList.toggle("is-hidden", !active);
  if (!active) {
    setNextEnabled(false);
  }
}

function setTimerMode(enabled) {
  state.timerEnabled = enabled;
  if (elements.timerControl && elements.timerStat) {
    elements.timerControl.classList.toggle("is-hidden", !enabled);
    elements.timerStat.classList.toggle("is-hidden", !enabled);
  }
  if (!enabled) {
    stopTimer();
  }
  if (state.activeQuestions.length && !state.locked) {
    startTimer();
  } else {
    updateTimerDisplay();
  }
}

async function init() {
  try {
    const response = await fetch(CSV_PATH);
    if (!response.ok) {
      throw new Error("Unable to load CSV data.");
    }
    const text = await response.text();
    const rows = parseCSV(text);
    state.allQuestions = buildQuestions(rows);

    populateLevels(state.allQuestions);
    elements.startBtn.disabled = false;

    updateStatus(`Loaded ${state.allQuestions.length} questions.`);
  } catch (error) {
    updateStatus("Could not load the CSV file. Run a local server to avoid CORS issues.");
    console.error(error);
  }
}

function setupEvents() {
  elements.startBtn.addEventListener("click", () => {
    state.audioEnabled = elements.soundToggle.checked;
    getAudioContext();
    startQuiz();
  });

  elements.nextBtn.addEventListener("click", () => {
    nextQuestion();
  });

  elements.endBtn.addEventListener("click", () => {
    endQuiz("ended");
  });

  elements.timerToggle.addEventListener("change", (event) => {
    setTimerMode(event.target.checked);
    updateStatus(event.target.checked ? "Timer mode on." : "Timer mode off.");
  });

  elements.timerSelect.addEventListener("change", (event) => {
    state.timerSeconds = Number(event.target.value);
    updateTimerDisplay();
    if (state.activeQuestions.length && !state.locked) {
      startTimer();
    }
  });

  elements.soundToggle.addEventListener("change", (event) => {
    state.audioEnabled = event.target.checked;
    updateStatus(state.audioEnabled ? "Sound on." : "Sound off.");
  });

  elements.beltClose.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    hideBeltModal();
  });

  setQuizActive(false);
  setTimerMode(elements.timerToggle.checked);
}

setupEvents();
init();

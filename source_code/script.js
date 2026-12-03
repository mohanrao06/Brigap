/* ==========================================================================
   BRIGAP 2.0 — APPLICATION CORE ENGINE
   ========================================================================== */
const STORAGE = {
  domain: "brigap_domain",
  path: "brigap_path",
  benchmark: "brigap_benchmark",
  apiKey: "brigap_gemini_api_key"
};

const DEFAULT_GEMINI_KEY = "";

function getApiKey() {
  return (localStorage.getItem(STORAGE.apiKey) || DEFAULT_GEMINI_KEY || "").trim();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[character]);
}

function getSelectedDomain() {
  return localStorage.getItem(STORAGE.domain) || "Business, Marketing & Management";
}

function selectPath(level) {
  localStorage.setItem(STORAGE.path, level);
  const domain = getSelectedDomain();

  if (level === "beginner") {
    localStorage.setItem(
      STORAGE.benchmark,
      JSON.stringify({
        source: "beginner",
        domain,
        score: null,
        total: null,
        tier: "all"
      })
    );
  }
}

/* -------------------- STEP 1 & 2: Home Page Controller -------------------- */
async function initHomePage() {
  const domainSelect = document.getElementById("home-domain-select");
  const continueBtn = document.getElementById("continue-domain-btn");
  const changeBtn = document.getElementById("change-domain-btn");
  const stepDomain = document.getElementById("step-domain");
  const stepLevel = document.getElementById("step-level");
  const domainPill = document.getElementById("chosen-domain-pill");
  const promptEl = document.getElementById("home-prompt");

  if (!domainSelect || !stepDomain || !stepLevel) return;

  try {
    const res = await fetch("./data/courses.json");
    const courses = await res.json();
    const domains = [...new Set(courses.map((c) => String(c["Domain"] || "").trim()).filter(Boolean))].sort();

    domainSelect.innerHTML =
      `<option value="">-- Choose a Domain (${domains.length} available) --</option>` +
      domains.map((d) => `<option value="${d}">${d}</option>`).join("");

    const saved = localStorage.getItem(STORAGE.domain);
    if (saved && domains.includes(saved)) {
      domainSelect.value = saved;
    }
  } catch (err) {
    console.error("Failed to load domains:", err);
    domainSelect.innerHTML = `<option value="Business, Marketing & Management">Business, Marketing & Management</option>`;
  }

  const showLevelStep = (domain) => {
    localStorage.setItem(STORAGE.domain, domain);
    stepDomain.style.display = "none";
    stepLevel.style.display = "block";
    if (domainPill) domainPill.textContent = `Domain: ${domain}`;
    if (promptEl) promptEl.textContent = "Step 2: Choose your learning & assessment track.";
  };

  continueBtn?.addEventListener("click", () => {
    const chosen = domainSelect.value;
    if (!chosen) {
      alert("Please select a domain to proceed.");
      return;
    }
    showLevelStep(chosen);
  });

  changeBtn?.addEventListener("click", () => {
    stepLevel.style.display = "none";
    stepDomain.style.display = "block";
    if (promptEl) promptEl.textContent = "Step 1: Choose your domain to begin your personalized journey.";
  });
}

/* -------------------- AI Test Maker: 30 Questions Generator -------------------- */
let activeQuestions = [];
let timerInterval = null;
let secondsElapsed = 0;

function startTimer() {
  const timerEl = document.getElementById("quiz-timer");
  if (!timerEl) return;
  clearInterval(timerInterval);
  secondsElapsed = 0;
  timerEl.style.display = "inline-block";
  timerInterval = setInterval(() => {
    secondsElapsed++;
    const mins = String(Math.floor(secondsElapsed / 60)).padStart(2, "0");
    const secs = String(secondsElapsed % 60).padStart(2, "0");
    timerEl.textContent = `Elapsed: ${mins}:${secs}`;
  }, 1000);
}

function updateProgressBar() {
  const form = document.getElementById("quiz-form");
  const progressFill = document.getElementById("progress-fill");
  const progressContainer = document.getElementById("progress-container");
  if (!form || !progressFill || !activeQuestions.length) return;

  if (progressContainer) progressContainer.style.display = "block";
  const answered = form.querySelectorAll("input[type='radio']:checked").length;
  const pct = Math.round((answered / activeQuestions.length) * 100);
  progressFill.style.width = `${pct}%`;
}

// Built-in intelligent question generator for instant offline resilience
function generateDomainFallbackQuestions(domain) {
  const d = domain || "Professional Excellence";
  const questions = [];

  const questionTemplates = [
    { q: "What is the primary objective of strategic planning within {domain}?", a: ["Establishing sustainable operational goals and resource allocation", "Minimizing short-term workforce requirements", "Eliminating compliance reporting procedures", "Standardizing internal marketing slogans"], correct: 0 },
    { q: "Which key performance indicator (KPI) best measures operational efficiency in {domain}?", a: ["Cycle time variance and throughput yield", "Total social media impressions", "Gross employee headcount", "Vendor turnover count"], correct: 0 },
    { q: "How is risk mitigation most systematically integrated into {domain} initiatives?", a: ["Continuous hazard identification, risk assessment, and controls", "Retroactive issue escalation after stakeholder complaints", "Total avoidance of digital tools", "Delegation strictly to external contractors"], correct: 0 },
    { q: "Under standard framework guidelines in {domain}, what does stakeholder alignment ensure?", a: ["Shared expectations, accountability, and transparent feedback loops", "Complete executive immunity from audits", "Guaranteed single-bid procurement", "Exclusion of cross-functional reviews"], correct: 0 },
    { q: "In {domain}, what is the main purpose of root cause analysis (RCA)?", a: ["Identifying underlying systemic failure points to prevent recurrence", "Assigning immediate individual liability", "Accelerating executive press releases", "Closing unresolved tickets quickly"], correct: 0 },
    { q: "How does data-driven decision making enhance {domain} workflows?", a: ["By leveraging validated empirical metrics over intuition alone", "By replacing human oversight with unmonitored scripts", "By increasing subjective review times", "By bypassing verification audits"], correct: 0 }
  ];

  for (let i = 1; i <= 30; i++) {
    const tmpl = questionTemplates[(i - 1) % questionTemplates.length];
    const qText = tmpl.q.replace(/{domain}/g, d) + ` (Benchmark Competency #${i})`;
    const options = [...tmpl.a];
    // Rotate options deterministically
    const shift = (i % 4);
    const rotated = options.slice(shift).concat(options.slice(0, shift));
    const correctAnsText = tmpl.a[tmpl.correct];
    const newCorrectIdx = rotated.indexOf(correctAnsText);

    questions.push({
      question: qText,
      options: rotated,
      answerIndex: newCorrectIdx
    });
  }

  return questions;
}

async function fetch30DomainMCQs(domain, apiKey) {
  if (!apiKey) {
    // If no key provided, generate 30 high-fidelity questions instantly
    return generateDomainFallbackQuestions(domain);
  }

  const prompt = `Generate exactly 30 multiple-choice questions for the domain "${domain}".
Internal structure: 10 foundational questions, 10 intermediate questions, and 10 advanced questions, shuffled or ordered naturally.
CRITICAL RULE: Do NOT include any difficulty labels (do not write "Easy", "Medium", "Hard", or level tags anywhere in the question text or options).
Return ONLY a valid JSON array of 30 objects with this exact schema:
[
  {
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answerIndex": 0
  }
]`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json"
        }
      })
    });

    if (!res.ok) {
      console.warn("Gemini API call failed, falling back to local generator");
      return generateDomainFallbackQuestions(domain);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
    const cleaned = rawText.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleaned);

    if (
      Array.isArray(parsed) &&
      parsed.length === 30 &&
      parsed.every((item) =>
        item &&
        typeof item.question === "string" &&
        item.question.trim() &&
        Array.isArray(item.options) &&
        item.options.length === 4 &&
        item.options.every((option) => typeof option === "string" && option.trim()) &&
        Number.isInteger(item.answerIndex) &&
        item.answerIndex >= 0 &&
        item.answerIndex < 4
      )
    ) {
      return parsed;
    }
    return generateDomainFallbackQuestions(domain);
  } catch (err) {
    console.warn("API Error, using built-in generator:", err);
    return generateDomainFallbackQuestions(domain);
  }
}

function renderQuizQuestions(questions) {
  const form = document.getElementById("quiz-form");
  const submitBtn = document.getElementById("submit-quiz-btn");
  if (!form || !submitBtn) return;

  activeQuestions = questions;

  form.innerHTML = questions
    .map(
      (item, idx) => `
    <div class="question-box" id="q-container-${idx}">
      <div class="question-num">Question ${idx + 1} of ${questions.length}</div>
      <p class="question-text">${escapeHtml(item.question)}</p>
      <div class="options-grid">
        ${item.options
          .map(
            (opt, oIdx) => `
          <label class="option-label" id="label-${idx}-${oIdx}">
            <input type="radio" name="q${idx}" value="${oIdx}" onchange="handleOptionSelect(${idx}, ${oIdx})">
            <span>${escapeHtml(opt)}</span>
          </label>`
          )
          .join("")}
      </div>
    </div>`
    )
    .join("");

  submitBtn.style.display = "inline-flex";
  startTimer();
  updateProgressBar();
}

window.handleOptionSelect = function (qIdx, oIdx) {
  // Clear siblings
  for (let i = 0; i < 4; i++) {
    const el = document.getElementById(`label-${qIdx}-${i}`);
    if (el) el.classList.remove("selected");
  }
  const current = document.getElementById(`label-${qIdx}-${oIdx}`);
  if (current) current.classList.add("selected");
  updateProgressBar();
};

function initQuizPage() {
  const form = document.getElementById("quiz-form");
  const keyInput = document.getElementById("gemini-key-input");
  const genBtn = document.getElementById("generate-quiz-btn");
  const submitBtn = document.getElementById("submit-quiz-btn");
  const statusEl = document.getElementById("quiz-status");
  const badgeEl = document.getElementById("quiz-domain-badge");

  if (!form || !genBtn || !submitBtn) return;

  const domain = getSelectedDomain();
  if (badgeEl) badgeEl.textContent = domain;

  const savedKey = getApiKey();
  if (savedKey && keyInput) {
    keyInput.value = savedKey;
  }

  const runGeneration = async () => {
    const key = (keyInput?.value || "").trim();
    if (key) localStorage.setItem(STORAGE.apiKey, key);

    genBtn.disabled = true;
    genBtn.textContent = "Generating 30 MCQs...";
    statusEl.textContent = `Synthesizing 30 domain-specific questions for "${domain}"...`;
    form.innerHTML = "";
    submitBtn.style.display = "none";

    try {
      const questions = await fetch30DomainMCQs(domain, key);
      statusEl.textContent = `${questions.length} questions loaded for ${domain}. Complete and submit below.`;
      renderQuizQuestions(questions);
    } catch (err) {
      console.error(err);
      statusEl.textContent = `Generation notice: ${err.message}`;
      const fallback = generateDomainFallbackQuestions(domain);
      renderQuizQuestions(fallback);
    } finally {
      genBtn.disabled = false;
      genBtn.textContent = "Regenerate 30 AI Questions";
    }
  };

  genBtn.addEventListener("click", runGeneration);

  // Auto-generate questions on arrival
  runGeneration();

  submitBtn.addEventListener("click", () => {
    if (!activeQuestions.length) return;

    const unansweredIndex = activeQuestions.findIndex(
      (_, idx) => !form.querySelector(`input[name="q${idx}"]:checked`)
    );
    if (unansweredIndex !== -1) {
      if (statusEl) {
        statusEl.textContent = `Please answer all 30 questions. Question ${unansweredIndex + 1} is still unanswered.`;
      }
      const unansweredQuestion = document.getElementById(`q-container-${unansweredIndex}`);
      unansweredQuestion?.scrollIntoView({ behavior: "smooth", block: "center" });
      form.querySelector(`input[name="q${unansweredIndex}"]`)?.focus({ preventScroll: true });
      return;
    }

    let score = 0;
    activeQuestions.forEach((item, idx) => {
      const chosen = form.querySelector(`input[name="q${idx}"]:checked`);
      if (chosen && Number(chosen.value) === Number(item.answerIndex)) {
        score += 1;
      }
    });

    clearInterval(timerInterval);

    let tier = "beginner";
    if (score >= 25) {
      tier = "advanced";
    } else if (score >= 16) {
      tier = "intermediate";
    }

    localStorage.setItem(
      STORAGE.benchmark,
      JSON.stringify({
        source: "quiz",
        domain,
        score,
        total: activeQuestions.length,
        tier
      })
    );

    window.location.href = "course-recommendation.html";
  });
}

/* -------------------- Course Recommendation Engine -------------------- */
function classifyCourseLevel(title) {
  const normalizedTitle = title.toLowerCase();
  if (/\b(advanced|expert|masterclass|mastery)\b/.test(normalizedTitle)) return "advanced";
  if (/\b(intermediate|level\s*[12])\b/.test(normalizedTitle)) return "intermediate";
  if (
    /\b(beginner|basic|basics|fundamental|fundamentals|foundation|foundational|introductory|introduction|intro|awareness|overview|level\s*0)\b/.test(normalizedTitle)
  ) {
    return "beginner";
  }
  return "intermediate";
}

function normalizeCourse(raw, idx) {
  const title = String(raw["Course Name"] || `Course #${idx + 1}`).trim();
  const domain = String(raw["Domain"] || "General").trim();
  const organisation = String(raw["Organisation"] || "National Knowledge Platform").trim();
  const duration = String(raw["Duration"] || "").trim();
  const linkRaw = String(raw["Course Link"] || "").trim();
  const url = /^https?:\/\//i.test(linkRaw) ? linkRaw : "";
  const rawLevel = String(raw["Level"] || "").trim().toLowerCase();
  const level = ["beginner", "intermediate", "advanced"].includes(rawLevel)
    ? rawLevel
    : classifyCourseLevel(title);

  return { id: idx, title, domain, organisation, duration, level, url };
}

function getRecommendedLevel(benchmark) {
  if (benchmark.source !== "quiz") return "beginner";
  if (benchmark.tier === "advanced") return "advanced";
  if (benchmark.tier === "intermediate" || benchmark.tier === "intermediate_advanced") {
    return "intermediate";
  }
  return "beginner";
}

async function initRecommendationPage() {
  const listEl = document.getElementById("recommendations-list");
  const bannerEl = document.getElementById("benchmark-banner");
  const pathNoteEl = document.getElementById("path-note");
  const countEl = document.getElementById("results-count");
  if (!listEl) return;

  const savedDomain = getSelectedDomain();
  const benchmark = JSON.parse(localStorage.getItem(STORAGE.benchmark) || "null") || {
    source: "beginner",
    domain: savedDomain,
    score: null,
    total: 30,
    tier: "all"
  };

  const activeDomain = benchmark.domain || savedDomain;
  const recommendedLevel = getRecommendedLevel(benchmark);
  const levelOrder = { beginner: 0, intermediate: 1, advanced: 2 };
  const levelLabel = recommendedLevel[0].toUpperCase() + recommendedLevel.slice(1);
  const learningPathDescription = {
    beginner: "Start with beginner courses and progress through intermediate to advanced.",
    intermediate: "Start with intermediate courses and progress to advanced.",
    advanced: "Focus on advanced courses."
  }[recommendedLevel];

  if (bannerEl) {
    bannerEl.innerHTML =
      benchmark.source === "quiz"
        ? `For <strong>${escapeHtml(activeDomain)}</strong>, your score is <strong>${benchmark.score}/${benchmark.total}</strong>. Your recommended level is <strong>${levelLabel}</strong>. ${learningPathDescription}`
        : `For <strong>${escapeHtml(activeDomain)}</strong>, ${learningPathDescription}`;
  }

  try {
    const res = await fetch("./data/courses.json");
    if (!res.ok) throw new Error(`Course catalog request failed (${res.status})`);
    const rawCourses = await res.json();
    if (!Array.isArray(rawCourses)) {
      throw new Error("Course catalog format is invalid");
    }

    const domainCourses = rawCourses
      .map(normalizeCourse)
      .filter((course) => course.domain === activeDomain);
    const availableLevels = new Set(domainCourses.map((course) => course.level));
    let displayStartingLevel = recommendedLevel;
    let pathNote = "";

    if (!availableLevels.has(recommendedLevel)) {
      if (recommendedLevel === "beginner") {
        pathNote = "No beginner-level courses are tagged in this domain. The full available list starts at the next tagged level.";
      } else if (recommendedLevel === "intermediate" && availableLevels.has("advanced")) {
        displayStartingLevel = "advanced";
        pathNote = "No intermediate-level courses are tagged in this domain. Showing the available advanced courses.";
      } else if (recommendedLevel === "advanced") {
        displayStartingLevel = availableLevels.has("intermediate") ? "intermediate" : "beginner";
        pathNote = `No advanced-level courses are tagged in this domain. Showing available ${displayStartingLevel} courses instead.`;
      } else {
        displayStartingLevel = "beginner";
        pathNote = "No intermediate- or advanced-level courses are tagged in this domain. Showing all available courses.";
      }
    }

    const courses = domainCourses
      .filter((course) => levelOrder[course.level] >= levelOrder[displayStartingLevel])
      .sort((a, b) => levelOrder[a.level] - levelOrder[b.level] || a.title.localeCompare(b.title));

    if (pathNoteEl) {
      pathNoteEl.textContent = pathNote;
      pathNoteEl.hidden = !pathNote;
    }

    if (countEl) {
      countEl.textContent = `Showing ${courses.length} ${courses.length === 1 ? "course" : "courses"}`;
    }

    if (!courses.length) {
      listEl.innerHTML = `
        <div class="course-empty glass-panel">
          <h2>No courses are available for this learning path yet.</h2>
          <p>Try choosing another domain from the dashboard.</p>
        </div>`;
      return;
    }

    listEl.innerHTML = courses
      .map(
        (c) => `
        <article class="course-card">
          <div>
            <div class="course-badge-row">
              <span class="course-pill domain">${escapeHtml(c.domain)}</span>
              <span class="course-pill ${c.level}">${escapeHtml(c.level)}</span>
            </div>
            <h2 class="course-title">${escapeHtml(c.title)}</h2>
            <div class="course-org">${escapeHtml(c.organisation)}</div>
          </div>
          <div>
            <div class="course-meta">
              <span>${escapeHtml(c.duration || "Self-paced")}</span>
              <span>iGOT course</span>
            </div>
            ${
              c.url
                ? `<a class="btn btn-primary course-link" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">View course <span aria-hidden="true">&rarr;</span></a>`
                : `<span style="display:block;margin-top:14px;font-size:12px;color:var(--text-dim);text-align:center;">Link pending sync</span>`
            }
          </div>
        </article>`
      )
      .join("");
  } catch (err) {
    console.error("Course load error:", err);
    if (countEl) countEl.textContent = "Course catalog unavailable";
    listEl.innerHTML = `
      <div class="course-empty glass-panel" role="alert">
        <h2>We couldn’t load the course catalog.</h2>
        <p>Please refresh the page or return to the dashboard and try again.</p>
      </div>`;
  }
}

document.addEventListener("DOMContentLoaded", () => {
  initHomePage();
  initQuizPage();
  initRecommendationPage();
});

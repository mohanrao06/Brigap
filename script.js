/* ==========================================================================
   BRIGAP — APPLICATION CORE ENGINE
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
  const homeIntro = document.querySelector(".home-hero");
  const startJourneyBtn = document.getElementById("start-journey-btn");
  const backHomeBtn = document.getElementById("back-home-btn");
  const journeySection = document.getElementById("journey-section");
  const journeyTitle = document.getElementById("journey-title");
  const domainOptions = document.getElementById("domain-options");
  const domainSearch = document.getElementById("domain-search");
  const domainListSummary = document.getElementById("domain-list-summary");
  const domainEmptyState = document.getElementById("domain-empty-state");
  const continueBtn = document.getElementById("continue-domain-btn");
  const changeBtn = document.getElementById("change-domain-btn");
  const stepDomain = document.getElementById("step-domain");
  const stepLevel = document.getElementById("step-level");
  const domainPill = document.getElementById("chosen-domain-pill");
  const domainCourseCount = document.getElementById("domain-course-count");
  const courseCountSummary = document.getElementById("catalog-course-count");
  const domainCountSummary = document.getElementById("domain-option-count");
  const beginnerCourseCount = document.getElementById("beginner-course-count");
  const statusEl = document.getElementById("home-domain-status");
  const journeyProgress = document.getElementById("journey-progress");

  if (!domainOptions || !stepDomain || !stepLevel || !journeySection) return;

  startJourneyBtn?.addEventListener("click", () => {
    if (homeIntro) homeIntro.hidden = true;
    journeySection.hidden = false;
    journeyTitle?.focus();
  });

  backHomeBtn?.addEventListener("click", () => {
    journeySection.hidden = true;
    if (homeIntro) homeIntro.hidden = false;
    startJourneyBtn?.focus();
  });

  try {
    const res = await fetch("./data/courses.json");
    if (!res.ok) throw new Error(`Course catalog request failed (${res.status})`);
    const courses = await res.json();
    if (!Array.isArray(courses)) throw new Error("Course catalog format is invalid");

    const courseCounts = new Map();
    courses.forEach((course) => {
      const domain = String(course["Domain"] || "").trim();
      if (domain) courseCounts.set(domain, (courseCounts.get(domain) || 0) + 1);
    });
    const domains = [...courseCounts.keys()].sort();
    if (!domains.length) throw new Error("Course catalog has no learning domains");

    domainOptions.innerHTML = domains.map((domain, index) => {
      const count = courseCounts.get(domain);
      return `
        <label class="domain-option">
          <input class="domain-option-input" type="radio" name="home-domain" id="home-domain-${index}" value="${escapeHtml(domain)}">
          <span class="domain-option-content">
            <span class="domain-option-copy">
              <span class="domain-option-name">${escapeHtml(domain)}</span>
              <span class="domain-option-count">${count} ${count === 1 ? "course" : "courses"}</span>
            </span>
            <span class="domain-option-indicator" aria-hidden="true"></span>
          </span>
        </label>
      `;
    }).join("");
    if (domainListSummary) domainListSummary.textContent = `${domains.length} domains available`;
    if (continueBtn) continueBtn.disabled = true;
    if (courseCountSummary) courseCountSummary.textContent = String(courses.length);
    if (domainCountSummary) domainCountSummary.textContent = String(domains.length);
    if (domainCourseCount) domainCourseCount.textContent = "Choose a domain to preview its available courses.";

    const saved = localStorage.getItem(STORAGE.domain);
    if (saved && domains.includes(saved)) {
      const savedOption = [...domainOptions.querySelectorAll('input[name="home-domain"]')]
        .find((option) => option.value === saved);
      if (savedOption) {
        savedOption.checked = true;
        savedOption.closest(".domain-option").classList.add("is-selected");
      }
      if (continueBtn) continueBtn.disabled = false;
      if (domainCourseCount) {
        const count = courseCounts.get(saved);
        domainCourseCount.textContent = `${saved} · ${count} ${count === 1 ? "course" : "courses"} available`;
      }
    }

    const showLevelStep = (domain) => {
      localStorage.setItem(STORAGE.domain, domain);
      stepDomain.hidden = true;
      stepLevel.hidden = false;
      if (domainPill) domainPill.textContent = domain;
      if (beginnerCourseCount) {
        const count = courseCounts.get(domain) || 0;
        beginnerCourseCount.textContent = `${count} ${count === 1 ? "course" : "courses"} in this domain`;
      }
      if (journeyProgress) {
        journeyProgress.setAttribute("data-step", "2");
        journeyProgress.setAttribute("aria-label", "Step 2 of 2");
        journeyProgress.querySelectorAll(".journey-step").forEach((step, index) => {
          step.classList.toggle("active", index === 1);
        });
      }
    };

    domainOptions.addEventListener("change", (event) => {
      if (!event.target.matches('input[name="home-domain"]')) return;
      const chosen = event.target.value;
      domainOptions.querySelectorAll(".domain-option").forEach((option) => {
        option.classList.toggle("is-selected", option.querySelector("input").checked);
      });
      if (continueBtn) continueBtn.disabled = !chosen;
      if (domainCourseCount) {
        const count = courseCounts.get(chosen) || 0;
        domainCourseCount.textContent = chosen
          ? `${chosen} · ${count} ${count === 1 ? "course" : "courses"} available`
          : "Choose a domain to preview its available courses.";
      }
      if (statusEl) statusEl.textContent = "";
    });

    domainSearch?.addEventListener("input", () => {
      const query = domainSearch.value.trim().toLocaleLowerCase();
      let visibleCount = 0;
      domainOptions.querySelectorAll(".domain-option").forEach((option) => {
        const domain = option.querySelector(".domain-option-name").textContent;
        const matches = domain.toLocaleLowerCase().includes(query);
        option.hidden = !matches;
        if (matches) visibleCount++;
      });
      if (domainListSummary) {
        domainListSummary.textContent = query
          ? `${visibleCount} of ${domains.length} domains`
          : `${domains.length} domains available`;
      }
      if (domainEmptyState) domainEmptyState.hidden = visibleCount > 0;
    });

    continueBtn?.addEventListener("click", () => {
      const chosen = domainOptions.querySelector('input[name="home-domain"]:checked')?.value || "";
      if (!chosen) {
        if (statusEl) statusEl.textContent = "Choose a learning domain before continuing.";
        return;
      }
      showLevelStep(chosen);
    });

    changeBtn?.addEventListener("click", () => {
      stepLevel.hidden = true;
      stepDomain.hidden = false;
      if (journeyProgress) {
        journeyProgress.setAttribute("data-step", "1");
        journeyProgress.setAttribute("aria-label", "Step 1 of 2");
        journeyProgress.querySelectorAll(".journey-step").forEach((step, index) => {
          step.classList.toggle("active", index === 0);
        });
      }
      const selectedOption = domainOptions.querySelector('input[name="home-domain"]:checked');
      (selectedOption || domainOptions.querySelector("input"))?.focus();
    });
  } catch (err) {
    console.error("Failed to load domains:", err);
    domainOptions.textContent = "The learning domains could not be loaded.";
    if (continueBtn) continueBtn.disabled = true;
    if (domainCourseCount) domainCourseCount.textContent = "The learning domains could not be loaded.";
    if (statusEl) statusEl.textContent = "Please refresh the page to try again.";
  }
}

/* -------------------- AI Test Maker: 30 Questions Generator -------------------- */
let activeQuestions = [];
let activeAnswers = [];
let currentQuestionIndex = 0;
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
  const progressFill = document.getElementById("progress-fill");
  const progressContainer = document.getElementById("progress-container");
  const progressLabel = document.getElementById("progress-label");
  if (!progressFill || !activeQuestions.length) return;

  if (progressContainer) progressContainer.style.display = "block";
  const answered = activeAnswers.filter((answer) => answer !== null).length;
  const pct = Math.round((answered / activeQuestions.length) * 100);
  progressFill.style.width = `${pct}%`;
  if (progressLabel) progressLabel.textContent = `${answered} of ${activeQuestions.length} answered`;
}

// A distinct offline question bank keeps the benchmark usable without an API key.
function generateDomainFallbackQuestions(domain) {
  const d = domain || "Professional Excellence";
  const questionTemplates = [
    { q: "What is the primary objective of strategic planning within {domain}?", a: ["Establishing sustainable operational goals and resource allocation", "Minimizing short-term workforce requirements", "Eliminating compliance reporting procedures", "Standardizing internal marketing slogans"], correct: 0 },
    { q: "Which key performance indicator (KPI) best measures operational efficiency in {domain}?", a: ["Cycle time variance and throughput yield", "Total social media impressions", "Gross employee headcount", "Vendor turnover count"], correct: 0 },
    { q: "How is risk mitigation most systematically integrated into {domain} initiatives?", a: ["Continuous hazard identification, risk assessment, and controls", "Retroactive issue escalation after stakeholder complaints", "Total avoidance of digital tools", "Delegation strictly to external contractors"], correct: 0 },
    { q: "What does stakeholder alignment help teams achieve in {domain}?", a: ["Shared expectations, clear ownership, and useful feedback", "Fewer documented decisions", "Guaranteed approval without review", "Independent goals for every team"], correct: 0 },
    { q: "What is the main purpose of root cause analysis in {domain}?", a: ["Finding underlying causes so the problem is less likely to recur", "Assigning blame before gathering evidence", "Closing the issue without follow-up", "Replacing review with a quick estimate"], correct: 0 },
    { q: "How should evidence guide a decision in {domain}?", a: ["Use relevant, validated information and note its limitations", "Choose whichever metric supports the preferred answer", "Treat an isolated anecdote as conclusive", "Avoid documenting assumptions"], correct: 0 },
    { q: "When several requests compete for limited resources in {domain}, what is the best first step?", a: ["Compare impact, urgency, effort, and agreed priorities", "Approve requests in the order of the most senior requester", "Divide resources equally without considering outcomes", "Pause all work until more resources appear"], correct: 0 },
    { q: "Which approach makes an objective most useful for a {domain} project?", a: ["Define a measurable outcome, owner, and review date", "Use a broad goal with no completion criteria", "Change the target whenever progress is reported", "Measure activity without linking it to an outcome"], correct: 0 },
    { q: "Why map a process before changing a {domain} workflow?", a: ["To identify handoffs, delays, and improvement opportunities", "To add approval steps before understanding the work", "To document only the final outcome", "To avoid consulting people who use the process"], correct: 0 },
    { q: "How should feedback from people using a {domain} service be handled?", a: ["Look for patterns, validate the findings, and use them to guide improvements", "Act on the loudest comment without checking context", "Collect feedback but exclude it from planning", "Treat all feedback as proof of individual fault"], correct: 0 },
    { q: "What makes communication effective across a {domain} project team?", a: ["Share timely, relevant updates in a format the audience can use", "Send the same detailed message to every audience", "Wait until the project ends to report risks", "Leave decisions undocumented to stay flexible"], correct: 0 },
    { q: "What is a sound way to support adoption of a change in {domain}?", a: ["Explain the reason, involve affected people, and provide practical support", "Announce the change only after implementation", "Assume one announcement resolves all concerns", "Discourage questions to keep delivery on schedule"], correct: 0 },
    { q: "How should compliance records be maintained in {domain}?", a: ["Keep accurate, traceable records according to applicable requirements", "Retain only records that support a preferred outcome", "Allow each team member to use an unrelated format", "Delete records whenever a review is scheduled"], correct: 0 },
    { q: "Which practice best protects personal information handled in {domain}?", a: ["Collect only necessary data and restrict access to authorized users", "Share complete datasets with anyone involved in the project", "Keep personal data indefinitely by default", "Use real personal data for every demonstration"], correct: 0 },
    { q: "What should a clear project scope for {domain} describe?", a: ["Expected outcomes, deliverables, boundaries, and constraints", "Only the project title and start date", "Every possible future request as a commitment", "A result without specifying who it serves"], correct: 0 },
    { q: "How can a team verify quality in a {domain} deliverable?", a: ["Check it against agreed requirements and acceptance criteria", "Rely on appearance without testing the requirements", "Wait for users to report every defect", "Skip review when delivery is running late"], correct: 0 },
    { q: "What is the appropriate first priority during an incident in {domain}?", a: ["Protect people and essential operations, then assess and communicate the facts", "Resume normal activity before understanding the impact", "Delete records that may be incomplete", "Assign fault before stabilizing the situation"], correct: 0 },
    { q: "How should disagreement within a {domain} team be addressed?", a: ["Listen to the concerns and compare options against shared goals", "Ignore the disagreement until deadlines pass", "Escalate immediately without discussing the issue", "Choose the view of the most persistent person"], correct: 0 },
    { q: "What strengthens accountability for a {domain} decision?", a: ["Record the decision, rationale, owner, and follow-up", "Leave ownership implicit so anyone can act", "Avoid noting assumptions or constraints", "Measure success only by how quickly the decision was made"], correct: 0 },
    { q: "What is a fair basis for selecting a supplier in {domain}?", a: ["Use transparent criteria tied to requirements, value, and risk", "Select the first available supplier without comparison", "Change evaluation criteria after receiving proposals", "Choose based only on familiarity"], correct: 0 },
    { q: "How should a team evaluate whether {domain} training was effective?", a: ["Check whether learners can apply the intended skills in practice", "Count attendance as the only measure of success", "Assume course completion guarantees competence", "Avoid gathering feedback after the training"], correct: 0 },
    { q: "What is an important principle when designing a {domain} service?", a: ["Make the service usable and accessible to its intended users", "Optimize only for the most experienced users", "Add steps without testing them with users", "Treat accessibility as unrelated to service quality"], correct: 0 },
    { q: "What should a performance review in {domain} compare?", a: ["Actual results with targets, context, and relevant evidence", "A single result with an unrelated historical figure", "Opinions without a shared measurement basis", "Activity volume without expected outcomes"], correct: 0 },
    { q: "What should someone do when they identify an ethical concern in {domain}?", a: ["Raise it through an appropriate channel and document relevant facts", "Ignore it unless a public complaint is made", "Alter records to avoid a difficult conversation", "Share unverified details broadly"], correct: 0 },
    { q: "How should a process improvement in {domain} be assessed?", a: ["Measure the outcome and check for unintended effects", "Assume a new process is better because it is newer", "Count the number of steps removed only", "Stop monitoring once the change is introduced"], correct: 0 },
    { q: "What is a useful practice for knowledge management in {domain}?", a: ["Keep important guidance accurate, findable, and maintained", "Store critical guidance only in personal messages", "Keep outdated procedures alongside current ones without labels", "Rely on one person's memory for recurring work"], correct: 0 },
    { q: "Why plan for continuity in {domain} operations?", a: ["To prepare how essential work can continue through disruption", "To guarantee that no disruption will ever occur", "To remove all routine review steps", "To focus only on events that have happened before"], correct: 0 },
    { q: "How should limited public resources in {domain} be allocated?", a: ["Use transparent criteria based on need, impact, and public value", "Allocate them without recording the rationale", "Favor requests with the least supporting evidence", "Use the same allocation regardless of changing needs"], correct: 0 },
    { q: "Which access-control practice reduces avoidable risk in {domain}?", a: ["Grant each person only the access needed for their role", "Share one account across a whole team", "Keep access after responsibilities change", "Use the same password for every service"], correct: 0 },
    { q: "When should a {domain} initiative be reviewed?", a: ["At agreed milestones and when evidence or conditions materially change", "Only after the final report is published", "Whenever a result is inconvenient", "Only when the original plan has been fully completed"], correct: 0 }
  ];

  return questionTemplates.map((template, index) => {
    const qText = template.q.replace(/{domain}/g, d);
    const options = [...template.a];
    const shift = ((index + 1) % 4);
    const rotated = options.slice(shift).concat(options.slice(0, shift));
    const correctIndex = rotated.indexOf(template.a[template.correct]);
    return {
      question: qText,
      options: rotated,
      answerIndex: correctIndex
    };
  });
}

async function fetch30DomainMCQs(domain, apiKey) {
  const offlineResult = (notice) => ({
    questions: generateDomainFallbackQuestions(domain),
    source: "offline",
    notice
  });

  if (!apiKey) {
    return offlineResult("Using the built-in offline question bank.");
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
      return offlineResult(`Gemini request failed (${res.status}); using the offline question bank.`);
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
      return {
        questions: parsed,
        source: "gemini",
        notice: "AI-generated questions are ready."
      };
    }
    return offlineResult("Gemini returned an invalid question set; using the offline question bank.");
  } catch (err) {
    console.warn("API Error, using built-in generator:", err);
    return offlineResult("Gemini could not be reached; using the offline question bank.");
  }
}

function renderActiveQuestion() {
  const form = document.getElementById("quiz-form");
  const previousBtn = document.getElementById("previous-question-btn");
  const nextBtn = document.getElementById("next-question-btn");
  const positionEl = document.getElementById("question-position");
  if (!form || !activeQuestions.length) return;

  const item = activeQuestions[currentQuestionIndex];
  const selectedAnswer = activeAnswers[currentQuestionIndex];
  form.innerHTML = `
    <div class="question-box" id="q-container-${currentQuestionIndex}">
      <div class="question-num">Question ${currentQuestionIndex + 1} of ${activeQuestions.length}</div>
      <p class="question-text">${escapeHtml(item.question)}</p>
      <div class="options-grid">
        ${item.options
          .map(
            (opt, oIdx) => `
          <label class="option-label${selectedAnswer === oIdx ? " selected" : ""}" id="label-${currentQuestionIndex}-${oIdx}">
            <input type="radio" name="q${currentQuestionIndex}" value="${oIdx}" ${selectedAnswer === oIdx ? "checked" : ""} onchange="handleOptionSelect(${currentQuestionIndex}, ${oIdx})">
            <span>${escapeHtml(opt)}</span>
          </label>`
          )
          .join("")}
      </div>
    </div>`;

  if (previousBtn) previousBtn.disabled = currentQuestionIndex === 0;
  if (nextBtn) nextBtn.disabled = currentQuestionIndex === activeQuestions.length - 1;
  if (positionEl) positionEl.textContent = `Question ${currentQuestionIndex + 1} of ${activeQuestions.length}`;
  updateProgressBar();
}

function renderQuizQuestions(questions) {
  const controls = document.getElementById("flashcard-controls");
  const submitBtn = document.getElementById("submit-quiz-btn");
  if (!document.getElementById("quiz-form") || !submitBtn) return;

  activeQuestions = questions;
  activeAnswers = Array(questions.length).fill(null);
  currentQuestionIndex = 0;
  if (controls) controls.hidden = false;
  submitBtn.hidden = false;
  startTimer();
  renderActiveQuestion();
}

window.handleOptionSelect = function (qIdx, oIdx) {
  if (qIdx !== currentQuestionIndex || !activeQuestions[qIdx]) return;
  activeAnswers[qIdx] = oIdx;
  document.querySelectorAll(`#q-container-${qIdx} .option-label`).forEach((label) => {
    label.classList.toggle("selected", label.id === `label-${qIdx}-${oIdx}`);
  });
  updateProgressBar();
};

function initQuizPage() {
  const form = document.getElementById("quiz-form");
  const keyInput = document.getElementById("gemini-key-input");
  const genBtn = document.getElementById("generate-quiz-btn");
  const clearKeyBtn = document.getElementById("clear-gemini-key-btn");
  const previousBtn = document.getElementById("previous-question-btn");
  const nextBtn = document.getElementById("next-question-btn");
  const submitBtn = document.getElementById("submit-quiz-btn");
  const statusEl = document.getElementById("quiz-status");
  const badgeEl = document.getElementById("quiz-domain-badge");
  const controls = document.getElementById("flashcard-controls");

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
    else localStorage.removeItem(STORAGE.apiKey);

    genBtn.disabled = true;
    genBtn.textContent = "Preparing questions...";
    statusEl.textContent = `Preparing questions for "${domain}"...`;
    form.innerHTML = "";
    submitBtn.hidden = true;
    if (controls) controls.hidden = true;

    try {
      const result = await fetch30DomainMCQs(domain, key);
      statusEl.textContent = `${result.notice} ${result.questions.length} questions are ready for ${domain}.`;
      renderQuizQuestions(result.questions);
    } catch (err) {
      console.error(err);
      statusEl.textContent = `Question generation failed: ${err.message}. Using the offline question bank.`;
      const fallback = generateDomainFallbackQuestions(domain);
      renderQuizQuestions(fallback);
    } finally {
      genBtn.disabled = false;
      genBtn.textContent = "Regenerate questions";
    }
  };

  genBtn.addEventListener("click", runGeneration);

  clearKeyBtn?.addEventListener("click", () => {
    localStorage.removeItem(STORAGE.apiKey);
    if (keyInput) keyInput.value = "";
    if (statusEl) statusEl.textContent = "Saved key cleared. Regenerate to use the offline question bank.";
  });

  previousBtn?.addEventListener("click", () => {
    if (currentQuestionIndex > 0) {
      currentQuestionIndex -= 1;
      renderActiveQuestion();
    }
  });

  nextBtn?.addEventListener("click", () => {
    if (currentQuestionIndex < activeQuestions.length - 1) {
      currentQuestionIndex += 1;
      renderActiveQuestion();
    }
  });

  runGeneration();

  submitBtn.addEventListener("click", () => {
    if (!activeQuestions.length) return;

    const unansweredIndex = activeAnswers.findIndex((answer) => answer === null);
    if (unansweredIndex !== -1) {
      currentQuestionIndex = unansweredIndex;
      renderActiveQuestion();
      if (statusEl) {
        statusEl.textContent = `Please answer all 30 questions. Question ${unansweredIndex + 1} is still unanswered.`;
      }
      form.querySelector(`input[name="q${unansweredIndex}"]`)?.focus({ preventScroll: true });
      return;
    }

    let score = 0;
    activeQuestions.forEach((item, idx) => {
      if (activeAnswers[idx] !== null && Number(activeAnswers[idx]) === Number(item.answerIndex)) {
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
  const timelineEl = document.getElementById("course-timeline");
  const benchmarkLink = document.getElementById("benchmark-nav-link");
  const scrollControls = document.getElementById("course-scroll-controls");
  const scrollLeftBtn = document.getElementById("scroll-courses-left");
  const scrollRightBtn = document.getElementById("scroll-courses-right");
  if (!listEl) return;

  const updateCourseScrollControls = () => {
    const maxScroll = Math.max(0, listEl.scrollWidth - listEl.clientWidth);
    const canScroll = maxScroll > 2;
    if (scrollControls) scrollControls.hidden = !canScroll;
    if (scrollLeftBtn) scrollLeftBtn.disabled = !canScroll || listEl.scrollLeft <= 1;
    if (scrollRightBtn) scrollRightBtn.disabled = !canScroll || listEl.scrollLeft >= maxScroll - 1;
  };

  const scrollCourseTrack = (direction) => {
    const firstCard = listEl.querySelector(".course-card");
    const cardGap = Number.parseFloat(getComputedStyle(listEl).columnGap) || 0;
    const distance = firstCard ? firstCard.getBoundingClientRect().width + cardGap : listEl.clientWidth;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    listEl.scrollBy({ left: distance * direction, behavior });
  };

  let pointerDrag = null;
  let suppressDragClick = false;
  listEl.addEventListener("pointerdown", (event) => {
    suppressDragClick = false;
    if (event.target.closest("a")) return;
    if (event.pointerType === "touch" || event.button !== 0) return;
    pointerDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: listEl.scrollLeft,
      moved: false
    };
    listEl.classList.add("is-dragging");
    listEl.setPointerCapture(event.pointerId);
  });
  listEl.addEventListener("pointermove", (event) => {
    if (!pointerDrag || pointerDrag.pointerId !== event.pointerId) return;
    const distance = event.clientX - pointerDrag.startX;
    if (Math.abs(distance) > 5) pointerDrag.moved = true;
    if (pointerDrag.moved) listEl.scrollLeft = pointerDrag.startScrollLeft - distance;
  });
  const finishCourseDrag = (event) => {
    if (!pointerDrag || pointerDrag.pointerId !== event.pointerId) return;
    suppressDragClick = pointerDrag.moved;
    pointerDrag = null;
    listEl.classList.remove("is-dragging");
  };
  listEl.addEventListener("pointerup", finishCourseDrag);
  listEl.addEventListener("pointercancel", finishCourseDrag);
  listEl.addEventListener(
    "click",
    (event) => {
      if (!suppressDragClick || event.detail === 0) return;
      event.preventDefault();
      event.stopPropagation();
      suppressDragClick = false;
    },
    true
  );
  scrollLeftBtn?.addEventListener("click", () => scrollCourseTrack(-1));
  scrollRightBtn?.addEventListener("click", () => scrollCourseTrack(1));
  listEl.addEventListener("scroll", updateCourseScrollControls, { passive: true });
  listEl.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      scrollCourseTrack(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  window.addEventListener("resize", updateCourseScrollControls);

  const savedDomain = getSelectedDomain();
  const defaultBenchmark = {
    source: "beginner",
    domain: savedDomain,
    score: null,
    total: 30,
    tier: "all"
  };
  let benchmark = defaultBenchmark;
  try {
    const savedBenchmark = JSON.parse(localStorage.getItem(STORAGE.benchmark) || "null");
    if (savedBenchmark && typeof savedBenchmark === "object" && !Array.isArray(savedBenchmark)) {
      benchmark = { ...defaultBenchmark, ...savedBenchmark };
    }
  } catch (err) {
    console.warn("Saved benchmark data is invalid; using the beginner path.", err);
  }
  if (benchmarkLink) benchmarkLink.hidden = benchmark.source !== "quiz";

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
      .filter((course) => course.domain === activeDomain)
      .sort((a, b) => levelOrder[a.level] - levelOrder[b.level] || a.title.localeCompare(b.title));
    const availableLevels = new Set(domainCourses.map((course) => course.level));
    let displayStartingLevel = recommendedLevel;
    let pathNote = "";

    if (!availableLevels.has(recommendedLevel)) {
      if (recommendedLevel === "beginner") {
        displayStartingLevel = availableLevels.has("intermediate") ? "intermediate" : "advanced";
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

    const coursesByLevel = {
      beginner: domainCourses.filter((course) => course.level === "beginner"),
      intermediate: domainCourses.filter((course) => course.level === "intermediate"),
      advanced: domainCourses.filter((course) => course.level === "advanced")
    };

    if (pathNoteEl) {
      pathNoteEl.textContent = pathNote;
      pathNoteEl.hidden = !pathNote;
    }

    if (!domainCourses.length) {
      if (timelineEl) timelineEl.hidden = true;
      listEl.innerHTML = `
        <div class="course-empty glass-panel">
          <h2>No courses are available for this learning path yet.</h2>
          <p>Try choosing another domain from the dashboard.</p>
        </div>`;
      return;
    }

    const levels = ["beginner", "intermediate", "advanced"];
    if (timelineEl) {
      timelineEl.hidden = false;
      timelineEl.innerHTML = levels
        .map((level, index) => {
          const levelCourses = coursesByLevel[level];
          const isActive = level === displayStartingLevel;
          return `
            <button type="button" class="timeline-step${isActive ? " active" : ""}" data-level="${level}"
              aria-pressed="${isActive}" ${levelCourses.length ? "" : "disabled"}>
              <span class="timeline-step-number">0${index + 1}</span>
              <span class="timeline-step-name">${level[0].toUpperCase() + level.slice(1)}</span>
              <span class="timeline-step-count">${levelCourses.length} ${levelCourses.length === 1 ? "course" : "courses"}</span>
              ${isActive ? '<span class="timeline-step-recommendation">Suggested start</span>' : ""}
            </button>`;
        })
        .join("");
    }

    const renderCourseLevel = (level) => {
      const courses = coursesByLevel[level];
      if (countEl) {
        countEl.textContent = `Showing ${courses.length} ${level} ${courses.length === 1 ? "course" : "courses"}`;
      }
      if (timelineEl) {
        timelineEl.querySelectorAll(".timeline-step").forEach((button) => {
          const isActive = button.dataset.level === level;
          button.classList.toggle("active", isActive);
          button.setAttribute("aria-pressed", String(isActive));
        });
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
                ? `<a class="btn btn-primary course-link" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">View course</a>`
                : `<span style="display:block;margin-top:14px;font-size:12px;color:var(--text-dim);text-align:center;">Link pending sync</span>`
            }
          </div>
        </article>`
        )
        .join("");
      listEl.scrollTo({ left: 0, behavior: "auto" });
      updateCourseScrollControls();
    };

    timelineEl?.addEventListener("click", (event) => {
      const button = event.target.closest(".timeline-step");
      if (button && !button.disabled) renderCourseLevel(button.dataset.level);
    });

    renderCourseLevel(displayStartingLevel);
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

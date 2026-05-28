import type { SessionType } from "@/types";

/** A single labelled line inside a rubric section. */
export interface RubricRow {
  label: string;
  detail: string;
}

export interface RubricSection {
  heading: string;
  rows: RubricRow[];
}

export interface Rubric {
  id: string;
  title: string;
  /** One-line summary shown inline, always visible. */
  summary: string;
  sections: RubricSection[];
}

/** A weighted grading criterion — shared by the rubric UI and the AI grading prompt. */
export interface GradingCriterion {
  name: string;
  points: number;
  description: string;
  bands: string[];
}

/** The four weighted criteria used to grade every free-response answer (0–100). */
export const FREE_RESPONSE_CRITERIA: GradingCriterion[] = [
  {
    name: "Accuracy",
    points: 40,
    description: "Whether the core content is factually correct.",
    bands: [
      "40 — every stated fact is correct",
      "30 — mostly correct; one minor error or imprecision",
      "20 — partially correct; some right, some wrong",
      "10 — a few correct elements but mostly incorrect",
      "0 — completely incorrect or off-topic",
    ],
  },
  {
    name: "Completeness",
    points: 30,
    description: "How thoroughly the answer covers the model answer's key points.",
    bands: [
      "30 — covers all key points",
      "22 — covers most key points; minor omissions",
      "15 — covers about half; noticeable gaps",
      "8 — covers only one or two key points",
      "0 — does not address the key points",
    ],
  },
  {
    name: "Terminology",
    points: 20,
    description: "Appropriate use of domain-specific vocabulary.",
    bands: [
      "20 — correct technical terms throughout",
      "15 — mostly correct; one layperson substitution",
      "10 — some correct terms; several missed",
      "5 — avoids technical terms entirely",
      "0 — misuses terms, creating confusion",
    ],
  },
  {
    name: "Depth",
    points: 10,
    description: "Whether the answer shows understanding beyond rote recall.",
    bands: [
      "10 — explains the \"why\", draws connections, or applies the concept",
      "7 — a little context beyond recall",
      "4 — pure recall; correct but mechanical",
      "0 — below surface-level understanding",
    ],
  },
];

/** Letter-grade bands — must match ScoreGauge's thresholds. */
export const GRADE_BANDS: RubricRow[] = [
  { label: "A — 90–100", detail: "Excellent — accurate, complete, and shows depth" },
  { label: "B — 80–89", detail: "Good — most points covered, minor gaps" },
  { label: "C — 70–79", detail: "Adequate — core idea correct, missing detail" },
  { label: "D — 60–69", detail: "Developing — partial understanding" },
  { label: "F — below 60", detail: "Insufficient — major gaps or errors" },
];

const selfRatedRubric: Rubric = {
  id: "self-rated",
  title: "Flashcards & Adaptive — how this works",
  summary:
    "Self-rated: you grade your own recall, and that schedules future reviews — there is no percentage score.",
  sections: [
    {
      heading: "Your rating after each card",
      rows: [
        { label: "Hard", detail: "You struggled or missed it — counts as not-yet-known." },
        { label: "Okay", detail: "You recalled it with effort — counts as a correct recall." },
        { label: "Easy", detail: "You knew it cold — counts as a correct recall." },
      ],
    },
    {
      heading: "What your rating does",
      rows: [
        { label: "Review schedule", detail: "Spaced repetition (SM-2): Hard repeats soon, Okay on the normal interval, Easy further out." },
        { label: "Adaptive mode", detail: "Cards you rate Hard reappear again later in the same session." },
        { label: "Topic proficiency", detail: "Okay/Easy count as correct toward a topic's proficiency; Hard does not." },
      ],
    },
  ],
};

const quizRubric: Rubric = {
  id: "quiz",
  title: "Multiple-Choice Quiz — how it's scored",
  summary: "Quiz score = the percentage of questions you answer correctly.",
  sections: [
    {
      heading: "Per question",
      rows: [
        { label: "Correct", detail: "Full marks. No partial credit." },
        { label: "Incorrect", detail: "Zero. The correct option is shown afterward." },
      ],
    },
    {
      heading: "Overall score",
      rows: [
        { label: "Formula", detail: "correct answers ÷ total questions × 100." },
      ],
    },
    { heading: "Letter grade", rows: GRADE_BANDS },
  ],
};

const testRubric: Rubric = {
  id: "test",
  title: "Free-Response Test — how it's scored",
  summary: "Test score = the average of each written answer's 0–100 grade.",
  sections: [
    {
      heading: "Overall score",
      rows: [
        { label: "Formula", detail: "the mean of every answer's 0–100 grade." },
        { label: "Per-answer pass", detail: "an answer counts as correct at 70 or above." },
      ],
    },
    {
      heading: "Each answer is graded 0–100 on four criteria",
      rows: FREE_RESPONSE_CRITERIA.map((c) => ({
        label: `${c.name} (${c.points} pts)`,
        detail: c.description,
      })),
    },
    { heading: "Letter grade", rows: GRADE_BANDS },
  ],
};

export const freeResponseQuestionRubric: Rubric = {
  id: "free-response-question",
  title: "How this answer was graded",
  summary: "Graded 0–100 by AI across four weighted criteria.",
  sections: FREE_RESPONSE_CRITERIA.map((c) => ({
    heading: `${c.name} — ${c.points} points`,
    rows: c.bands.map((b) => ({ label: "", detail: b })),
  })),
};

export const proficiencyRubric: Rubric = {
  id: "proficiency",
  title: "Topic Proficiency — how it's calculated",
  summary:
    "Proficiency is the share of your answers on a topic that were correct.",
  sections: [
    {
      heading: "Calculation",
      rows: [
        { label: "Per topic", detail: "correct answers ÷ total answers on that topic's questions, across every session." },
        { label: "Overall", detail: "the average proficiency across all topics — this is the dashboard ring." },
      ],
    },
    {
      heading: "Ring colour",
      rows: [
        { label: "Green", detail: "80% and above" },
        { label: "Blue", detail: "50–79%" },
        { label: "Amber", detail: "25–49%" },
        { label: "Red", detail: "below 25%" },
      ],
    },
  ],
};

export const difficultyRubric: Rubric = {
  id: "difficulty",
  title: "Question Difficulty (1–5)",
  summary: "Each question is rated 1–5 on Bloom's taxonomy.",
  sections: [
    {
      heading: "Levels",
      rows: [
        { label: "1 — Remember", detail: "recall a fact or definition" },
        { label: "2 — Understand", detail: "explain a concept in your own words" },
        { label: "3 — Apply", detail: "use the knowledge in a new context" },
        { label: "4 — Analyze", detail: "break down, compare, or troubleshoot" },
        { label: "5 — Evaluate/Create", detail: "judge tradeoffs or design a solution" },
      ],
    },
  ],
};

/** The rubric for a given study mode. */
export function getModeRubric(mode: SessionType): Rubric {
  switch (mode) {
    case "mcq":
      return quizRubric;
    case "freeResponse":
      return testRubric;
    case "flashcard":
    case "adaptive":
      return selfRatedRubric;
  }
}

export const RUBRICS = {
  selfRated: selfRatedRubric,
  quiz: quizRubric,
  test: testRubric,
  freeResponseQuestion: freeResponseQuestionRubric,
  proficiency: proficiencyRubric,
  difficulty: difficultyRubric,
};

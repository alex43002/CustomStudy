import type { APIRequestContext } from "@playwright/test";

interface GenQuestion {
  type: "flashcard" | "mcq" | "freeResponse";
  front: string;
  back: string;
  options: string[] | null;
  topicName: string;
  difficulty: number;
}

function buildQuestions(): GenQuestion[] {
  const questions: GenQuestion[] = [];
  for (let i = 1; i <= 10; i++) {
    questions.push({
      type: "flashcard",
      front: `Flashcard prompt ${i}?`,
      back: `Flashcard answer ${i}.`,
      options: null,
      topicName: "Routing",
      difficulty: 1,
    });
  }
  for (let i = 1; i <= 10; i++) {
    questions.push({
      type: "mcq",
      front: `Which option is correct for MCQ ${i}?`,
      back: `Correct ${i}`,
      options: [`Correct ${i}`, `Wrong A ${i}`, `Wrong B ${i}`, `Wrong C ${i}`],
      topicName: "Addressing",
      difficulty: 2,
    });
  }
  for (let i = 1; i <= 6; i++) {
    questions.push({
      type: "freeResponse",
      front: `Explain networking concept ${i} in detail.`,
      back: `Model answer covering concept ${i}.`,
      options: null,
      topicName: "Routing",
      difficulty: 4,
    });
  }
  return questions;
}

/** Canned generation result used to mock /api/generate in the create flow. */
export const SAMPLE_GENERATION = {
  topics: [
    { name: "Routing", subtopics: ["BGP", "OSPF", "static routes"] },
    { name: "Addressing", subtopics: ["CIDR", "subnetting", "IPv6"] },
  ],
  questions: buildQuestions(),
};

/** Seeds a study set directly via the API (no AI). Returns the new set id. */
export async function seedStudySet(
  request: APIRequestContext,
  name = "Seeded E2E Set"
): Promise<string> {
  const res = await request.post("/api/study-sets", {
    data: {
      name,
      description: "Created by an E2E test",
      sourceText: "Seed source material for E2E.",
      topics: SAMPLE_GENERATION.topics,
      questions: SAMPLE_GENERATION.questions,
    },
  });
  const body = (await res.json()) as { id: string };
  return body.id;
}

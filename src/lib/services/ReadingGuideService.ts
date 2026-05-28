import type {
  IStudySetRepository,
  ITopicRepository,
} from "@/lib/repositories/interfaces";
import { generateReadingGuide } from "@/lib/ai/readingGuide";
import { logger } from "@/lib/logger";
import type { AIUsage } from "@/lib/pricing";
import type { ReadingGuide } from "@/types";

export interface ReadingGuideState {
  guide: ReadingGuide | null;
  /** True when the source material changed after the guide was generated. */
  stale: boolean;
}

/**
 * Generates and serves the per-study-set reading guide. The guide is generated
 * on demand (one AI call), persisted as JSON on the study set, and re-served
 * for free. Staleness is detected by comparing the source character count
 * captured at generation time against the set's current source length.
 */
export class ReadingGuideService {
  constructor(
    private readonly studySets: IStudySetRepository,
    private readonly topics: ITopicRepository
  ) {}

  /** Returns the stored guide (if any) and whether the source has since changed. */
  getGuide(setId: string): ReadingGuideState {
    const set = this.studySets.getById(setId);
    if (!set) return { guide: null, stale: false };

    const raw = this.studySets.getReadingGuide(setId);
    if (!raw) return { guide: null, stale: false };

    let guide: ReadingGuide;
    try {
      guide = JSON.parse(raw) as ReadingGuide;
    } catch {
      logger.warn("readingGuide", "stored reading guide is not valid JSON", {
        setId,
      });
      return { guide: null, stale: false };
    }

    return { guide, stale: guide.sourceChars !== set.sourceText.length };
  }

  /**
   * Generates a fresh guide from the set's source material and persists it.
   * `options.onUsage` (if provided) receives the exact post-call cost so the
   * route can echo it to the client.
   */
  async generateAndSave(
    setId: string,
    options: { onUsage?: (usage: AIUsage) => void } = {}
  ): Promise<ReadingGuide> {
    const set = this.studySets.getById(setId);
    if (!set) throw new Error(`Study set not found: ${setId}`);

    const topicNames = this.topics.getForSet(setId).map((t) => t.name);
    const guide = await generateReadingGuide({
      sourceText: set.sourceText,
      topicNames,
      onUsage: options.onUsage,
    });

    this.studySets.setReadingGuide(setId, JSON.stringify(guide));
    return guide;
  }
}

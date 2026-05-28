"use client";

import { motion } from "framer-motion";
import { BookOpenText, Lightbulb, Sparkles } from "lucide-react";
import type { ReadingGuide as ReadingGuideType } from "@/types";

interface ReadingGuideProps {
  guide: ReadingGuideType;
}

/** Stable anchor id for a section, used by the table of contents. */
function sectionId(index: number): string {
  return `guide-section-${index}`;
}

/**
 * Renders a generated study guide in a reading-optimized layout: an overview,
 * a clickable table of contents, sectioned plain-language explanations with
 * key terms and a worked example, and a closing list of key takeaways.
 */
export function ReadingGuide({ guide }: ReadingGuideProps) {
  return (
    <div className="space-y-8">
      {/* Overview */}
      <div className="glass rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-2">
          <BookOpenText className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Overview</h2>
        </div>
        <p className="text-sm text-foreground/80 leading-relaxed">
          {guide.overview}
        </p>
      </div>

      {/* Table of contents */}
      {guide.sections.length > 1 && (
        <nav className="glass rounded-2xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-3">
            In this guide
          </p>
          <ol className="space-y-1.5">
            {guide.sections.map((section, i) => (
              <li key={i}>
                <a
                  href={`#${sectionId(i)}`}
                  className="text-sm text-primary hover:underline cursor-pointer"
                >
                  {i + 1}. {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Sections */}
      {guide.sections.map((section, i) => (
        <motion.section
          key={i}
          id={sectionId(i)}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: Math.min(i * 0.04, 0.3) }}
          className="scroll-mt-20 space-y-4"
        >
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-foreground">
              {section.heading}
            </h2>
            {section.summary && (
              <p className="text-sm italic text-muted-foreground mt-1">
                {section.summary}
              </p>
            )}
          </div>

          <div className="space-y-3">
            {section.explanation
              .split(/\n{2,}/)
              .map((para) => para.trim())
              .filter((para) => para.length > 0)
              .map((para, p) => (
                <p
                  key={p}
                  className="text-sm leading-relaxed text-foreground/85"
                >
                  {para}
                </p>
              ))}
          </div>

          {section.keyTerms.length > 0 && (
            <div className="glass rounded-xl p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2.5">
                Key terms
              </p>
              <dl className="space-y-2">
                {section.keyTerms.map((t, k) => (
                  <div key={k} className="text-sm leading-relaxed">
                    <dt className="inline font-medium text-foreground">
                      {t.term}
                    </dt>
                    <dd className="inline text-foreground/70">
                      {" "}
                      — {t.definition}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {section.example && (
            <div className="rounded-xl border-l-2 border-primary/50 bg-primary/[0.04] px-4 py-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Lightbulb className="h-3.5 w-3.5 text-primary" />
                <p className="text-xs font-semibold text-primary">Example</p>
              </div>
              <p className="text-sm leading-relaxed text-foreground/80">
                {section.example}
              </p>
            </div>
          )}
        </motion.section>
      ))}

      {/* Key takeaways */}
      {guide.keyTakeaways.length > 0 && (
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Key takeaways
            </h2>
          </div>
          <ul className="space-y-2">
            {guide.keyTakeaways.map((t, i) => (
              <li
                key={i}
                className="flex gap-2.5 text-sm leading-relaxed text-foreground/85"
              >
                <span className="mt-0.5 flex-shrink-0 text-primary">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

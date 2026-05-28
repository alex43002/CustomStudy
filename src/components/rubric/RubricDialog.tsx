"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import type { Rubric } from "@/lib/rubrics";

interface RubricDialogProps {
  rubric: Rubric;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RubricDialog({ rubric, open, onOpenChange }: RubricDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass border-white/10 max-w-lg max-h-[80vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle>{rubric.title}</DialogTitle>
          <DialogDescription>{rubric.summary}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-1">
          {rubric.sections.map((section) => (
            <div key={section.heading}>
              <h4 className="text-sm font-semibold text-foreground mb-2">
                {section.heading}
              </h4>
              <div className="space-y-1.5">
                {section.rows.map((row, i) => (
                  <div key={`${row.label}-${i}`} className="flex gap-3 text-xs">
                    {row.label && (
                      <span className="font-medium text-foreground min-w-[116px] flex-shrink-0">
                        {row.label}
                      </span>
                    )}
                    <span className="text-muted-foreground flex-1 leading-relaxed">
                      {row.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

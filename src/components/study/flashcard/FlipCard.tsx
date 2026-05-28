"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface FlipCardProps {
  flipped: boolean;
  onFlip: () => void;
  front: React.ReactNode;
  back: React.ReactNode;
  className?: string;
}

/**
 * Controlled 3D flip card. The parent owns the flipped state so the card can
 * be flipped by click or by keyboard shortcut.
 */
export function FlipCard({ flipped, onFlip, front, back, className }: FlipCardProps) {
  return (
    <div
      className={cn("perspective-1200 cursor-pointer select-none", className)}
      onClick={onFlip}
    >
      <motion.div
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
        className="preserve-3d relative w-full"
        style={{ transformStyle: "preserve-3d" }}
      >
        <div
          className="backface-hidden w-full"
          style={{ backfaceVisibility: "hidden" }}
        >
          {front}
        </div>
        <div
          className="backface-hidden absolute inset-0"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          {back}
        </div>
      </motion.div>
    </div>
  );
}

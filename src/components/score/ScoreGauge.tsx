"use client";

import { useEffect, useRef } from "react";

interface ScoreGaugeProps {
  score: number; // 0–100
  size?: number;
}

export function ScoreGauge({ score, size = 140 }: ScoreGaugeProps) {
  const circleRef = useRef<SVGCircleElement>(null);
  const strokeWidth = 10;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.min(100, Math.max(0, score));

  const color =
    clampedScore >= 80 ? "#22c55e"
    : clampedScore >= 60 ? "#3b82f6"
    : clampedScore >= 40 ? "#f59e0b"
    : "#ef4444";

  const grade =
    clampedScore >= 90 ? "A"
    : clampedScore >= 80 ? "B"
    : clampedScore >= 70 ? "C"
    : clampedScore >= 60 ? "D"
    : "F";

  useEffect(() => {
    const circle = circleRef.current;
    if (!circle) return;
    const target = circumference * (1 - clampedScore / 100);
    requestAnimationFrame(() => {
      circle.style.transition = "stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1)";
      circle.style.strokeDashoffset = String(target);
    });
  }, [clampedScore, circumference]);

  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        style={{ transform: "rotate(-90deg)" }}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth={strokeWidth}
        />
        <circle
          ref={circleRef}
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-foreground">{clampedScore}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
        <span className="text-sm font-semibold mt-0.5" style={{ color }}>
          {grade}
        </span>
      </div>
    </div>
  );
}

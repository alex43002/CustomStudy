"use client";

import { useEffect, useRef } from "react";

interface ProgressRingProps {
  value: number; // 0.0–1.0
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export function ProgressRing({
  value,
  size = 48,
  strokeWidth = 3.5,
  className,
}: ProgressRingProps) {
  const circleRef = useRef<SVGCircleElement>(null);
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedValue = Math.min(1, Math.max(0, value));

  const color =
    clampedValue >= 0.8
      ? "#22c55e"
      : clampedValue >= 0.5
      ? "#3b82f6"
      : clampedValue >= 0.25
      ? "#f59e0b"
      : "#ef4444";

  useEffect(() => {
    const circle = circleRef.current;
    if (!circle) return;

    const targetOffset = circumference * (1 - clampedValue);
    circle.style.transition = "stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)";
    circle.style.strokeDashoffset = String(targetOffset);
  }, [clampedValue, circumference]);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className={className}
      style={{ transform: "rotate(-90deg)" }}
    >
      {/* Track */}
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.06)"
        strokeWidth={strokeWidth}
      />
      {/* Progress */}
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
        strokeDashoffset={circumference} // starts at 0, animates to target
      />
    </svg>
  );
}

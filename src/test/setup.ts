import "@testing-library/jest-dom/vitest";
import { MotionGlobalConfig } from "framer-motion";

// Disable Framer Motion animations so component tests assert final state directly.
MotionGlobalConfig.skipAnimations = true;

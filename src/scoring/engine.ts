import { WEIGHTS, type DimensionScores } from "./dimensions.js";

export type Grade = "A" | "B" | "C" | "D" | "F";

export function computeComposite(scores: DimensionScores): number {
  const composite =
    scores.security * WEIGHTS.security +
    scores.reliability * WEIGHTS.reliability +
    scores.documentation * WEIGHTS.documentation +
    scores.maintenance * WEIGHTS.maintenance +
    scores.design * WEIGHTS.design +
    scores.ecosystem * WEIGHTS.ecosystem;

  return Math.round(composite);
}

export function assignGrade(composite: number): Grade {
  if (composite >= 80) return "A";
  if (composite >= 60) return "B";
  if (composite >= 40) return "C";
  if (composite >= 20) return "D";
  return "F";
}

export function getRecommendation(grade: Grade): string {
  switch (grade) {
    case "A": return "USE";
    case "B": return "USE_WITH_CAUTION";
    case "C": return "USE_WITH_CAUTION";
    case "D": return "AVOID";
    case "F": return "AVOID";
  }
}

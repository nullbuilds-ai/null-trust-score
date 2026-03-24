import type { DimensionScores } from "./dimensions.js";

interface DiscoveryQueueEntry {
  name: string;
  description: string;
  downloads_weekly: number;
  github_url: string;
  github_stars: number;
  npm_url: string;
  first_party: boolean;
  days_since_update: number;
  score: number;
}

export function autoScore(entry: DiscoveryQueueEntry): DimensionScores {
  // Auto-scoring uses only publicly available signals.
  // Security, reliability, and design get baseline scores
  // since we haven't done a deep code review.

  const maintenance = scoreMaintenance(entry.days_since_update, entry.first_party);
  const ecosystem = scoreEcosystem(entry.downloads_weekly, entry.github_stars, entry.first_party);

  // Unreviewed dimensions get a neutral 50 (unknown)
  return {
    security: 50,
    reliability: 50,
    documentation: 50,
    maintenance,
    design: 50,
    ecosystem,
  };
}

function scoreMaintenance(daysSinceUpdate: number, firstParty: boolean): number {
  let score = 50;

  // Recency of last update
  if (daysSinceUpdate <= 7) score += 30;
  else if (daysSinceUpdate <= 30) score += 20;
  else if (daysSinceUpdate <= 90) score += 5;
  else if (daysSinceUpdate <= 180) score -= 10;
  else score -= 25;

  // First-party bonus (maintained by protocol authors)
  if (firstParty) score += 15;

  return clamp(score);
}

function scoreEcosystem(weeklyDownloads: number, stars: number, firstParty: boolean): number {
  let score = 30;

  // Download tiers
  if (weeklyDownloads >= 100000) score += 35;
  else if (weeklyDownloads >= 50000) score += 25;
  else if (weeklyDownloads >= 10000) score += 15;
  else if (weeklyDownloads >= 1000) score += 5;

  // Star tiers
  if (stars >= 10000) score += 20;
  else if (stars >= 1000) score += 10;
  else if (stars >= 100) score += 5;

  // First-party signal
  if (firstParty) score += 10;

  return clamp(score);
}

function clamp(score: number): number {
  return Math.max(0, Math.min(100, score));
}

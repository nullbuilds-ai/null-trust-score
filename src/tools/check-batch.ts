import { z } from "zod";
import { getServerScoresBatch } from "../db/client.js";

export const checkBatchSchema = z.object({
  server_ids: z.array(z.string()).max(25).describe(
    "Array of npm package names or GitHub repos to check (max 25)"
  ),
});

export function checkBatch(args: z.infer<typeof checkBatchSchema>) {
  const { found, unknown } = getServerScoresBatch(args.server_ids);

  return {
    checked: args.server_ids.length,
    found: found.length,
    unknown_count: unknown.length,
    servers: found.map(r => ({
      server_id: r.id,
      name: r.name,
      composite_score: r.composite_score,
      grade: r.grade,
      dimensions: {
        security: r.security,
        reliability: r.reliability,
        documentation: r.documentation,
        maintenance: r.maintenance,
        design: r.design,
        ecosystem: r.ecosystem,
      },
      scoring_version: r.scoring_version,
    })),
    unknown_servers: unknown,
  };
}

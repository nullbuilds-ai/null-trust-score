import { z } from "zod";
import { getFlaggedServers } from "../db/client.js";

export const listFlaggedSchema = z.object({
  limit: z.number().min(1).max(50).optional().default(20).describe("Max results (default 20)"),
});

export function listFlagged(args: z.infer<typeof listFlaggedSchema>) {
  const results = getFlaggedServers(args.limit);

  return {
    count: results.length,
    flagged_servers: results.map(r => ({
      server_id: r.id,
      name: r.name,
      description: r.description,
      composite_score: r.composite_score,
      grade: r.grade,
      security: r.security,
      reliability: r.reliability,
    })),
    message: results.length === 0
      ? "No servers currently flagged as D or F grade."
      : `${results.length} server(s) flagged as risky. Review before connecting.`,
  };
}

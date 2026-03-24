import { z } from "zod";
import { searchServers as dbSearch } from "../db/client.js";

export const searchServersSchema = z.object({
  query: z.string().optional().describe("Search term (matches name, description, author)"),
  min_score: z.number().min(0).max(100).optional().describe("Minimum composite score (0-100)"),
  grade: z.string().optional().describe("Filter by grade: A, B, C, D, or F"),
  limit: z.number().min(1).max(50).optional().default(20).describe("Max results (default 20, max 50)"),
  offset: z.number().min(0).optional().default(0).describe("Pagination offset"),
});

export function searchServers(args: z.infer<typeof searchServersSchema>) {
  const results = dbSearch(args.query, args.min_score, args.grade, args.limit, args.offset);

  return {
    count: results.length,
    servers: results.map(r => ({
      server_id: r.id,
      name: r.name,
      description: r.description,
      author: r.author,
      composite_score: r.composite_score,
      grade: r.grade,
      scoring_version: r.scoring_version,
    })),
  };
}

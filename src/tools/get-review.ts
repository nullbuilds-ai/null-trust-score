import { z } from "zod";
import { getReview as dbGetReview } from "../db/client.js";

export const getReviewSchema = z.object({
  server_id: z.string().describe("npm package name or GitHub repo"),
});

export function getReviewTool(args: z.infer<typeof getReviewSchema>) {
  const review = dbGetReview(args.server_id);

  if (!review) {
    return {
      server_id: args.server_id,
      has_review: false,
      message: `No detailed review exists for '${args.server_id}'. It may only have an auto-generated score based on public signals.`,
    };
  }

  let findings = [];
  try {
    findings = JSON.parse(review.findings_json || "[]");
  } catch {
    findings = [];
  }

  return {
    server_id: review.server_id,
    has_review: true,
    review_id: review.id,
    summary: review.summary,
    findings,
    recommendation: review.recommendation,
    reviewed_at: review.reviewed_at,
    published_url: review.published_url,
  };
}

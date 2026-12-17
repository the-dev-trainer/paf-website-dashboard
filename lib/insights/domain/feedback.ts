import type { ClientPack, TrainingSession } from "../types";

/**
 * Client feedback on each training session. Coaches only record the session:
 * the client alone answers and rates their coach, in their space.
 * The rating is out of 10:
 *   1 to 5   not good
 *   6 to 8   normal
 *   9 and 10 good
 */

export const FEEDBACK_TEXT_MAX = 1000;

/** The client still has to give their feedback. Not asked any more once they signed the recap of the pack. */
export const awaitsFeedback = (s: Pick<TrainingSession, "status" | "clientSignedAt">, pack: Pick<ClientPack, "recapClientSignedAt"> | undefined) =>
  s.status === "completed" && !s.clientSignedAt && !pack?.recapClientSignedAt;

/** Ratings at or below this alert the coaches. */
export const LOW_RATING_MAX = 5;

export type RatingLevel = "bad" | "normal" | "good";

export function ratingLevel(rating: number): RatingLevel {
  if (rating >= 9) return "good";
  if (rating >= 6) return "normal";
  return "bad";
}

export const RATING_LABEL: Record<RatingLevel, string> = {
  bad: "Pas satisfait",
  normal: "Correct",
  good: "Très satisfait",
};

export const isRating = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 10;

/** Average of the ratings given, rounded to one decimal; null when there is none. */
export function averageRating(ratings: (number | null)[]): number | null {
  const given = ratings.filter((r): r is number => r !== null);
  if (given.length === 0) return null;
  return Math.round((given.reduce((a, b) => a + b, 0) / given.length) * 10) / 10;
}

/** A coach gets a new score each time this many clients' reviews are signed. */
export const SCORE_EVERY = 10;

export type CoachScore = {
  /** 1 for the first ten signed reviews, 2 for the next ten… */
  number: number;
  average: number;
  /** When the tenth review was signed. */
  reachedAt: string;
};

/**
 * The scores of one coach: the average of each block of ten signed reviews,
 * in the order the clients signed them. Signed reviews are locked, so a score
 * never changes afterwards. `pending`: reviews counting towards the next score.
 */
export function coachScores(signed: { id: string; rating: number; signedAt: string }[]): { scores: CoachScore[]; pending: number } {
  const ordered = [...signed].sort((a, b) => a.signedAt.localeCompare(b.signedAt) || a.id.localeCompare(b.id));
  const scores: CoachScore[] = [];
  for (let end = SCORE_EVERY; end <= ordered.length; end += SCORE_EVERY) {
    const block = ordered.slice(end - SCORE_EVERY, end);
    scores.push({ number: end / SCORE_EVERY, average: averageRating(block.map((r) => r.rating))!, reachedAt: block[SCORE_EVERY - 1].signedAt });
  }
  return { scores, pending: ordered.length % SCORE_EVERY };
}

/**
 * Client feedback collected after each training session.
 * The client rates their coach out of 10:
 *   1 to 5   not good
 *   6 to 8   normal
 *   9 and 10 good
 */

export const FEEDBACK_TEXT_MAX = 1000;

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

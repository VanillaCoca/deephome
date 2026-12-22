/**
 * The things people ask for most, each shown as a small object beside the search. An object writes its words into
 * the sentence. It appears only while an available home has it, so no object starts a search that cannot succeed.
 */
import { today, type Catalog } from "./search";

export interface Wish { object: string; words: string }

const wishes: Wish[] = [
  { object: "bed", words: "two bedrooms" },
  { object: "balcony", words: "a balcony" },
  { object: "desk", words: "a place to work" },
  { object: "dog", words: "room for a dog" },
  { object: "yard", words: "a yard" },
  { object: "car", words: "parking" },
];

export const availableWishes = ({ searchHomes }: Catalog = today) =>
  wishes.filter(({ words }) => searchHomes(new URLSearchParams({ q: words, limit: "1" })).available.total > 0);

/** Whole words only: "a yard" is not in "a yardstick". */
const find = (words: string) => new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, "iu");
export const hasWish = (sentence: string, words: string) => find(words).test(sentence);

/** Adds the words to the sentence, or takes them out again. */
export function toggleWish(sentence: string, words: string) {
  const now = sentence.trim();
  const next = hasWish(now, words) ? now.replace(new RegExp(`\\s*,?\\s*${find(words).source}`, "iu"), "").replace(/^[\s,]+/, "")
    : now ? `${now.replace(/[\s,.]+$/, "")}, ${words}` : words;
  return next.charAt(0).toUpperCase() + next.slice(1);
}

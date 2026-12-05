import { CLUE_DICTIONARY } from "../crossword/puzzles";
import { SHARED_ENGLISH_LEXICON } from "../englishLexicon";
import { getSolutionPool } from "../wordle/words";
import type { CrossplayDictionaryMode } from "./types";

function buildCrossplayDictionary(): Set<string> {
  const dict = new Set<string>(SHARED_ENGLISH_LEXICON);

  for (const entry of CLUE_DICTIONARY) {
    dict.add(entry.word.toUpperCase());
  }
  for (const len of [4, 5, 6, 7] as const) {
    for (const w of getSolutionPool(len)) {
      dict.add(w.toUpperCase());
    }
  }

  return dict;
}

export const CROSSPLAY_DICTIONARY: ReadonlySet<string> = buildCrossplayDictionary();
export const CROSSPLAY_WORD_LIST: readonly string[] = Array.from(CROSSPLAY_DICTIONARY);

export function isValidCrossplayWord(
  word: string,
  mode: CrossplayDictionaryMode
): boolean {
  const clean = word.trim().toUpperCase();
  if (clean.length < 2 || !/^[A-Z]+$/.test(clean)) return false;
  if (mode === "casual") return true;
  return CROSSPLAY_DICTIONARY.has(clean);
}

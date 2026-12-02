import type { TClip } from "./model";



/**
 * Splits a search into lowercase words. A leading `#` is dropped, so `#work` finds the `work` tag.
 *
 * @param term The search as typed.
 * @returns The words, none of them empty.
 */
export function searchWords(term: string): Array<string> {
  return term.toLowerCase().split(/\s/u).map(word => word.replace(/^#/u, "")).filter(word => word.length > 0);
}

/**
 * Tells whether a clip matches a search: every word has to appear in its
 * title, its tags or its content. A sensitive clip's content is hidden, so
 * it isn't searched.
 *
 * @param clip The clip.
 * @param term The search as typed.
 * @returns Whether the clip matches; every clip matches an empty search.
 */
export function matchesSearch(clip: Pick<TClip, "title" | "content" | "tags" | "sensitive">, term: string): boolean {
  return matchesWords(clip, searchWords(term));
}

/**
 * Tells whether every word appears in a clip's title, tags or content (not a sensitive one's).
 *
 * @param clip The clip.
 * @param words The search's words.
 * @returns Whether the clip matches.
 */
function matchesWords(clip: Pick<TClip, "title" | "content" | "tags" | "sensitive">, words: ReadonlyArray<string>): boolean {
  const fields = [clip.title, ...clip.tags, ...(clip.sensitive ? [] : [clip.content])].map(field => field.toLowerCase());

  return words.every(word => fields.some(field => field.includes(word)));
}

/**
 * Keeps the clips that match a search, in their order.
 *
 * @param clips The clips.
 * @param term The search as typed.
 * @returns The matching clips.
 */
export function searchClips<T extends Pick<TClip, "title" | "content" | "tags" | "sensitive">>(clips: ReadonlyArray<T>, term: string): Array<T> {
  const words = searchWords(term);

  return clips.filter(clip => matchesWords(clip, words));
}

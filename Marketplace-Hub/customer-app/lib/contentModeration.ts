import Filter from 'leo-profanity';

// Configure profanity filter once for the app.
// Use built‑in English dictionary and allow optional extension in the future.
const profanityFilter = (() => {
  const f = Filter;
  // Ensure we start from a known base list
  f.clearList();
  f.add(f.getDictionary('en'));
  return f;
})();

export function containsObjectionableContent(text: string | null | undefined): boolean {
  if (!text) return false;
  return profanityFilter.check(text);
}

// Optional helper if you ever want to mask content instead of blocking it.
export function cleanObjectionableContent(text: string | null | undefined): string {
  if (!text) return '';
  return profanityFilter.clean(text);
}


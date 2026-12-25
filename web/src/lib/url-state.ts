/**
 * What someone picked on a page (a view, a filter, a sort), kept in the address
 * so that links, refresh and Back all bring it back.
 *
 * Pages are built ahead of time and can't see the query, so read this in a layout
 * effect, not while rendering. Null removes a value: leave defaults out.
 */
export function readUrl(): URLSearchParams {
  return new URLSearchParams(window.location.search);
}

export function writeUrl(values: Record<string, string | null>): void {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(values)) {
    if (value === null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  if (url.href !== window.location.href) window.history.replaceState(null, "", url);
}

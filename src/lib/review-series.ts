import type { CollectionEntry } from 'astro:content';

type ReviewEntry = CollectionEntry<'reviews'>;

export function extractReviewBlurb(body?: string): string | undefined {
  if (!body) return undefined;

  const lines = body.split(/\r?\n/);
  const blurbStart = lines.findIndex((line) => /^##\s+Blurb\s*$/i.test(line));
  if (blurbStart === -1) return undefined;

  const nextHeading = lines.findIndex(
    (line, index) => index > blurbStart && /^#{1,6}\s+/.test(line),
  );
  const markdown = lines
    .slice(blurbStart + 1, nextHeading === -1 ? undefined : nextHeading)
    .join('\n');

  const text = markdown
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/[*_~`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return text || undefined;
}

/**
 * For sequel entries, use the series_order 1 entry as the fallback source
 * for inheritable fields that were omitted from the sequel's front matter.
 */
export function resolveSeriesReviewData(
  entry: ReviewEntry,
  allEntries: ReviewEntry[],
) {
  const seriesSource =
    entry.data.series_order != null && entry.data.series_order > 1
      ? allEntries.find(
          (candidate) =>
            candidate.id !== entry.id &&
            candidate.data.series_name === entry.data.series_name &&
            candidate.data.tags.includes('series'),
        ) ??
        allEntries.find(
          (candidate) =>
            candidate.id !== entry.id &&
            candidate.data.series_name === entry.data.series_name &&
            candidate.data.series_order === 1,
        )
      : undefined;

  const inherited = entry.data._seriesInheritedFields;
  const first = seriesSource?.data;
  const links = Object.fromEntries(
    Object.entries(entry.data.links).flatMap(([key, link]) => {
      const resolvedLink =
        typeof link === 'string' && link.trim() !== ''
          ? link
          : first?.links[key];

      return typeof resolvedLink === 'string' && resolvedLink.trim() !== ''
        ? [[key, resolvedLink]]
        : [];
    }),
  );

  return {
    ...entry.data,
    links,
    description:
      inherited.description && first ? first.description : entry.data.description,
    review: inherited.review && first ? first.review : entry.data.review,
    serieswordcount:
      inherited.serieswordcount && first
        ? first.serieswordcount
        : entry.data.serieswordcount,
    tags: inherited.tags && first 
      ? first.tags.filter((tag) => tag !== 'series')
      : entry.data.tags,
    search_terms:
      inherited.search_terms && first ? first.search_terms : entry.data.search_terms,
    read_through:
      inherited.read_through && first ? first.read_through : entry.data.read_through,
  };
}

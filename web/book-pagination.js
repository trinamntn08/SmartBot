const graphemes = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;

export function pageStarts(text, fits) {
  const starts = [0];
  if (!text || (text.length <= 256 && fits(text))) return starts;

  const boundaries = [0];
  for (const part of graphemes?.segment(text) ?? text) {
    boundaries.push(boundaries.at(-1) + (part.segment ?? part).length);
  }

  let first = 0;
  let span = 256;
  const end = boundaries.length - 1;
  while (first < end) {
    const start = boundaries[first];
    let low = first + 1;
    let high = Math.min(end, first + span);
    // A single grapheme must make progress, even in a viewport shorter than a line.
    let last = low;
    // Measure around one page of text before trying larger samples.
    while (fits(text.slice(start, boundaries[high]))) {
      if (high === end) return starts;
      last = high;
      low = high + 1;
      high = Math.min(end, first + 2 * (high - first));
    }
    high -= 1;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      if (fits(text.slice(start, boundaries[middle]))) {
        last = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    if (last === end) break;
    span = last - first + 1;

    // Move a partial word to the next page when there is a usable break before it.
    if (/\S/.test(text[boundaries[last]])) {
      let wordStart = last;
      while (wordStart > first && /\S/.test(text[boundaries[wordStart] - 1])) wordStart -= 1;
      if (wordStart > first && /\S/.test(text.slice(start, boundaries[wordStart]))) last = wordStart;
    }
    first = last;
    starts.push(boundaries[first]);
  }
  return starts;
}

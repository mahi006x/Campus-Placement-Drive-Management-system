/**
 * Split text into overlapping chunks preferring paragraph and sentence boundaries.
 * @param {string} text
 * @param {{ chunkSize?: number, overlap?: number }} [options]
 * @returns {string[]}
 */
function chunkText(text, { chunkSize = 700, overlap = 100 } = {}) {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return [];
  }

  if (normalized.length <= chunkSize) {
    return [normalized];
  }

  const safeOverlap = Math.min(Math.max(overlap, 0), Math.floor(chunkSize / 2));
  const chunks = [];
  let start = 0;

  while (start < normalized.length) {
    let end = Math.min(start + chunkSize, normalized.length);

    if (end < normalized.length) {
      const windowText = normalized.slice(start, end);
      const minBreak = Math.floor(chunkSize * 0.5);

      // Prefer paragraph boundary
      const paraBreak = windowText.lastIndexOf('\n\n');
      if (paraBreak >= minBreak) {
        end = start + paraBreak;
      } else {
        // Fallback to sentence boundary
        const sentenceMatches = [...windowText.matchAll(/[.!?](?:\s|\n|$)/g)];
        const lastSentence = sentenceMatches.length > 0
          ? sentenceMatches[sentenceMatches.length - 1]
          : null;

        if (lastSentence && lastSentence.index >= minBreak) {
          end = start + lastSentence.index + 1;
        } else {
          // Fallback to newline or space
          const newlineBreak = windowText.lastIndexOf('\n');
          const spaceBreak = windowText.lastIndexOf(' ');
          if (newlineBreak >= minBreak) {
            end = start + newlineBreak;
          } else if (spaceBreak >= minBreak) {
            end = start + spaceBreak;
          }
        }
      }
    }

    const piece = normalized.slice(start, end).trim();
    if (piece) {
      chunks.push(piece);
    }

    if (end >= normalized.length) {
      break;
    }

    const nextStart = end - safeOverlap;
    start = nextStart > start ? nextStart : end;
  }

  return chunks;
}

module.exports = { chunkText };

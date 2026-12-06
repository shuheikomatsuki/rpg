export const fontSize = 16;
export const messageColumns = 24;
export const messageWidth = messageColumns * fontSize;
export const messageLines = 3;

export const noLineStart: ReadonlySet<string> = new Set('、。，．,.・：；:;!?！？）)」』】〕〉》ー～…‥ぁぃぅぇぉっゃゅょゎゕゖァィゥェォッャュョヮヵヶ々ゝゞヽヾ');
export const noLineEnd: ReadonlySet<string> = new Set('（(「『【〔〈《');

const segmenter = new Intl.Segmenter('ja', { granularity: 'word' });
const hiraganaOnly = /^[ぁ-ゟ]+$/u;

export function charWidth(c: string): number {
  const code = c.codePointAt(0) ?? 0;
  if (code <= 0xff) return fontSize / 2;
  if (code >= 0xff61 && code <= 0xff9f) return fontSize / 2;
  return fontSize;
}

export function textWidth(text: string): number {
  let w = 0;
  for (const c of text) w += charWidth(c);
  return w;
}

export interface WordSpan {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly wordLike: boolean;
}

export function wordSpans(text: string): WordSpan[] {
  return [...segmenter.segment(text)].map((s) => ({ start: s.index, end: s.index + s.segment.length, text: s.segment, wordLike: s.isWordLike === true }));
}

interface Chunk {
  readonly parts: string[];
}

function chunksOf(paragraph: string): Chunk[] {
  const chunks: Chunk[] = [];
  for (const { text } of wordSpans(paragraph)) {
    const last = chunks[chunks.length - 1];
    const lastText = last?.parts.join('') ?? '';
    const first = [...text][0] ?? '';
    const prevEnd = [...lastText].pop() ?? '';
    const join = last !== undefined && (noLineStart.has(first) || noLineEnd.has(prevEnd) || /^\s+$/u.test(text) || (hiraganaOnly.test(text) && /\p{L}/u.test(prevEnd)));
    if (join) last.parts.push(text);
    else chunks.push({ parts: [text] });
  }
  return chunks;
}

function splitByChars(text: string, maxWidth: number, firstLineRoom: number): string[] {
  const chars = [...text];
  const lines: string[] = [];
  let room = firstLineRoom;
  let line: string[] = [];
  let w = 0;
  for (const c of chars) {
    const cw = charWidth(c);
    if (w + cw > room && line.length > 0) {
      if (noLineStart.has(c) && line.length > 1) {
        const moved = line.pop() ?? '';
        lines.push(line.join(''));
        line = [moved];
        w = charWidth(moved);
      } else {
        lines.push(line.join(''));
        line = [];
        w = 0;
      }
      room = maxWidth;
    }
    line.push(c);
    w += cw;
  }
  lines.push(line.join(''));
  return lines;
}

export function layoutParagraph(paragraph: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  const place = (piece: string) => {
    if (textWidth(line + piece.trimEnd()) <= maxWidth) {
      line += piece;
      return;
    }
    if (line.trim() !== '') {
      lines.push(line.trimEnd());
      line = '';
    }
    const trimmed = line === '' ? piece.trimStart() : piece;
    if (textWidth(trimmed.trimEnd()) <= maxWidth) {
      line = trimmed;
      return;
    }
    const pieces = splitByChars(trimmed, maxWidth, maxWidth);
    lines.push(...pieces.slice(0, -1));
    line = pieces[pieces.length - 1] ?? '';
  };
  for (const chunk of chunksOf(paragraph)) {
    const whole = chunk.parts.join('');
    const width = textWidth(whole.trimEnd());
    if (width <= maxWidth && (width <= maxWidth / 2 || textWidth(line + whole.trimEnd()) <= maxWidth || line.trim() === '')) {
      place(whole);
      continue;
    }
    for (const part of chunk.parts) place(part);
  }
  lines.push(line.trimEnd());
  return lines;
}

export function layoutText(text: string, maxWidth: number = messageWidth): string[] {
  return text.split('\n').flatMap((p) => layoutParagraph(p, maxWidth));
}

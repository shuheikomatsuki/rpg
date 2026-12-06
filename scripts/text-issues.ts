import { layoutParagraph, messageLines, messageWidth, noLineEnd, noLineStart, textWidth, wordSpans } from '../src/game/text/layout.ts';

const minLastLineChars = 3;

function lineStarts(paragraph: string, lines: readonly string[]): number[] {
  const starts: number[] = [];
  let cursor = 0;
  for (const line of lines) {
    const at = paragraph.indexOf(line, cursor);
    starts.push(at < 0 ? cursor : at);
    cursor = (at < 0 ? cursor : at) + line.length;
  }
  return starts;
}

export function pageIssues(page: string): string[] {
  const issues: string[] = [];
  const shown: string[] = [];
  for (const paragraph of page.split('\n')) {
    const lines = layoutParagraph(paragraph, messageWidth);
    const starts = lineStarts(paragraph, lines);
    const spans = wordSpans(paragraph).filter((s) => s.wordLike);
    lines.forEach((line, i) => {
      const n = shown.length + 1;
      shown.push(line);
      const chars = [...line];
      const first = chars[0] ?? '';
      const last = chars[chars.length - 1] ?? '';
      if (textWidth(line) > messageWidth) issues.push(`${n}行目が窓の幅（${messageWidth}px）を超える（${textWidth(line)}px）: 「${line}」`);
      if (i > 0 && noLineStart.has(first)) issues.push(`${n}行目の頭に「${first}」が来る: 「${line}」`);
      if (i < lines.length - 1 && noLineEnd.has(last)) issues.push(`${n}行目の終わりに「${last}」が来る: 「${line}」`);
      if (i > 0) {
        const at = starts[i] ?? 0;
        const cut = spans.find((s) => s.start < at && at < s.end);
        if (cut) issues.push(`${n - 1}行目と${n}行目の間で、単語「${cut.text}」が途中で切れる: 「${lines[i - 1] ?? ''}／${line}」`);
      }
      if (i > 0 && i === lines.length - 1 && chars.length < minLastLineChars) issues.push(`最後の${n}行目が${chars.length}文字だけになる: 「${lines[i - 1] ?? ''}／${line}」`);
    });
  }
  if (shown.length > messageLines) issues.push(`${shown.length}行あり、窓の${messageLines}行に収まらない: 「${shown.join('／')}」`);
  return issues;
}

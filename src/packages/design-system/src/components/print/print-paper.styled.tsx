import { styled } from 'next-yak';

export const PrintPaperRoot = styled.div<{ $width: number; $height: number; $pageHeight: number }>`
  --print-area-width: ${({ $width }) => `${$width}mm`};
  --print-area-height: ${({ $height }) => `${$height}mm`};
  --print-page-height: ${({ $pageHeight }) => `${$pageHeight}mm`};

  color-scheme: light;
  print-color-adjust: exact;

  --bg: var(--print-paper);
  --surface: var(--print-paper);
  --surface-2: var(--print-fill);
  --surface-3: var(--print-fill);
  --border: var(--print-card-border);
  --border-strong: var(--print-frame-border);
  --divider: var(--print-divider);
  --header-bg: var(--print-header-bg);
  --header-text: var(--print-header-text);
  --header-padding: var(--print-header-padding);
  --font-heading: var(--print-heading-font);
  --text: var(--print-ink);
  --text-2: var(--print-ink);
  --muted: var(--print-ink-muted);
  --accent-text: var(--print-ink);

  width: max-content;
  margin: 0 auto;
  color: var(--print-ink);
  font-family: var(--font-sans);
`;

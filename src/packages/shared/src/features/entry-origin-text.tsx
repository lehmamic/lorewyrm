import { OriginText } from './feature-row.styled';

export function EntryOriginText({ from, detail }: { from: string; detail?: string | null }) {
  return <OriginText>{detail ? `${from} · ${detail}` : from}</OriginText>;
}

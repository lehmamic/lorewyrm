import type { EntryFact } from '../../compendium/entry-fact';
import { PrintCardFacts as PrintCardFactsRoot } from './print-card-content.styled';

export function PrintCardFacts({ facts }: { facts: readonly EntryFact[] }) {
  if (facts.length === 0) {
    return null;
  }
  return (
    <PrintCardFactsRoot>
      {facts.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </PrintCardFactsRoot>
  );
}

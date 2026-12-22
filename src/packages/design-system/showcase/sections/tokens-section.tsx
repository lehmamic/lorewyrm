import { Example, ExampleTitle, Grid, Section, SectionTitle, Stack } from '../showcase.styled';
import {
  ShapeSample,
  SpaceSample,
  Swatch,
  SwatchColor,
  SwatchGrid,
  SwatchName,
  TypeSample,
} from './tokens-section.styled';

const surfaces = [
  '--bg',
  '--surface',
  '--surface-2',
  '--surface-3',
  '--surface-overlay',
  '--hover',
  '--active',
  '--border',
  '--border-strong',
];
const texts = [
  '--text',
  '--text-2',
  '--muted',
  '--accent',
  '--accent-text',
  '--accent-soft',
  '--brand',
  '--brand-soft',
  '--grad-brand',
];
const states = [
  '--success',
  '--success-soft',
  '--warning',
  '--warning-soft',
  '--danger',
  '--danger-soft',
  '--danger-solid',
  '--info',
  '--info-soft',
];
const kinds = ['--spell', '--monster', '--item', '--rule', '--world', '--npc', '--doc', '--dm'];
const rarities = ['--rarity-1', '--rarity-2', '--rarity-3', '--rarity-4', '--rarity-5', '--rarity-6'];
const fontSizes = [
  '--font-size-3xl',
  '--font-size-2xl',
  '--font-size-xl',
  '--font-size-lg',
  '--font-size-md',
  '--font-size-base',
  '--font-size-sm',
  '--font-size-xs',
  '--font-size-2xs',
];
const spaces = [
  '--space-1',
  '--space-2',
  '--space-3',
  '--space-4',
  '--space-6',
  '--space-8',
  '--space-12',
  '--space-16',
];
const radii = ['--radius-xs', '--radius-sm', '--radius-md', '--radius-lg', '--radius-xl', '--radius-full'];
const shadows = ['--shadow-xs', '--shadow-sm', '--shadow-md', '--shadow-lg', '--shadow-brand', '--shadow-popover'];

function Swatches({ title, tokens }: { title: string; tokens: string[] }) {
  return (
    <Example>
      <ExampleTitle>{title}</ExampleTitle>
      <SwatchGrid>
        {tokens.map((token) => (
          <Swatch key={token}>
            <SwatchColor $token={token} />
            <SwatchName translate="no">{token}</SwatchName>
          </Swatch>
        ))}
      </SwatchGrid>
    </Example>
  );
}

export function TokensSection() {
  return (
    <Section id="tokens">
      <SectionTitle>Tokens</SectionTitle>
      <Swatches title="Surfaces & Borders" tokens={surfaces} />
      <Swatches title="Text & Accent" tokens={texts} />
      <Swatches title="States" tokens={states} />
      <Swatches title="Entity Kinds" tokens={kinds} />
      <Swatches title="Rarity" tokens={rarities} />

      <Example>
        <ExampleTitle>Type Scale (Plus Jakarta Sans)</ExampleTitle>
        <Stack>
          {fontSizes.map((size) => (
            <TypeSample key={size} $size={size}>
              <code translate="no">{size}</code>
              <span>The party enters the Sunless Citadel</span>
            </TypeSample>
          ))}
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Spacing (4px Grid)</ExampleTitle>
        <Stack>
          {spaces.map((space) => (
            <SpaceSample key={space} $size={space}>
              <code translate="no">{space}</code>
              <span />
            </SpaceSample>
          ))}
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Radii</ExampleTitle>
        <Grid>
          {radii.map((radius) => (
            <ShapeSample key={radius} $radius={radius} translate="no">
              {radius}
            </ShapeSample>
          ))}
        </Grid>
      </Example>

      <Example>
        <ExampleTitle>Elevation</ExampleTitle>
        <Grid>
          {shadows.map((shadow) => (
            <ShapeSample key={shadow} $shadow={shadow} translate="no">
              {shadow}
            </ShapeSample>
          ))}
        </Grid>
      </Example>
    </Section>
  );
}

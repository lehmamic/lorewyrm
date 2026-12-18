import {
  Alert,
  Button,
  ButtonVariant,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Heading,
  HeadingFont,
  Select,
  ThemeScope,
  Tone,
  useTheme,
} from '../../src';
import { Example, ExampleTitle, Row, Section, SectionTitle, Stack } from '../showcase.styled';
import campaignTokens from './campaign-theme.json' with { type: 'json' };
import { ScopeFrame } from './theme-section.styled';

export function ThemeSection() {
  const { resolvedTheme } = useTheme();

  return (
    <Section id="theme">
      <SectionTitle>Theme Scope</SectionTitle>
      <Example>
        <ExampleTitle>A campaign with its own accent, tint and serif headings</ExampleTitle>
        <ThemeScope tokens={campaignTokens[resolvedTheme]} headingFont={HeadingFont.Serif}>
          <ScopeFrame>
            <Stack>
              <Heading level={3}>The Sunken Crown</Heading>
              <Card>
                <CardHeader>
                  <CardTitle>Session 12</CardTitle>
                  <CardDescription>The party reached the harbour.</CardDescription>
                </CardHeader>
              </Card>
              <Alert tone={Tone.Danger} title="Danger stays apart from a red accent through its icon." />
              <Row>
                <Button variant={ButtonVariant.Primary}>Continue</Button>
                <Button variant={ButtonVariant.Link}>Open the wiki</Button>
                <Select
                  aria-label="Class"
                  defaultValue="fighter"
                  options={[
                    { value: 'fighter', label: 'Fighter' },
                    { value: 'wizard', label: 'Wizard' },
                  ]}
                />
                <Dialog>
                  <DialogTrigger asChild>
                    <Button>Open dialog</Button>
                  </DialogTrigger>
                  <DialogContent closeLabel="Close">
                    <DialogHeader>
                      <DialogTitle>In the colors of the campaign</DialogTitle>
                      <DialogDescription>Overlays render inside the scope.</DialogDescription>
                    </DialogHeader>
                  </DialogContent>
                </Dialog>
              </Row>
            </Stack>
          </ScopeFrame>
        </ThemeScope>
      </Example>
    </Section>
  );
}

import {
  Alert,
  AppThemeScope,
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
  MarkdownView,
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
        <ExampleTitle>A display of a rule system with its own accent, surface, lines and serif headings</ExampleTitle>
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
              <MarkdownView>{'## Header line\n\n| Item | Value |\n| --- | --- |\n| Torch | 1 |\n\n---'}</MarkdownView>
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
                      <DialogTitle>With the accent of the campaign</DialogTitle>
                      <DialogDescription>Overlays render inside the scope.</DialogDescription>
                    </DialogHeader>
                  </DialogContent>
                </Dialog>
                <AppThemeScope>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button variant={ButtonVariant.Ghost}>Action of the app</Button>
                    </DialogTrigger>
                    <DialogContent closeLabel="Close">
                      <DialogHeader>
                        <DialogTitle>Back to the look of the app</DialogTitle>
                        <DialogDescription>An action of the app keeps the neutral tokens.</DialogDescription>
                      </DialogHeader>
                    </DialogContent>
                  </Dialog>
                </AppThemeScope>
              </Row>
            </Stack>
          </ScopeFrame>
        </ThemeScope>
      </Example>
    </Section>
  );
}

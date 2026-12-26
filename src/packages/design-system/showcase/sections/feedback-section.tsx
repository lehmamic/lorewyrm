import { AppWindowMac } from 'lucide-react';
import { useState } from 'react';

import { Button } from '../../src/components/core/button';
import { ButtonVariant } from '../../src/components/core/button-variant';
import { ControlSize } from '../../src/components/core/control-size';
import { Tone } from '../../src/components/core/tone';
import { ActivityPill } from '../../src/components/feedback/activity-pill';
import { ActivityPillPlacement } from '../../src/components/feedback/activity-pill-placement';
import { Alert } from '../../src/components/feedback/alert';
import { Banner } from '../../src/components/feedback/banner';
import { toast } from '../../src/components/feedback/toast-store';
import { Toaster } from '../../src/components/feedback/toaster';
import { highlightElement } from '../../src/highlight-element';
import { Example, ExampleTitle, Row, Section, SectionTitle, Stack } from '../showcase.styled';

export function FeedbackSection() {
  const [isActive, setIsActive] = useState(false);

  return (
    <Section id="feedback">
      <SectionTitle>Feedback</SectionTitle>

      <Example>
        <ExampleTitle>Alert</ExampleTitle>
        <Stack>
          <Alert
            tone={Tone.Info}
            title="Prep tip"
            description="Link NPCs to scenes so they show up in the session view."
          />
          <Alert tone={Tone.Success} title="Session saved" description="All changes are stored." />
          <Alert
            tone={Tone.Warning}
            title="Unsaved changes"
            description="Save before you leave this page."
            action={
              <Button size={ControlSize.Small} variant={ButtonVariant.Secondary}>
                Save
              </Button>
            }
          />
          <Alert tone={Tone.Danger} title="DM only" description="Players never see secret fields." />
          <Alert tone={Tone.Neutral} description="Plain note without a title." />
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Banner</ExampleTitle>
        <Stack>
          <Banner
            icon={<AppWindowMac />}
            title="A desktop app is available"
            description="It keeps your notes next to the table."
            action={<Button variant={ButtonVariant.Primary}>Download</Button>}
            onDismiss={() => toast({ title: 'Banner closed' })}
            dismissLabel="Close"
          />
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Toast</ExampleTitle>
        <Row>
          <Button onClick={() => toast({ title: 'Session saved' })}>Neutral</Button>
          <Button
            onClick={() =>
              toast({ title: 'Monster added', description: 'Goblin Boss joined the encounter.', tone: Tone.Success })
            }
          >
            Success
          </Button>
          <Button
            onClick={() =>
              toast({
                title: 'NPC removed',
                tone: Tone.Warning,
                action: { label: 'Undo', onClick: () => toast({ title: 'NPC restored', tone: Tone.Success }) },
              })
            }
          >
            With Action
          </Button>
          <Button onClick={() => toast({ id: 'showcase-roll', title: 'Attack: 17', description: '1d20+5' })}>
            Replaced by Id
          </Button>
          <Button
            variant={ButtonVariant.Destructive}
            onClick={() =>
              toast({ title: 'Could not save', description: 'Check your connection and try again.', tone: Tone.Danger })
            }
          >
            Danger
          </Button>
        </Row>
        <Toaster closeLabel="Dismiss" regionLabel="Notifications" />
      </Example>

      <Example>
        <ExampleTitle>Activity Pill & Highlight</ExampleTitle>
        <Row>
          <Button onClick={() => setIsActive((current) => !current)}>Toggle Pill</Button>
          <Button onClick={(event) => highlightElement(event.currentTarget)}>Highlight</Button>
        </Row>
        <ActivityPill label={isActive ? 'Agent: Open stat block' : null} hint="Click or type to stop" />
        <ActivityPill
          label={isActive ? 'Offline – data may be outdated' : null}
          tone={Tone.Warning}
          placement={ActivityPillPlacement.Bottom}
        />
      </Example>
    </Section>
  );
}

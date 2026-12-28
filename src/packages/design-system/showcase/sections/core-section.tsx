import { ArrowRight, Bookmark, CircleCheck, Plus, RefreshCw, Settings, Sparkles, Sword, Trash2 } from 'lucide-react';

import { Avatar, AvatarGroup } from '../../src/components/core/avatar';
import { AvatarSize } from '../../src/components/core/avatar-size';
import { Badge } from '../../src/components/core/badge';
import { BadgeVariant } from '../../src/components/core/badge-variant';
import { Button } from '../../src/components/core/button';
import { ButtonVariant } from '../../src/components/core/button-variant';
import { ControlSize } from '../../src/components/core/control-size';
import { CountBadge } from '../../src/components/core/count-badge';
import { Heading } from '../../src/components/core/heading';
import { HeadingSize } from '../../src/components/core/heading-size';
import { IconButton } from '../../src/components/core/icon-button';
import { IconTile } from '../../src/components/core/icon-tile';
import { IconTileSize } from '../../src/components/core/icon-tile-size';
import { Kbd, KbdGroup } from '../../src/components/core/kbd';
import { Logo } from '../../src/components/core/logo';
import { LogoSize } from '../../src/components/core/logo-size';
import { LogoVariant } from '../../src/components/core/logo-variant';
import { Separator } from '../../src/components/core/separator';
import { Skeleton } from '../../src/components/core/skeleton';
import { SkeletonShape } from '../../src/components/core/skeleton-shape';
import { Spinner } from '../../src/components/core/spinner';
import { StatusDot } from '../../src/components/core/status-dot';
import { Text } from '../../src/components/core/text';
import { TextElement } from '../../src/components/core/text-element';
import { TextColor, TextSize } from '../../src/components/core/text-variant';
import { Tone } from '../../src/components/core/tone';
import { RarityBadge } from '../../src/components/data-display/rarity-badge';
import { RarityLevel } from '../../src/components/data-display/rarity-level';
import { RarityName } from '../../src/components/data-display/rarity-name';
import { Example, ExampleTitle, Row, Section, SectionTitle, Stack } from '../showcase.styled';

const tones = [
  Tone.Neutral,
  Tone.Accent,
  Tone.Brand,
  Tone.Success,
  Tone.Warning,
  Tone.Danger,
  Tone.Info,
  Tone.Spell,
  Tone.Monster,
  Tone.Item,
  Tone.Rule,
  Tone.World,
  Tone.Npc,
  Tone.Doc,
  Tone.Dm,
];

export function CoreSection() {
  return (
    <Section id="core">
      <SectionTitle>Core</SectionTitle>

      <Example>
        <ExampleTitle>Logo</ExampleTitle>
        <Row>
          <Logo label="Lorewyrm" size={LogoSize.Large} />
          <Logo label="Lorewyrm" />
          <Logo label="Lorewyrm" size={LogoSize.Small} />
        </Row>
        <Row>
          {[LogoSize.ExtraLarge, LogoSize.Large, LogoSize.Medium, LogoSize.Small].map((size) => (
            <Logo key={size} label="Lorewyrm" variant={LogoVariant.Tile} size={size} />
          ))}
          {[LogoSize.ExtraLarge, LogoSize.Large, LogoSize.Medium, LogoSize.Small].map((size) => (
            <Logo key={size} label="Lorewyrm" variant={LogoVariant.Mark} size={size} />
          ))}
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Button Variants</ExampleTitle>
        <Row>
          <Button variant={ButtonVariant.Primary} iconStart={<Plus aria-hidden />}>
            New Campaign
          </Button>
          <Button>Secondary</Button>
          <Button variant={ButtonVariant.Ghost}>Ghost</Button>
          <Button variant={ButtonVariant.Destructive} iconStart={<Trash2 aria-hidden />}>
            Delete Session
          </Button>
          <Button variant={ButtonVariant.Link}>Link Button</Button>
          <Button disabled>Disabled</Button>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Button Sizes and States</ExampleTitle>
        <Row>
          <Button size={ControlSize.ExtraSmall}>Extra Small</Button>
          <Button size={ControlSize.Small}>Small</Button>
          <Button size={ControlSize.Medium}>Medium</Button>
          <Button size={ControlSize.Large} variant={ButtonVariant.Primary} iconEnd={<ArrowRight aria-hidden />}>
            Large
          </Button>
          <Button isLoading variant={ButtonVariant.Primary}>
            Saving…
          </Button>
          <Button asChild variant={ButtonVariant.Secondary}>
            <a href="#core">Link as Button</a>
          </Button>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Icon Buttons</ExampleTitle>
        <Row>
          <IconButton label="Settings" icon={<Settings aria-hidden />} shortcut="⌘ ," />
          <IconButton label="Bookmark" icon={<Bookmark aria-hidden />} variant={ButtonVariant.Secondary} />
          <IconButton label="Add Entry" icon={<Plus aria-hidden />} variant={ButtonVariant.Primary} />
          <IconButton label="Small Settings" icon={<Settings aria-hidden />} size={ControlSize.Small} />
          <IconButton label="Refreshing" icon={<RefreshCw aria-hidden />} isBusy />
          <CountBadge count={3}>
            <IconButton label="Bookmarks, 3 new" icon={<Bookmark aria-hidden />} />
          </CountBadge>
          <Spinner label="Loading" />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Badges</ExampleTitle>
        <Row>
          {tones.map((tone) => (
            <Badge key={tone} tone={tone}>
              {tone}
            </Badge>
          ))}
        </Row>
        <Row>
          <Badge tone={Tone.Accent} variant={BadgeVariant.Outline} icon={<Sparkles aria-hidden />}>
            Outline
          </Badge>
          <Badge tone={Tone.Brand} variant={BadgeVariant.Solid}>
            Solid Brand
          </Badge>
          <Badge tone={Tone.Danger} variant={BadgeVariant.Solid}>
            3 Overdue
          </Badge>
        </Row>
        <Row>
          {Object.values(RarityLevel).map((level) => (
            <Row key={level}>
              <RarityName level={level}>Moon Blade</RarityName>
              <RarityBadge level={level}>{`Level ${level}`}</RarityBadge>
            </Row>
          ))}
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Icon Tiles and Status Dots</ExampleTitle>
        <Row>
          {tones.map((tone) => (
            <IconTile key={tone} tone={tone} icon={<Sword />} />
          ))}
        </Row>
        <Row>
          <IconTile tone={Tone.Spell} icon={<Sparkles />} size={IconTileSize.Small} />
          <IconTile tone={Tone.Spell} icon={<Sparkles />} size={IconTileSize.Medium} />
          <IconTile tone={Tone.Spell} icon={<Sparkles />} size={IconTileSize.Large} />
          <IconTile tone={Tone.Spell} icon={<Sparkles />} size={IconTileSize.ExtraLarge} label="Spell" />
          <StatusDot tone={Tone.Success} pulse label="Live" />
          <StatusDot tone={Tone.Warning} label="Draft" />
          <StatusDot tone={Tone.Danger} label="Outdated" />
          <StatusDot label="Stub" />
          <StatusDot tone={Tone.Info} icon={<CircleCheck />} label="Ready" />
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Avatars</ExampleTitle>
        <Row>
          <Avatar name="Mira Stonehand" size={AvatarSize.ExtraSmall} />
          <Avatar name="Mira Stonehand" size={AvatarSize.Small} />
          <Avatar name="Theo Brightwater" size={AvatarSize.Medium} />
          <Avatar name="Kael" size={AvatarSize.Large} />
          <Avatar name="Nadia Vell" size={AvatarSize.ExtraLarge} />
          <AvatarGroup max={3} overflowLabel={(count) => `${count} more players`}>
            <Avatar name="Ana Lux" />
            <Avatar name="Ben Ironfoot" />
            <Avatar name="Cid Vale" />
            <Avatar name="Dee Holt" />
            <Avatar name="Eli Moss" />
          </AvatarGroup>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Typography</ExampleTitle>
        <Stack>
          <Heading level={3} size={HeadingSize.Display}>
            Display Heading
          </Heading>
          <Heading level={3} size={HeadingSize.ExtraLarge}>
            The Sunless Citadel
          </Heading>
          <Heading level={3} size={HeadingSize.Large}>
            Session 12: Into the Grove
          </Heading>
          <Heading level={3} size={HeadingSize.Medium}>
            Encounter Notes
          </Heading>
          <Text caption>Section Caption</Text>
          <Text>Body text in the base size, with comfortable line height for reading longer notes.</Text>
          <Text size={TextSize.Small} color={TextColor.Secondary}>
            Secondary small text
          </Text>
          <Text size={TextSize.ExtraSmall} color={TextColor.Muted}>
            Muted extra small text
          </Text>
          <Text truncate>
            A very long line that is truncated with an ellipsis instead of wrapping onto a second line of the layout.
          </Text>
          <Row>
            <KbdGroup>
              <Kbd>⌘</Kbd>
              <Kbd>K</Kbd>
            </KbdGroup>
            <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Muted}>
              Open the command bar
            </Text>
          </Row>
        </Stack>
      </Example>

      <Example>
        <ExampleTitle>Separator and Skeleton</ExampleTitle>
        <Stack>
          <Separator />
          <Row>
            <Skeleton shape={SkeletonShape.Circle} width="var(--space-8)" />
            <Skeleton shape={SkeletonShape.Text} width="60%" />
          </Row>
          <Skeleton height="var(--space-16)" />
        </Stack>
      </Example>
    </Section>
  );
}

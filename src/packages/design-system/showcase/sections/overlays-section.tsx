import {
  BookOpen,
  Copy,
  Ellipsis,
  Languages,
  LogOut,
  Map as MapIcon,
  Monitor,
  Moon,
  Pencil,
  Settings,
  Skull,
  Sparkles,
  Star,
  Sun,
  Swords,
  Trash2,
  User,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '../../src/components/core/button';
import { ButtonVariant } from '../../src/components/core/button-variant';
import { ControlSize } from '../../src/components/core/control-size';
import { IconButton } from '../../src/components/core/icon-button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../src/components/overlays/alert-dialog';
import {
  CommandDialog,
  CommandEmpty,
  CommandFooter,
  CommandGroup,
  CommandHighlight,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from '../../src/components/overlays/command';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../../src/components/overlays/dialog';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../../src/components/overlays/dropdown-menu';
import { DropdownMenuRadioIndicator } from '../../src/components/overlays/dropdown-menu-radio-indicator';
import { DropdownMenuSegmentedControl } from '../../src/components/overlays/dropdown-menu-segmented-control';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '../../src/components/overlays/hover-card';
import { InfoPopover } from '../../src/components/overlays/info-popover';
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from '../../src/components/overlays/popover';
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '../../src/components/overlays/sheet';
import { SheetSide } from '../../src/components/overlays/sheet-side';
import { Tooltip } from '../../src/components/overlays/tooltip';
import { Example, ExampleTitle, Row, Section, SectionTitle, Stack } from '../showcase.styled';
import {
  FormInput,
  FormLabel,
  Hint,
  PreviewMeta,
  PreviewText,
  PreviewTitle,
  ReferenceLink,
  SheetText,
} from './overlays-section.styled';

function useCommandShortcut(onOpen: () => void) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        onOpen();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onOpen]);
}

export function OverlaysSection() {
  const [commandOpen, setCommandOpen] = useState(false);
  const [showSecrets, setShowSecrets] = useState(true);
  const [language, setLanguage] = useState('en');
  const [menuTheme, setMenuTheme] = useState('dark');
  const [lastCommand, setLastCommand] = useState('');

  useCommandShortcut(() => setCommandOpen(true));

  const runCommand = (label: string) => {
    setLastCommand(label);
    setCommandOpen(false);
  };

  return (
    <Section id="overlays">
      <SectionTitle>Overlays</SectionTitle>

      <Example>
        <ExampleTitle>Dialog</ExampleTitle>
        <Row>
          <Dialog>
            <DialogTrigger asChild>
              <Button iconStart={<Pencil aria-hidden />}>Rename Campaign</Button>
            </DialogTrigger>
            <DialogContent closeLabel="Close">
              <DialogHeader>
                <DialogTitle>Rename Campaign</DialogTitle>
                <DialogDescription>Players see the new name on their next visit.</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <FormLabel>
                  Name
                  <FormInput name="campaign-name" autoComplete="off" defaultValue="Curse of the Crimson Throne" />
                </FormLabel>
                <FormLabel>
                  Subtitle
                  <FormInput name="campaign-subtitle" autoComplete="off" placeholder="A city in turmoil…" />
                </FormLabel>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>Cancel</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button variant={ButtonVariant.Primary}>Save Name</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant={ButtonVariant.Ghost} iconStart={<Trash2 aria-hidden />}>
                Delete Session
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “Session 12”?</AlertDialogTitle>
                <AlertDialogDescription>
                  The log, notes and loot of this session are removed for everyone. You can’t undo this.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep Session</AlertDialogCancel>
                <AlertDialogAction variant={ButtonVariant.Destructive}>Delete Session</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Sheet</ExampleTitle>
        <Row>
          <Sheet>
            <SheetTrigger asChild>
              <Button iconStart={<Skull aria-hidden />}>Open Bandit</Button>
            </SheetTrigger>
            <SheetContent side={SheetSide.Right}>
              <SheetHeader
                closeLabel="Close Panel"
                actions={<IconButton label="Copy Link" icon={<Copy aria-hidden />} size={ControlSize.Small} />}
              >
                <SheetTitle>Bandit</SheetTitle>
                <SheetDescription>Medium humanoid · CR 1/8</SheetDescription>
              </SheetHeader>
              <SheetBody>
                <SheetText>
                  Bandits rove in gangs and are sometimes led by thugs, veterans or spellcasters. Not all bandits are
                  evil.
                </SheetText>
                <SheetText>Armor Class 12 · Hit Points 11 (2d8 + 2) · Speed 30 ft.</SheetText>
              </SheetBody>
              <SheetFooter>
                <Button>Open Page</Button>
                <Button variant={ButtonVariant.Primary}>Add to Encounter</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant={ButtonVariant.Ghost}>Open from Left</Button>
            </SheetTrigger>
            <SheetContent side={SheetSide.Left}>
              <SheetHeader closeLabel="Close Panel">
                <SheetTitle>Navigation</SheetTitle>
              </SheetHeader>
              <SheetBody>
                <SheetText>Side panels work from both sides.</SheetText>
              </SheetBody>
            </SheetContent>
          </Sheet>

          <Sheet>
            <SheetTrigger asChild>
              <Button variant={ButtonVariant.Ghost}>Open from Below</Button>
            </SheetTrigger>
            <SheetContent side={SheetSide.Bottom} aria-describedby={undefined}>
              <SheetHeader closeLabel="Close Panel">
                <SheetTitle>Tools</SheetTitle>
              </SheetHeader>
              <SheetBody>
                <SheetText>The side for phones.</SheetText>
              </SheetBody>
            </SheetContent>
          </Sheet>

          <Sheet modal={false}>
            <SheetTrigger asChild>
              <Button variant={ButtonVariant.Ghost}>Open Beside the Page</Button>
            </SheetTrigger>
            <SheetContent side={SheetSide.Left} keepsFocus>
              <SheetHeader closeLabel="Close Panel">
                <SheetTitle>Beside the Page</SheetTitle>
              </SheetHeader>
              <SheetBody>
                <SheetText>The page stays usable and keeps the focus.</SheetText>
              </SheetBody>
            </SheetContent>
          </Sheet>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Popover & Hover Card</ExampleTitle>
        <Row>
          <Popover>
            <PopoverTrigger asChild>
              <Button>Filters</Button>
            </PopoverTrigger>
            <PopoverContent aria-label="Filters">
              <Stack>
                <FormLabel>
                  Minimum Level
                  <FormInput name="min-level" type="number" inputMode="numeric" autoComplete="off" defaultValue={1} />
                </FormLabel>
                <PopoverClose asChild>
                  <Button variant={ButtonVariant.Primary} size={ControlSize.Small}>
                    Apply Filters
                  </Button>
                </PopoverClose>
              </Stack>
            </PopoverContent>
          </Popover>

          <Hint>
            The party meets{' '}
            <HoverCard>
              <HoverCardTrigger asChild>
                <ReferenceLink href="#overlays">Captain Varek</ReferenceLink>
              </HoverCardTrigger>
              <HoverCardContent>
                <PreviewTitle>Captain Varek</PreviewTitle>
                <PreviewMeta>NPC · Harbor Watch</PreviewMeta>
                <PreviewText>Gruff, loyal to the duke, secretly owes the thieves’ guild 300 gp.</PreviewText>
              </HoverCardContent>
            </HoverCard>{' '}
            at the docks.
          </Hint>

          <Tooltip content="Tooltips show short labels" shortcut="⌘ I">
            <Button variant={ButtonVariant.Ghost}>Hover Me</Button>
          </Tooltip>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Info Popover</ExampleTitle>
        <Row>
          <Hint>
            Always available:{' '}
            <InfoPopover text="Disengage" title="Disengage">
              <Stack>
                <span>Your movement does not provoke attacks for the rest of the turn.</span>
                <PopoverClose asChild>
                  <Button size={ControlSize.Small}>Show Details</Button>
                </PopoverClose>
              </Stack>
            </InfoPopover>
            {', '}
            <InfoPopover text="Dodge">Attacks against you are harder until your next turn.</InfoPopover>
          </Hint>
          <Hint>
            Longsword{' '}
            <InfoPopover icon={<Star aria-hidden />} label="Versatile" title="Versatile">
              Held in two hands, it deals more damage.
            </InfoPopover>
          </Hint>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Dropdown Menu</ExampleTitle>
        <Row>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button iconStart={<User aria-hidden />}>Account</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Game Master</DropdownMenuLabel>
              <DropdownMenuGroup>
                <DropdownMenuItem icon={<User aria-hidden />}>Profile</DropdownMenuItem>
                <DropdownMenuItem icon={<Settings aria-hidden />} shortcut="⌘ ,">
                  Settings
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked={showSecrets} onCheckedChange={setShowSecrets}>
                Show GM Secrets
              </DropdownMenuCheckboxItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger icon={<Languages aria-hidden />}>Language</DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <DropdownMenuRadioGroup value={language} onValueChange={setLanguage}>
                    <DropdownMenuRadioItem value="de" indicator={DropdownMenuRadioIndicator.Check}>
                      Deutsch
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="en" indicator={DropdownMenuRadioIndicator.Check}>
                      English
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Theme</DropdownMenuLabel>
              <DropdownMenuSegmentedControl
                aria-label="Theme"
                value={menuTheme}
                onValueChange={setMenuTheme}
                options={[
                  { value: 'dark', label: 'Dark', icon: <Moon aria-hidden /> },
                  { value: 'light', label: 'Light', icon: <Sun aria-hidden /> },
                  { value: 'system', label: 'System', icon: <Monitor aria-hidden /> },
                ]}
              />
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive icon={<LogOut aria-hidden />}>
                Log Out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <IconButton label="More Actions" icon={<Ellipsis aria-hidden />} variant={ButtonVariant.Secondary} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem icon={<Pencil aria-hidden />}>Edit</DropdownMenuItem>
              <DropdownMenuItem icon={<Copy aria-hidden />} shortcut="⌘ D">
                Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive icon={<Trash2 aria-hidden />} shortcut="⌫">
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Row>
      </Example>

      <Example>
        <ExampleTitle>Command Palette</ExampleTitle>
        <Row>
          <Button iconStart={<Sparkles aria-hidden />} onClick={() => setCommandOpen(true)}>
            Open Command Palette
          </Button>
          <Hint>
            or press <span translate="no">⌘&nbsp;K</span>
            {lastCommand && ` · Last: ${lastCommand}`}
          </Hint>
        </Row>
        <CommandDialog
          open={commandOpen}
          onOpenChange={setCommandOpen}
          title="Command Palette"
          footer={
            <CommandFooter
              hints={[
                { keys: ['↑', '↓'], label: 'Navigate' },
                { keys: ['↵'], label: 'Open' },
                { keys: ['Esc'], label: 'Close' },
              ]}
            />
          }
        >
          <CommandInput placeholder="Search compendium, campaign, commands…" />
          <CommandList>
            <CommandEmpty>Nothing found. Try another name.</CommandEmpty>
            <CommandGroup heading="Compendium">
              <CommandItem
                value="Bandit"
                icon={<Skull aria-hidden />}
                description="Medium humanoid"
                onSelect={() => runCommand('Bandit')}
              >
                <CommandHighlight text="Bandit" positions={[0, 1, 2]} />
              </CommandItem>
              <CommandItem icon={<BookOpen aria-hidden />} onSelect={() => runCommand('Fireball')}>
                Fireball
              </CommandItem>
            </CommandGroup>
            <CommandSeparator />
            <CommandGroup heading="Actions">
              <CommandItem icon={<Swords aria-hidden />} shortcut="⌘ E" onSelect={() => runCommand('New Encounter')}>
                New Encounter
              </CommandItem>
              <CommandItem icon={<MapIcon aria-hidden />} onSelect={() => runCommand('Open World Map')}>
                Open World Map
              </CommandItem>
              <CommandItem icon={<Settings aria-hidden />} shortcut="⌘ ," onSelect={() => runCommand('Settings')}>
                Settings
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </CommandDialog>
      </Example>
    </Section>
  );
}

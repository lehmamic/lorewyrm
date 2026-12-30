import { BookOpen, Castle, Home, ScrollText, Settings, Swords, Users } from 'lucide-react';
import { useState } from 'react';

import { ControlSize } from '../../src/components/core/control-size';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../src/components/navigation/accordion';
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '../../src/components/navigation/breadcrumb';
import { NavItem, NavList, NavSection } from '../../src/components/navigation/sidebar-nav';
import { StepState } from '../../src/components/navigation/step-state';
import { Stepper, type StepperStep } from '../../src/components/navigation/stepper';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../src/components/navigation/tabs';
import { TabsVariant } from '../../src/components/navigation/tabs-variant';
import { Tree } from '../../src/components/navigation/tree';
import type { TreeNode } from '../../src/components/navigation/tree-node';
import { Example, ExampleTitle, Grid, Section, SectionTitle, Stack } from '../showcase.styled';

const initialTree: TreeNode[] = [
  {
    id: 'coast',
    label: 'Sword Coast',
    icon: <Home />,
    children: [
      { id: 'vesper', label: 'Vesperhold', icon: <Castle /> },
      { id: 'brin', label: 'Brinmoor', icon: <Castle /> },
      { id: 'ash', label: 'Ashgate', icon: <Castle /> },
    ],
  },
  {
    id: 'order',
    label: 'Order of the Lantern',
    icon: <Users />,
    children: [{ id: 'mira', label: 'Mira Stone', icon: <Users /> }],
  },
  { id: 'lore', label: 'Lore of the Old Kings', icon: <BookOpen /> },
];

function moveNode(nodes: TreeNode[], id: string, toIndex: number): TreeNode[] {
  const index = nodes.findIndex((node) => node.id === id);
  if (index >= 0) {
    const next = nodes.filter((node) => node.id !== id);
    next.splice(toIndex, 0, nodes[index]);
    return next;
  }

  return nodes.map((node) => (node.children ? { ...node, children: moveNode(node.children, id, toIndex) } : node));
}

const entryTypes = ['Monsters', 'Spells', 'Magic items', 'Weapons', 'Armor', 'Feats', 'Classes', 'Species', 'Rules'];

const stepIds = ['system', 'world', 'party', 'review'];
const stepLabels = ['System', 'World', 'Party', 'Review'];

export function NavigationSection() {
  const [current, setCurrent] = useState(1);
  const [activeNav, setActiveNav] = useState('sessions');
  const [tree, setTree] = useState(initialTree);
  const [activeArticle, setActiveArticle] = useState('vesper');

  const steps: StepperStep[] = stepIds.map((id, index) => ({
    id,
    label: stepLabels[index],
    state:
      index < current
        ? index === 0
          ? StepState.Incomplete
          : StepState.Done
        : index === current
          ? StepState.Current
          : StepState.Upcoming,
    stateLabel: index < current ? (index === 0 ? '2 open' : 'completed') : undefined,
    count: index === 0 && index < current ? 2 : undefined,
  }));

  const openSteps: StepperStep[] = steps.map((step) =>
    step.state === StepState.Upcoming ? { ...step, count: 3, stateLabel: '3 open' } : step,
  );

  return (
    <Section id="navigation">
      <SectionTitle>Navigation</SectionTitle>

      <Example>
        <ExampleTitle>Tabs · Pill</ExampleTitle>
        <Tabs defaultValue="monsters">
          <TabsList aria-label="Compendium">
            <TabsTrigger value="monsters" icon={<Swords aria-hidden />} count={128}>
              Monsters
            </TabsTrigger>
            <TabsTrigger value="spells" icon={<ScrollText aria-hidden />} count={412}>
              Spells
            </TabsTrigger>
            <TabsTrigger value="items">Items</TabsTrigger>
            <TabsTrigger value="rules" disabled>
              Rules
            </TabsTrigger>
          </TabsList>
          <TabsContent value="monsters">Monster list</TabsContent>
          <TabsContent value="spells">Spell list</TabsContent>
          <TabsContent value="items">Item list</TabsContent>
        </Tabs>
      </Example>

      <Example>
        <ExampleTitle>Tabs · Pill small</ExampleTitle>
        <Tabs defaultValue="read" size={ControlSize.Small}>
          <TabsList aria-label="Mode">
            <TabsTrigger value="read">Read</TabsTrigger>
            <TabsTrigger value="edit">Edit</TabsTrigger>
          </TabsList>
        </Tabs>
      </Example>

      <Example>
        <ExampleTitle>Tabs · Underline</ExampleTitle>
        <Tabs defaultValue="overview" variant={TabsVariant.Underline}>
          <TabsList aria-label="Campaign">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="sessions" count={12}>
              Sessions
            </TabsTrigger>
            <TabsTrigger value="npcs">NPCs</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">Campaign overview</TabsContent>
          <TabsContent value="sessions">Session list</TabsContent>
          <TabsContent value="npcs">NPC list</TabsContent>
        </Tabs>
      </Example>

      <Example>
        <ExampleTitle>Tabs · More than fit, wrapping and scrolling</ExampleTitle>
        {[true, false].map((isWrapping) => (
          <Stack key={String(isWrapping)}>
            <Tabs defaultValue="Monsters" variant={TabsVariant.Underline}>
              <TabsList aria-label={isWrapping ? 'Wrapping types' : 'Scrolling types'} isWrapping={isWrapping}>
                {entryTypes.map((type) => (
                  <TabsTrigger key={type} value={type}>
                    {type}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </Stack>
        ))}
      </Example>

      <Example>
        <ExampleTitle>Breadcrumb</ExampleTitle>
        <Breadcrumb label="Breadcrumb">
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink href="#navigation">Worlds</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbEllipsis label="More levels" />
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink href="#navigation">Elarion</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>The Sunken Capital of Vel’Thorien</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </Example>

      <Grid>
        <Example>
          <ExampleTitle>Sidebar navigation</ExampleTitle>
          <NavList label="Main">
            <NavItem
              href="#navigation"
              icon={<Home aria-hidden />}
              active={activeNav === 'home'}
              onClick={() => setActiveNav('home')}
            >
              Home
            </NavItem>
            <NavSection label="Campaign">
              <NavItem
                href="#navigation"
                icon={<Swords aria-hidden />}
                badge={3}
                active={activeNav === 'sessions'}
                onClick={() => setActiveNav('sessions')}
              >
                Sessions
              </NavItem>
              <NavItem
                href="#navigation"
                icon={<Users aria-hidden />}
                active={activeNav === 'party'}
                onClick={() => setActiveNav('party')}
              >
                Party
              </NavItem>
              <NavItem
                href="#navigation"
                icon={<Castle aria-hidden />}
                active={activeNav === 'world'}
                onClick={() => setActiveNav('world')}
              >
                A world with a remarkably long name that truncates
              </NavItem>
            </NavSection>
            <NavSection label="Library">
              <NavItem
                href="#navigation"
                icon={<BookOpen aria-hidden />}
                active={activeNav === 'books'}
                onClick={() => setActiveNav('books')}
              >
                Books
              </NavItem>
              <NavItem asChild icon={<Settings aria-hidden />}>
                <a href="#navigation">Settings</a>
              </NavItem>
            </NavSection>
          </NavList>
        </Example>

        <Example>
          <ExampleTitle>Accordion</ExampleTitle>
          <Accordion type="single" collapsible defaultValue="senses">
            <AccordionItem value="senses">
              <AccordionTrigger>Senses</AccordionTrigger>
              <AccordionContent>Darkvision 60 ft., passive Perception 12</AccordionContent>
            </AccordionItem>
            <AccordionItem value="languages">
              <AccordionTrigger>Languages</AccordionTrigger>
              <AccordionContent>Common, Goblin</AccordionContent>
            </AccordionItem>
            <AccordionItem value="actions">
              <AccordionTrigger>Actions</AccordionTrigger>
              <AccordionContent>Scimitar. Melee Weapon Attack: +4 to hit, reach 5 ft., one target.</AccordionContent>
            </AccordionItem>
          </Accordion>
        </Example>
      </Grid>

      <Example>
        <ExampleTitle>Stepper</ExampleTitle>
        <Stack>
          <Stepper label="Create campaign" steps={steps} onStepClick={(id) => setCurrent(stepIds.indexOf(id))} />
          <Stepper
            label="Create character"
            steps={openSteps}
            onStepClick={(id) => setCurrent(stepIds.indexOf(id))}
            canJump
          />
        </Stack>
      </Example>
      <Example>
        <ExampleTitle>Tree · Sortable (drag or Alt+↑/↓)</ExampleTitle>
        <Tree
          nodes={tree}
          label="Wiki"
          expansionLabels={{ expandAll: 'Expand all', collapseAll: 'Collapse all' }}
          activeId={activeArticle}
          onSelect={setActiveArticle}
          onMove={(id, toIndex) => setTree((current) => moveNode(current, id, toIndex))}
          moveAnnouncement={(label, position, count) => `${label} moved to position ${position} of ${count}`}
        />
      </Example>
    </Section>
  );
}

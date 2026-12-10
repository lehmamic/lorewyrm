import { Tabs as RadixTabs } from 'radix-ui';
import { type ComponentProps, createContext, type ReactNode, useContext } from 'react';

import { ControlSize } from '../core/control-size';
import { StyledTabsContent, StyledTabsList, StyledTabsTrigger, TabsCount } from './tabs.styled';
import { TabsVariant } from './tabs-variant';

type TabsStyle = {
  variant: TabsVariant;
  size: ControlSize;
};

const TabsStyleContext = createContext<TabsStyle>({ variant: TabsVariant.Pill, size: ControlSize.Medium });

type TabsProps = ComponentProps<typeof RadixTabs.Root> & {
  variant?: TabsVariant;
  size?: ControlSize;
};

export function Tabs({ variant = TabsVariant.Pill, size = ControlSize.Medium, ...props }: TabsProps) {
  return (
    <TabsStyleContext.Provider value={{ variant, size }}>
      <RadixTabs.Root {...props} />
    </TabsStyleContext.Provider>
  );
}

export function TabsList(props: ComponentProps<typeof RadixTabs.List>) {
  const { variant, size } = useContext(TabsStyleContext);

  return <StyledTabsList $variant={variant} $size={size} {...props} />;
}

type TabsTriggerProps = ComponentProps<typeof RadixTabs.Trigger> & {
  icon?: ReactNode;
  count?: number;
};

export function TabsTrigger({ icon, count, children, ...props }: TabsTriggerProps) {
  const { variant, size } = useContext(TabsStyleContext);

  return (
    <StyledTabsTrigger $variant={variant} $size={size} {...props}>
      {icon}
      {children}
      {count !== undefined && <TabsCount>{count}</TabsCount>}
    </StyledTabsTrigger>
  );
}

export function TabsContent(props: ComponentProps<typeof RadixTabs.Content>) {
  return <StyledTabsContent {...props} />;
}

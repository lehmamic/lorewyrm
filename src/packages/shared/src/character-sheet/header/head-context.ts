import { createContext, type ReactNode } from 'react';

export type HeadParts = { name: ReactNode; avatar?: ReactNode; status?: ReactNode; coverUrl?: string | null };

export type Head = { parts: HeadParts; onSheetHead?: () => () => void };

export const HeadContext = createContext<Head | null>(null);

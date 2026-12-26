import { type ReactNode, useSyncExternalStore } from 'react';

import type { Tone } from '../core/tone';

export type ToastAction = {
  label: string;
  altText?: string;
  onClick: () => void;
};

export type ToastOptions = {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  tone?: Tone;
  action?: ToastAction;
  duration?: number;
};

export type ToastEntry = ToastOptions & {
  id: string;
  revision: number;
  open: boolean;
};

type Listener = () => void;

let toasts: ToastEntry[] = [];
let counter = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function snapshot() {
  return toasts;
}

export function toast(options: ToastOptions): string {
  counter += 1;
  const id = options.id ?? `toast-${counter}`;
  toasts = [...toasts.filter((entry) => entry.id !== id), { ...options, id, revision: counter, open: true }];
  emit();
  return id;
}

const removeDelay = 1000;

export function dismissToast(id: string) {
  toasts = toasts.map((entry) => (entry.id === id ? { ...entry, open: false } : entry));
  emit();
  setTimeout(() => removeToast(id), removeDelay);
}

function removeToast(id: string) {
  toasts = toasts.filter((entry) => entry.id !== id || entry.open);
  emit();
}

export function useToasts(): ToastEntry[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

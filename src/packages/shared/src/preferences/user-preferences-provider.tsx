import { msg } from '@lingui/core/macro';
import { useLingui } from '@lingui/react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { Theme, toast, Tone, useTheme } from '@lorewyrm/design-system';

import { isLocale, type Locale } from '../i18n/locale';
import { useLocale } from '../i18n/locale-provider';
import { isMeasurementSystem, type MeasurementSystem } from '../measures/measurement-system';
import { usePlatform } from '../platform/platform-context';
import { useMutationQueue } from '../relay/use-mutation-queue';
import type {
  MeasurementSystem as SavedMeasurementSystem,
  UserTheme,
} from './__generated__/useUpdateMyPreferencesMutation.graphql';
import {
  forgetUnsavedPreferences,
  markPreferencesSaved,
  markPreferenceUnsaved,
  PreferenceField,
  readUnsavedPreferences,
} from './unsaved-preferences';
import { useUpdateMyPreferencesMutation } from './use-update-my-preferences-mutation';
import { type SavedPreferences, type UserPreferences, UserPreferencesContext } from './user-preferences-context';

type PreferencesInput = {
  theme?: UserTheme;
  locale?: Locale;
  studioHintDismissed?: true;
  measurementSystem?: SavedMeasurementSystem;
};

const studioHintStorageKey = 'dm-tool-studio-hint-dismissed';

const measurementSystemStorageKey = 'dm-tool-measurement-system';

const savedThemes: Record<Theme, UserTheme> = { dark: 'DARK', light: 'LIGHT', system: 'SYSTEM' };

const savedMeasurementSystems: Record<MeasurementSystem, SavedMeasurementSystem> = {
  metric: 'METRIC',
  imperial: 'IMPERIAL',
};

export function UserPreferencesProvider({ userKey, children }: { userKey: string; children: ReactNode }) {
  const { i18n } = useLingui();
  const { storage } = usePlatform();
  const { theme, setTheme: applyTheme } = useTheme();
  const { locale, setLocale: applyLocale } = useLocale();
  const { execute } = useUpdateMyPreferencesMutation();
  const { enqueue } = useMutationQueue();
  const changes = useRef<Record<PreferenceField, number>>({ theme: 0, locale: 0, measurementSystem: 0 });
  const [measurementSystem, setMeasurementSystemHere] = useState<MeasurementSystem | null>(() => {
    const cached = storage.get(measurementSystemStorageKey);
    return isMeasurementSystem(cached) ? cached : null;
  });
  const latest = useRef({ theme, locale, measurementSystem });
  const [wasHintDismissedAtStart] = useState(() => storage.get(studioHintStorageKey) === 'true');
  const [isHintDismissed, setIsHintDismissed] = useState(wasHintDismissedAtStart);
  const [isSavedKnown, setIsSavedKnown] = useState(false);

  useEffect(() => {
    latest.current = { theme, locale, measurementSystem };
  }, [locale, measurementSystem, theme]);

  const noteChange = useCallback(
    (field: PreferenceField) => {
      changes.current[field] += 1;
      markPreferenceUnsaved(storage, userKey, field);
    },
    [storage, userKey],
  );

  const save = useCallback(
    async (input: PreferencesInput) => {
      const sent = { ...changes.current };
      await enqueue(() => execute({ input }));
      const isLatest = (field: PreferenceField) => field in input && changes.current[field] === sent[field];
      markPreferencesSaved(storage, userKey, Object.values(PreferenceField).filter(isLatest));
    },
    [enqueue, execute, storage, userKey],
  );

  const saveChange = useCallback(
    (input: PreferencesInput) => {
      save(input).catch(() =>
        toast({
          title: i18n._(msg`Not saved to your account`),
          description: i18n._(msg`The change applies on this device for now.`),
          tone: Tone.Warning,
        }),
      );
    },
    [i18n, save],
  );

  const setTheme = useCallback(
    (next: Theme) => {
      noteChange(PreferenceField.Theme);
      applyTheme(next);
      saveChange({ theme: savedThemes[next] });
    },
    [applyTheme, noteChange, saveChange],
  );

  const setLocale = useCallback(
    (next: Locale) => {
      noteChange(PreferenceField.Locale);
      applyLocale(next);
      saveChange({ locale: next });
    },
    [applyLocale, noteChange, saveChange],
  );

  const applyMeasurementSystem = useCallback(
    (next: MeasurementSystem | null) => {
      if (next) {
        storage.set(measurementSystemStorageKey, next);
      } else {
        storage.remove(measurementSystemStorageKey);
      }
      setMeasurementSystemHere(next);
    },
    [storage],
  );

  const setMeasurementSystem = useCallback(
    (next: MeasurementSystem) => {
      noteChange(PreferenceField.MeasurementSystem);
      applyMeasurementSystem(next);
      saveChange({ measurementSystem: savedMeasurementSystems[next] });
    },
    [applyMeasurementSystem, noteChange, saveChange],
  );

  const dismissHintHere = useCallback(() => {
    storage.set(studioHintStorageKey, 'true');
    setIsHintDismissed(true);
  }, [storage]);

  const dismissStudioHint = useCallback(() => {
    if (!isHintDismissed) {
      dismissHintHere();
      save({ studioHintDismissed: true }).catch(() => undefined);
    }
  }, [dismissHintHere, isHintDismissed, save]);

  const adoptSaved = useCallback(
    (saved: SavedPreferences) => {
      const marked = readUnsavedPreferences(storage, userKey);
      const unsaved = marked.filter((field) => changes.current[field] === 0);
      const outgoing: PreferencesInput = {};

      if (marked.length === 0) {
        forgetUnsavedPreferences(storage);
      }

      if (unsaved.includes(PreferenceField.Theme)) {
        outgoing.theme = savedThemes[latest.current.theme];
      } else if (changes.current.theme === 0) {
        const savedTheme = Object.values(Theme).find((candidate) => savedThemes[candidate] === saved.theme);
        if (savedTheme) {
          applyTheme(savedTheme);
        } else if (!saved.theme) {
          outgoing.theme = savedThemes[latest.current.theme];
        }
      }

      if (unsaved.includes(PreferenceField.Locale)) {
        outgoing.locale = latest.current.locale;
      } else if (changes.current.locale === 0) {
        if (isLocale(saved.locale)) {
          applyLocale(saved.locale);
        } else if (!saved.locale) {
          outgoing.locale = latest.current.locale;
        }
      }

      if (unsaved.includes(PreferenceField.MeasurementSystem) && latest.current.measurementSystem) {
        outgoing.measurementSystem = savedMeasurementSystems[latest.current.measurementSystem];
      } else if (changes.current.measurementSystem === 0) {
        const savedSystem = saved.measurementSystem?.toLowerCase();
        if (isMeasurementSystem(savedSystem)) {
          applyMeasurementSystem(savedSystem);
        } else if (!savedSystem) {
          applyMeasurementSystem(null);
        }
      }

      setIsSavedKnown(true);
      if (saved.studioHintDismissed) {
        dismissHintHere();
      } else if (wasHintDismissedAtStart) {
        outgoing.studioHintDismissed = true;
      }

      unsaved.forEach(noteChange);

      if (Object.keys(outgoing).length > 0) {
        save(outgoing).catch(() => undefined);
      }
    },
    [
      applyLocale,
      applyMeasurementSystem,
      applyTheme,
      dismissHintHere,
      noteChange,
      save,
      storage,
      userKey,
      wasHintDismissedAtStart,
    ],
  );

  const value = useMemo<UserPreferences>(
    () => ({
      theme,
      setTheme,
      locale,
      setLocale,
      measurementSystem,
      setMeasurementSystem,
      isStudioHintVisible: isSavedKnown && !isHintDismissed,
      dismissStudioHint,
      adoptSaved,
    }),
    [
      adoptSaved,
      dismissStudioHint,
      isHintDismissed,
      isSavedKnown,
      locale,
      measurementSystem,
      setLocale,
      setMeasurementSystem,
      setTheme,
      theme,
    ],
  );

  return <UserPreferencesContext.Provider value={value}>{children}</UserPreferencesContext.Provider>;
}

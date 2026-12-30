import { useLingui } from '@lingui/react/macro';

type Superseded = { readonly superseded: string | null | undefined; readonly keptForStudio: string | null | undefined };

export function useSupersededReason(): (version: Superseded) => string | undefined {
  const { t } = useLingui();

  return ({ superseded, keptForStudio }) => {
    const reasons: Record<string, string> = {
      KEPT_FOR_STUDIO: t`Kept for Studio ${keptForStudio}, which cannot run a newer version yet.`,
      WAITS_FOR_MIGRATION: t`Goes by itself when the characters and stat blocks are converted.`,
      STUDIO_UNKNOWN: t`Kept because it is not known which version the newest Studio can run.`,
      REMOVABLE: t`Replaced by a newer version, goes by itself soon.`,
    };

    return superseded == null ? undefined : reasons[superseded];
  };
}

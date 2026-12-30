import { graphql } from 'react-relay';

import { useLocale } from '../i18n/locale-provider';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { useExtensionsQuery } from './__generated__/useExtensionsQuery.graphql';
import { type InstalledPlugin, installedPlugins } from './installed-plugins';

export type ContentPack = useExtensionsQuery['response']['contentPacks'][number];
export type RulePlugin = InstalledPlugin<useExtensionsQuery['response']['rulePluginVersions'][number]>;

export function useExtensions(): { plugins: RulePlugin[]; packs: readonly ContentPack[] } {
  const { locale } = useLocale();
  const { rulePluginVersions, contentPacks } = useRevisitedQuery<useExtensionsQuery>(
    graphql`
      query useExtensionsQuery($locale: String!) {
        rulePluginVersions(locale: $locale) {
          pluginId
          systemId
          ruleSystemName
          version
          api
          languages
          license
          installedAt
          isActive
          superseded
          keptForStudio
        }
        contentPacks(locale: $locale) {
          id
          packId
          systemId
          ruleSystemName
          version
          languages
          importedAt
          sources {
            bookId
            name
          }
          entryCount
          types {
            type
            count
            typeDefinition
          }
          isFromPlugin
          retiredAt
          cleanedUpAt
        }
      }
    `,
    { locale },
  );

  return { plugins: installedPlugins(rulePluginVersions), packs: contentPacks };
}

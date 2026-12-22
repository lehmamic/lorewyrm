import { ArticleScopeKind } from '../../articles/article-scope';
import { QueryBoundary } from '../../relay/query-boundary';
import { useActiveContext } from '../../routing/use-active-context';
import { useRegisterAppCommands } from '../app-commands-context';
import { ArticleCommands } from './article-commands';
import { EncounterCommands } from './encounter-commands';
import { SessionCommands } from './session-commands';
import { StatblockCommands } from './statblock-commands';
import { useAppearanceCommands } from './use-appearance-commands';
import { useBookCommands } from './use-book-commands';
import { useCompendiumCommands } from './use-compendium-commands';
import { useContentCommands } from './use-content-commands';
import { useCreateCommands } from './use-create-commands';
import { useNavigationCommands } from './use-navigation-commands';
import { usePageCommands } from './use-page-commands';
import { useRefreshCommand } from './use-refresh-command';
import { useSideToolCommands } from './use-side-tool-commands';
import { useStudioCommands } from './use-studio-commands';

export function CoreAppCommands() {
  const { campaignId, worldId } = useActiveContext();
  const scopeId = campaignId ?? worldId;

  useRegisterAppCommands(useNavigationCommands());
  useRegisterAppCommands(useContentCommands());
  useRegisterAppCommands(useCompendiumCommands());
  useRegisterAppCommands(useBookCommands());
  useRegisterAppCommands(useCreateCommands());
  useRegisterAppCommands(useAppearanceCommands());
  useRegisterAppCommands(usePageCommands());
  useRegisterAppCommands(useSideToolCommands());
  useRegisterAppCommands(useRefreshCommand());
  useRegisterAppCommands(useStudioCommands());

  return (
    scopeId && (
      <QueryBoundary key={scopeId} fallback={null} errorFallback={null}>
        <ArticleCommands kind={campaignId ? ArticleScopeKind.Campaign : ArticleScopeKind.World} id={scopeId} />
        {campaignId && <SessionCommands campaignId={campaignId} />}
        {campaignId && <EncounterCommands campaignId={campaignId} />}
        {campaignId && <StatblockCommands campaignId={campaignId} />}
      </QueryBoundary>
    )
  );
}

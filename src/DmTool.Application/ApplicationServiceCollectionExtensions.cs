using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Appearances;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Books;
using DmTool.Application.Campaigns;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Secrets;
using DmTool.Application.Cleanup;
using DmTool.Application.Compendium;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Encounters;
using DmTool.Application.Images;
using DmTool.Application.Invitations;
using DmTool.Application.Notifications;
using DmTool.Application.Migrations;
using DmTool.Application.Packages;
using DmTool.Application.RulePlugins;
using DmTool.Application.RuleSystems;
using DmTool.Application.Sessions;
using DmTool.Application.Sessions.Logs;
using DmTool.Application.Statblocks;
using DmTool.Application.Worlds;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;

namespace DmTool.Application;

public static class ApplicationServiceCollectionExtensions
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton<IClock>(SystemClock.Instance);
        services.AddSingleton<ContentPackWriteLock>();

        services.AddScoped<IAuthorizationPolicy, AuthorizationPolicy>();
        services.AddScoped<UploadedImages>();
        services.AddScoped<CoverImages>();
        services.AddScoped<RuleSystemDirectory>();
        services.AddScoped<WorldDrafts>();
        services.AddScoped<WorldResponses>();
        services.AddScoped<CampaignResponses>();
        services.AddScoped<ArticleScopes>();
        services.AddScoped<UsableEntries>();
        services.AddScoped<LootReferences>();
        services.AddScoped<EntryReplacementCatalog>();
        services.AddScoped<CompendiumEntryLookup>();
        services.AddScoped<EntryReferenceScanner>();
        services.AddScoped<ReferencingObjectDescriber>();
        services.AddScoped<CompendiumUsage>();
        services.AddScoped<RemovedContentCleanup>();
        services.AddScoped<RulePluginUsage>();
        services.AddScoped<OrphanedImages>();
        services.AddScoped<CleanupRestorer>();
        services.AddScoped<NpcReferences>();
        services.AddScoped<ArticleDetails>();
        services.AddScoped<ArticleResponses>();
        services.AddScoped<ReaderLanguage>();
        services.AddScoped<CharacterAccess>();
        services.AddScoped<CharacterSecretNotifier>();
        services.AddScoped<CharacterSecrets>();
        services.AddScoped<CharacterRules>();
        services.AddScoped<CharacterOptions>();
        services.AddScoped<CharacterRuleEngine>();
        services.AddScoped<CharacterCalculator>();
        services.AddScoped<CalculationRepeater>();
        services.AddScoped<CharacterResponses>();
        services.AddScoped<CharacterLoader>();
        services.AddScoped<NpcReturn>();
        services.AddScoped<CharacterAdditionEditor>();
        services.AddScoped<MigrationRuns>();
        services.AddScoped<MigrationRunResponses>();
        services.AddScoped<MigrationRunExecutor>();
        services.AddScoped<ReplacementRunExecutor>();
        services.AddScoped<MigrationRunReverter>();
        services.AddScoped<CharacterMigrator>();
        services.AddScoped<StatblockMigrator>();
        services.AddScoped<MigrationTrial>();
        services.AddScoped<SessionAccess>();
        services.AddScoped<SessionNotifier>();
        services.AddScoped<SessionMailer>();
        services.AddScoped<SessionResponses>();
        services.AddScoped<SessionEditor>();
        services.AddScoped<CurrentConditions>();
        services.AddScoped<NpcFightVitals>();
        services.AddScoped<NpcFightMaximums>();
        services.AddScoped<SessionLogAccess>();
        services.AddScoped<SessionLogResponses>();
        services.AddScoped<SessionLogEditor>();
        services.AddScoped<ContenderLoader>();
        services.AddScoped<HazardContenderLoader>();
        services.AddScoped<NotificationResponses>();
        services.AddScoped<RetractedNotifications>();
        services.AddScoped<StatblockAccess>();
        services.AddScoped<StatblockRules>();
        services.AddScoped<StatblockResolver>();
        services.AddScoped<StatblockBases>();
        services.AddScoped<OpponentLoader>();
        services.AddScoped<CombatantSourceLoader>();
        services.AddScoped<EncounterAccess>();
        services.AddScoped<EncounterReferences>();
        services.AddScoped<EncounterResponses>();
        services.AddScoped<OpponentNames>();
        services.AddScoped<EncounterEditor>();
        services.AddScoped<PlayedEncounters>();
        services.AddScoped<PlayedScenes>();
        services.AddScoped<KnownPeople>();
        services.AddScoped<Invitees>();
        services.AddScoped<InvitationAccess>();
        services.AddScoped<InvitationMailer>();
        services.AddScoped<BookCatalog>();
        services.AddScoped<FacetCatalog>();
        services.AddScoped<FacetRefresh>();
        services.AddScoped<ValueNameCatalog>();
        services.AddScoped<RarityCatalog>();
        services.AddScoped<EntryListOrderCatalog>();
        services.AddScoped<ContentPackImporter>();
        services.AddScoped<ContentPackRetirements>();
        services.AddScoped<PluginCompendium>();
        services.AddScoped<RulePluginInstaller>();
        services.AddScoped<SupersededRulePlugins>();
        services.AddScoped<RulePluginSelection>();
        services.AddScoped<GoldenCaseRunner>();
        services.AddScoped<ICompendiumSourceAccess, CompendiumSourceAccess>();

        services.AddMediator(options =>
        {
            options.ServiceLifetime = ServiceLifetime.Scoped;
            options.Telemetry.EnableMetrics = true;
            options.Telemetry.EnableTracing = true;
            options.PipelineBehaviors = [typeof(RuleEngineFailureLogging<,>)];
        });

        return services;
    }
}

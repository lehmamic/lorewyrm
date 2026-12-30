using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Mail;
using DmTool.Application.Abstractions.Packages;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Application.Abstractions.StudioReleases;
using DmTool.Application.Sessions;
using DmTool.Domain.RulePlugins;
using DmTool.Infrastructure.Compendium;
using DmTool.Infrastructure.DataProtection;
using DmTool.Infrastructure.Images;
using DmTool.Infrastructure.Mail;
using DmTool.Infrastructure.Migrations;
using DmTool.Infrastructure.Packages;
using DmTool.Infrastructure.Persistence;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Books;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Characters;
using DmTool.Infrastructure.Persistence.Cleanup;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.Compendium.Migration;
using DmTool.Infrastructure.Persistence.Encounters;
using DmTool.Infrastructure.Persistence.Mail;
using DmTool.Infrastructure.Persistence.Migrations;
using DmTool.Infrastructure.Persistence.Notifications;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Infrastructure.Persistence.RulesContent;
using DmTool.Infrastructure.Persistence.Serialization;
using DmTool.Infrastructure.Persistence.Sessions;
using DmTool.Infrastructure.Persistence.Statblocks;
using DmTool.Infrastructure.Persistence.Users;
using DmTool.Infrastructure.Persistence.Worlds;
using DmTool.Infrastructure.RuleEngine;
using DmTool.Infrastructure.StudioReleases;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using NodaTime;

namespace DmTool.Infrastructure;

public static class InfrastructureServiceCollectionExtensions
{
    public const string DatabaseConnectionName = "dmtool";
    public const string MailConnectionName = "mail";

    public static IHostApplicationBuilder AddInfrastructure(this IHostApplicationBuilder builder)
    {
        MongoSerialization.Register();

        builder.AddMongoDBClient(DatabaseConnectionName, configureClientSettings: MongoCompression.Use);

        builder.Services.AddSingleton<DataProtectionKeyStore>();

        builder.Services.AddScoped<IUserRepository, MongoUserRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, UserIndexes>();
        builder.Services.AddScoped<IUserPreferencesRepository, MongoUserPreferencesRepository>();
        builder.Services.AddScoped<IWorldRepository, MongoWorldRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, WorldIndexes>();
        builder.Services.AddScoped<ICampaignRepository, MongoCampaignRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, CampaignIndexes>();
        builder.Services.AddScoped<IArticleRepository, MongoArticleRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, ArticleIndexes>();
        builder.Services.AddSingleton<ICollectionMigration, ArticleFieldMigration>();
        builder.Services.AddSingleton<ICollectionMigration, ArticleLanguageMigration>();
        builder.Services.AddSingleton<ICollectionMigration, ArticleStatusMigration>();
        builder.Services.AddSingleton<ICollectionMigration, ArticlePlayedMigration>();
        builder.Services.AddSingleton<ICollectionMigration, NpcVitalsMigration>();
        builder.Services.AddScoped<ICharacterRepository, MongoCharacterRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, CharacterIndexes>();
        builder.Services.AddSingleton<ICollectionMigration, CharacterStateVersionMigration>();
        builder.Services.AddSingleton<ICollectionMigration, CompanionLinkMigration>();
        builder.Services.AddScoped<ICharacterSecretRepository, MongoCharacterSecretRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, CharacterSecretIndexes>();
        builder.Services.AddScoped<ISessionRepository, MongoSessionRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, SessionIndexes>();
        builder.Services.AddScoped<ISessionLogRepository, MongoSessionLogRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, SessionLogIndexes>();
        builder.Services.AddScoped<INotificationRepository, MongoNotificationRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, NotificationIndexes>();
        builder.Services.AddScoped<IStatblockRepository, MongoStatblockRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, StatblockIndexes>();
        builder.Services.AddSingleton<ICollectionMigration, StatblockStateVersionMigration>();
        builder.Services.AddScoped<IEncounterRepository, MongoEncounterRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, EncounterIndexes>();
        builder.Services.AddSingleton<ICollectionMigration, EncounterPlayedMigration>();
        builder.Services.AddSingleton<ICollectionMigration, EncounterSceneMigration>();
        builder.Services.AddScoped<IMigrationRunRepository, MongoMigrationRunRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, MigrationIndexes>();
        builder.Services.AddReferencingDocuments();
        builder.Services.AddSingleton<RulesContentCache>();
        builder.Services.AddSingleton<RulePluginCache>();
        builder.Services.AddScoped<MongoRulePluginRepository>();
        builder.Services.AddScoped<IRulePluginRepository, CachedRulePluginRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, RulePluginIndexes>();
        builder.Services.AddScoped<IPublishedStudioRepository, MongoPublishedStudioRepository>();
        builder.Services.AddSingleton<CompendiumEntryCache>();
        builder.Services.AddScoped<MongoCompendiumRepository>();
        builder.Services.AddScoped<ICompendiumRepository, CachedCompendiumRepository>();
        builder.Services.AddScoped<ICompendiumEntryReader>(services => services.GetRequiredService<ICompendiumRepository>());
        builder.Services.AddScoped<ICompendiumEntryStore>(services => services.GetRequiredService<ICompendiumRepository>());
        builder.Services.AddSingleton<ICollectionIndexes, CompendiumEntryIndexes>();
        builder.Services.AddScoped<MongoEntryReplacementRepository>();
        builder.Services.AddScoped<IEntryReplacementRepository, CachedEntryReplacementRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, EntryReplacementIndexes>();
        builder.Services.AddScoped<ICleanupJournal, MongoCleanupJournal>();
        builder.Services.AddSingleton<ICollectionIndexes, CleanupIndexes>();
        builder.Services.AddSingleton<ICollectionMigration, CompendiumLayerMigration>();
        builder.Services.AddSingleton<ICollectionMigration, EntrySortValueMigration>();
        builder.Services.AddScoped<IBookContentRepository, MongoBookContentRepository>();
        builder.Services.AddScoped<IRetiredBookSectionStore>(services => services.GetRequiredService<IBookContentRepository>());
        builder.Services.AddSingleton<ICollectionIndexes, BookSectionIndexes>();
        builder.Services.AddSingleton<ICollectionMigration, BookSectionLayerMigration>();
        builder.Services.AddSingleton<ContentPackCache>();
        builder.Services.AddScoped<MongoContentPackRepository>();
        builder.Services.AddScoped<IContentPackRepository, CachedContentPackRepository>();
        builder.Services.AddScoped<IBookLicenseRepository, MongoBookLicenseRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, BookLicenseIndexes>();
        builder.Services.AddScoped<IBookUnlockRepository, MongoBookUnlockRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, BookUnlockIndexes>();
        builder.Services.AddSingleton<MongoMailOutbox>();
        builder.Services.AddSingleton<IMailOutbox>(services => services.GetRequiredService<MongoMailOutbox>());
        builder.Services.AddSingleton<ICollectionIndexes, OutgoingMailIndexes>();
        builder.Services.AddScoped<ISessionMailQueue, MongoSessionMailQueue>();
        builder.Services.AddSingleton<ICollectionIndexes, SessionMailIndexes>();
        builder.Services.AddSingleton(SessionMails(builder.Configuration));
        builder.Services.AddScoped<IImageStore, GridFsImageStore>();
        builder.Services.AddScoped<IUsedImages, MongoUsedImages>();
        builder.Services.AddSingleton<ICollectionIndexes, ImageIndexes>();
        builder.Services.AddHostedService<MongoIndexInitializer>();
        builder.Services.AddHostedService<MongoMigrationRunner>();

        AddMailDispatch(builder);

        builder.Services.AddSingleton(new RuleEngineOptions());
        builder.Services.AddSingleton<IRuleEngine, JintRuleEngine>();
        AddRulePluginOptions(builder);
        builder.Services.AddSingleton<IRulePluginBundleSource, BundledRulePluginReader>();
        builder.Services.AddHostedService<RulePluginStartup>();

        var compendium = builder.Configuration.GetSection(CompendiumOptions.Section);
        builder.Services.AddSingleton(new CompendiumOptions
        {
            PackPath = compendium[nameof(CompendiumOptions.PackPath)],
        });
        builder.Services.AddSingleton<IContentPackSource, ContentPackFolderReader>();
        builder.Services.AddSingleton(new PackageArchiveLimits());
        builder.Services.AddSingleton<IPackageArchiveReader, ZipPackageArchiveReader>();
        builder.Services.AddHostedService<CompendiumPackStartup>();
        builder.Services.AddHostedService<MigrationRunDispatcher>();
        builder.Services.AddSingleton(new StudioReleaseOptions
        {
            NewestUrl = builder.Configuration.GetSection(StudioReleaseOptions.Section)[nameof(StudioReleaseOptions.NewestUrl)],
        });
        builder.Services.AddSingleton<IStudioReleaseSource>(services => new GitHubStudioReleases(
            services.GetRequiredService<StudioReleaseOptions>(),
            new SocketsHttpHandler { PooledConnectionLifetime = TimeSpan.FromMinutes(5) },
            services.GetRequiredService<ILogger<GitHubStudioReleases>>()));
        builder.Services.AddHostedService<StudioReleaseWatcher>();

        return builder;
    }

    private static void AddRulePluginOptions(IHostApplicationBuilder builder)
    {
        var section = builder.Configuration.GetSection(RulePluginOptions.Section);
        var options = new RulePluginOptions
        {
            BundlePath = section[nameof(RulePluginOptions.BundlePath)] ?? RulePluginOptions.DefaultBundlePath,
            PreferPrereleases = section.GetValue<bool>(nameof(RulePluginOptions.PreferPrereleases)),
        };
        var isDevelopment = builder.Environment.IsDevelopment();

        builder.Services.AddSingleton(options);
        builder.Services.AddSingleton(new PluginUpdatePolicy(options.PreferPrereleases && isDevelopment));
        if (options.PreferPrereleases && !isDevelopment)
        {
            builder.Services.AddHostedService<IgnoredPrereleasePreferenceWarning>();
        }
    }

    private static SessionMailOptions SessionMails(IConfiguration configuration) =>
        new(configuration.GetSection(SessionMailOptions.Section)
            .GetValue<TimeSpan?>(nameof(SessionMailOptions.QuietPeriod)) is { } quietPeriod
            ? Duration.FromTimeSpan(quietPeriod)
            : SessionMailOptions.DefaultQuietPeriod);

    private static void AddMailDispatch(IHostApplicationBuilder builder)
    {
        if (builder.Configuration.GetConnectionString(MailConnectionName) is not { Length: > 0 } connection)
        {
            builder.Services.AddSingleton(new MailSender(MailConnection.DefaultFromName, Address: null));
            builder.Services.AddHostedService<MissingMailConnectionWarning>();
            return;
        }

        var mail = MailConnection.Parse(connection);
        builder.Services.AddSingleton(mail);
        builder.Services.AddSingleton(new MailSender(mail.FromName, mail.From));
        builder.Services.AddSingleton<IMailTransport, SmtpMailTransport>();
        builder.Services.AddHostedService<MailDispatcher>();
        builder.Services.AddHostedService<SessionMailDispatcher>();
    }
}

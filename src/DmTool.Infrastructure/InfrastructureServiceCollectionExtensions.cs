using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.Compendium;
using DmTool.Infrastructure.DataProtection;
using DmTool.Infrastructure.Images;
using DmTool.Infrastructure.Persistence;
using DmTool.Infrastructure.Persistence.Articles;
using DmTool.Infrastructure.Persistence.Campaigns;
using DmTool.Infrastructure.Persistence.Compendium;
using DmTool.Infrastructure.Persistence.RulePlugins;
using DmTool.Infrastructure.Persistence.Serialization;
using DmTool.Infrastructure.Persistence.Users;
using DmTool.Infrastructure.Persistence.Worlds;
using DmTool.Infrastructure.RuleEngine;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace DmTool.Infrastructure;

public static class InfrastructureServiceCollectionExtensions
{
    public const string DatabaseConnectionName = "dmtool";

    public static IHostApplicationBuilder AddInfrastructure(this IHostApplicationBuilder builder)
    {
        MongoSerialization.Register();

        builder.AddMongoDBClient(DatabaseConnectionName);

        builder.Services.AddSingleton<DataProtectionKeyStore>();

        builder.Services.AddScoped<IUserRepository, MongoUserRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, UserIndexes>();
        builder.Services.AddScoped<IWorldRepository, MongoWorldRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, WorldIndexes>();
        builder.Services.AddScoped<ICampaignRepository, MongoCampaignRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, CampaignIndexes>();
        builder.Services.AddScoped<IArticleRepository, MongoArticleRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, ArticleIndexes>();
        builder.Services.AddScoped<IRulePluginRepository, MongoRulePluginRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, RulePluginIndexes>();
        builder.Services.AddScoped<ICompendiumRepository, MongoCompendiumRepository>();
        builder.Services.AddSingleton<ICollectionIndexes, CompendiumEntryIndexes>();
        builder.Services.AddScoped<IContentPackRepository, MongoContentPackRepository>();
        builder.Services.AddScoped<IImageStore, GridFsImageStore>();
        builder.Services.AddHostedService<MongoIndexInitializer>();

        builder.Services.AddSingleton(new RuleEngineOptions());
        builder.Services.AddSingleton<IRuleEngine, JintRuleEngine>();
        builder.Services.AddSingleton(new RulePluginOptions
        {
            BundlePath = builder.Configuration[$"{RulePluginOptions.Section}:{nameof(RulePluginOptions.BundlePath)}"]
                         ?? RulePluginOptions.DefaultBundlePath,
        });
        builder.Services.AddSingleton<IRulePluginBundleSource, BundledRulePluginReader>();
        builder.Services.AddHostedService<RulePluginStartup>();

        var compendium = builder.Configuration.GetSection(CompendiumOptions.Section);
        builder.Services.AddSingleton(new CompendiumOptions
        {
            PackPath = compendium[nameof(CompendiumOptions.PackPath)],
            UnlockedSources = SplitList(compendium[nameof(CompendiumOptions.UnlockedSources)])
                              ?? compendium.GetSection(nameof(CompendiumOptions.UnlockedSources)).GetChildren()
                                  .Select(child => child.Value).OfType<string>().ToArray(),
        });
        builder.Services.AddSingleton<IContentPackSource, ContentPackFolderReader>();
        builder.Services.AddSingleton(new ContentPackArchiveLimits());
        builder.Services.AddSingleton<IContentPackArchiveReader, ZipContentPackArchiveReader>();
        builder.Services.AddSingleton<ICompendiumSourceAccess, ConfiguredCompendiumSourceAccess>();
        builder.Services.AddHostedService<CompendiumPackStartup>();

        return builder;
    }

    private static string[]? SplitList(string? value) =>
        string.IsNullOrWhiteSpace(value)
            ? null
            : value.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
}

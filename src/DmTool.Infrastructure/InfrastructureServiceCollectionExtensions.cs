using DmTool.Application.Abstractions.Images;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Abstractions.RuleEngine;
using DmTool.Infrastructure.DataProtection;
using DmTool.Infrastructure.Images;
using DmTool.Infrastructure.Persistence;
using DmTool.Infrastructure.Persistence.Campaigns;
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
        builder.Services.AddScoped<IImageStore, GridFsImageStore>();
        builder.Services.AddHostedService<MongoIndexInitializer>();

        builder.Services.AddSingleton(new RuleEngineOptions());
        builder.Services.AddSingleton<IRuleEngine, JintRuleEngine>();

        return builder;
    }
}

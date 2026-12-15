using DmTool.Application.Abstractions.Persistence;
using DmTool.Infrastructure.DataProtection;
using DmTool.Infrastructure.Persistence;
using DmTool.Infrastructure.Persistence.Serialization;
using DmTool.Infrastructure.Persistence.Users;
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
        builder.Services.AddHostedService<MongoIndexInitializer>();

        return builder;
    }
}

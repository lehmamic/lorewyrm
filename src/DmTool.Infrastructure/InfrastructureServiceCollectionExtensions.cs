using DmTool.Infrastructure.DataProtection;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace DmTool.Infrastructure;

public static class InfrastructureServiceCollectionExtensions
{
    public const string DatabaseConnectionName = "dmtool";

    public static IHostApplicationBuilder AddInfrastructure(this IHostApplicationBuilder builder)
    {
        builder.AddMongoDBClient(DatabaseConnectionName);

        builder.Services.AddSingleton<DataProtectionKeyStore>();

        return builder;
    }
}

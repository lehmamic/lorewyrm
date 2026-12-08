using DmTool.Infrastructure.DataProtection;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.DataProtection.KeyManagement;

namespace DmTool.Server.DataProtection;

public static class DataProtectionExtensions
{
    private const string ApplicationName = "lorewyrm";

    public static TBuilder AddPersistentDataProtection<TBuilder>(this TBuilder builder)
        where TBuilder : IHostApplicationBuilder
    {
        builder.Services.AddDataProtection().SetApplicationName(ApplicationName);

        builder.Services
            .AddOptions<KeyManagementOptions>()
            .Configure<DataProtectionKeyStore>((options, store) => options.XmlRepository = new MongoXmlRepository(store));

        return builder;
    }
}

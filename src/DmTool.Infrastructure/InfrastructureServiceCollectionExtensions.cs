using DmTool.Application.Abstractions.Mail;
using DmTool.Infrastructure.DataProtection;
using DmTool.Infrastructure.Mail;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

namespace DmTool.Infrastructure;

public static class InfrastructureServiceCollectionExtensions
{
    public const string DatabaseConnectionName = "dmtool";

    public const string MailConnectionName = "mail";

    public static IHostApplicationBuilder AddInfrastructure(this IHostApplicationBuilder builder)
    {
        builder.AddMongoDBClient(DatabaseConnectionName);

        builder.Services.AddSingleton<DataProtectionKeyStore>();

        builder.Services.Configure<MailOptions>(options =>
            options.ConnectionString = builder.Configuration.GetConnectionString(MailConnectionName));
        builder.Services.AddSingleton<IMailOutbox, MongoMailOutbox>();
        builder.Services.AddSingleton<IMailTransport, SmtpMailTransport>();
        builder.Services.AddHostedService<MailDispatcher>();

        return builder;
    }
}

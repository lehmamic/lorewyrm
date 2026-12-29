using Microsoft.AspNetCore.Hosting;

namespace DmTool.IntegrationTests.Api;

public sealed class ImmediateMailApi : ApiFactory
{
    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.UseSetting("SessionMails:QuietPeriod", "00:00:00");
    }
}

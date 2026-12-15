using DmTool.Application.Authorization;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;

namespace DmTool.Application;

public static class ApplicationServiceCollectionExtensions
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton<IClock>(SystemClock.Instance);

        services.AddScoped<IAuthorizationPolicy, AuthorizationPolicy>();

        services.AddMediator(options =>
        {
            options.ServiceLifetime = ServiceLifetime.Scoped;
            options.Telemetry.EnableMetrics = true;
            options.Telemetry.EnableTracing = true;
        });

        return services;
    }
}

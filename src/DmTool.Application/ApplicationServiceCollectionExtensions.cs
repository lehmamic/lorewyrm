using DmTool.Application.Appearances;
using DmTool.Application.Articles;
using DmTool.Application.Authorization;
using DmTool.Application.Invitations;
using DmTool.Application.Worlds;
using Microsoft.Extensions.DependencyInjection;
using NodaTime;

namespace DmTool.Application;

public static class ApplicationServiceCollectionExtensions
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton<IClock>(SystemClock.Instance);

        services.AddScoped<IAuthorizationPolicy, AuthorizationPolicy>();
        services.AddScoped<CoverImages>();
        services.AddScoped<WorldDrafts>();
        services.AddScoped<ArticleScopes>();
        services.AddScoped<KnownPeople>();
        services.AddScoped<Invitees>();
        services.AddScoped<InvitationAccess>();

        services.AddMediator(options =>
        {
            options.ServiceLifetime = ServiceLifetime.Scoped;
            options.Telemetry.EnableMetrics = true;
            options.Telemetry.EnableTracing = true;
        });

        return services;
    }
}

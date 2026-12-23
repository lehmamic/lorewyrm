using DmTool.Application.RulePlugins.Queries.GetPluginHost;
using Mediator;

namespace DmTool.Server.RulePlugins;

internal static class PluginHostEndpoints
{
    public const string Path = "/api/plugin-host";

    public static IEndpointRouteBuilder MapPluginHost(this IEndpointRouteBuilder app)
    {
        app.MapGet(Path, GetAsync).AllowAnonymous();

        return app;
    }

    private static async Task<IResult> GetAsync(
        HttpResponse response, IMediator mediator, CancellationToken cancellationToken)
    {
        var host = await mediator.Send(new GetPluginHostQuery(), cancellationToken);
        response.Headers.CacheControl = "no-store";

        return Results.Json(new PluginHostModel(host.ApiVersions, BuildId.Current, host.Plugins, host.Packs));
    }
}

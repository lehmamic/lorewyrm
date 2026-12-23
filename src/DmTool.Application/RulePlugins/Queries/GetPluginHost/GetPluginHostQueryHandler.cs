using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using Mediator;

namespace DmTool.Application.RulePlugins.Queries.GetPluginHost;

public sealed class GetPluginHostQueryHandler(
    IRulePluginRepository plugins, IContentPackRepository packs, IAuthorizationPolicy policy)
    : IQueryHandler<GetPluginHostQuery, PluginHostResponse>
{
    public async ValueTask<PluginHostResponse> Handle(GetPluginHostQuery query, CancellationToken cancellationToken) =>
        new(
            [.. HostApiVersions.Supported.Select(version => version.Value)],
            [
                .. (await plugins.ListInstalledAsync(cancellationToken))
                    .OrderBy(plugin => plugin.SystemId.Value, StringComparer.Ordinal)
                    .ThenBy(plugin => plugin.Version)
                    .Select(plugin => new PluginHostPluginResponse(
                        plugin.SystemId.Value, plugin.Version.Value, plugin.Api.Value)),
            ],
            policy.IsPackagePublisher ? await ListPacksAsync(cancellationToken) : null);

    private async Task<IReadOnlyList<PluginHostPackResponse>> ListPacksAsync(CancellationToken cancellationToken) =>
    [
        .. (await packs.ListAsync(cancellationToken))
            .OrderBy(pack => pack.Id.Value, StringComparer.Ordinal)
            .Select(pack => new PluginHostPackResponse(pack.Id.Value, pack.SystemId.Value, pack.Version)),
    ];
}

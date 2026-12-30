using DmTool.Domain.RulePlugins;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed record PublishedStudioDocument(string Id, string Version, IReadOnlyList<string> PluginApis)
{
    public const string CollectionName = "publishedStudio";

    public const string NewestId = "newest";

    public static PublishedStudioDocument From(PublishedStudio studio) =>
        new(NewestId, studio.Version, [.. studio.PluginApis.Select(api => api.Value)]);

    public PublishedStudio ToPublishedStudio() => new(Version, [.. PluginApis.Select(ApiVersion.From)]);
}

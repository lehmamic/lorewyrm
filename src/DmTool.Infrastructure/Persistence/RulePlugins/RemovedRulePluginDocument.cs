using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed record RemovedRulePluginDocument(string Id, string ContentHash, string ReplacedBy, Instant RemovedAt)
{
    public const string CollectionName = "removedRulePlugins";

    public static RemovedRulePluginDocument From(RemovedRulePlugin removed) =>
        new(removed.Id.Value, removed.ContentHash, removed.ReplacedBy.Value, removed.RemovedAt);

    public RemovedRulePlugin ToRemovedRulePlugin() =>
        new(RulePluginId.From(Id), ContentHash, RulePluginId.From(ReplacedBy), RemovedAt);
}

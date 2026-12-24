using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed record RemovedRulePluginDocument(
    string Id,
    string ContentHash,
    string ReplacedBy,
    Instant RemovedAt,
    IReadOnlyList<ReplacementClaimDocument>? Claims = null)
{
    public const string CollectionName = "removedRulePlugins";

    public static RemovedRulePluginDocument From(RemovedRulePlugin removed) =>
        new(
            removed.Id.Value,
            removed.ContentHash,
            removed.ReplacedBy.Value,
            removed.RemovedAt,
            removed.Claims.Count == 0
                ? null
                : [.. removed.Claims.Select(claim => new ReplacementClaimDocument(claim.By.Value, claim.Replaces.Value))]);

    public RemovedRulePlugin ToRemovedRulePlugin() =>
        new(
            RulePluginId.From(Id),
            ContentHash,
            RulePluginId.From(ReplacedBy),
            RemovedAt,
            (Claims ?? []).Select(claim => new ReplacementClaim(
                CompendiumEntryId.From(claim.By), CompendiumEntryId.From(claim.Replaces), IsActive: false)));
}

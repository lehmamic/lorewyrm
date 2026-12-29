using DmTool.Domain.Compendium;
using DmTool.Domain.RulePlugins;
using MongoDB.Bson.Serialization.Attributes;
using NodaTime;

namespace DmTool.Infrastructure.Persistence.RulePlugins;

internal sealed record RemovedRulePluginDocument(
    string Id,
    string ContentHash,
    string ReplacedBy,
    Instant RemovedAt,
    IReadOnlyList<ReplacementClaimDocument>? Claims = null,
    [property: BsonIgnoreIfDefault] bool IsCleanedUp = false)
{
    public const string CollectionName = "removedRulePlugins";

    public static RemovedRulePluginDocument From(RemovedRulePlugin removed) =>
        new(
            removed.Id.Value,
            removed.ContentHash,
            (removed.ReplacedBy ?? NoReplacement(removed.Id)).Value,
            removed.RemovedAt,
            removed.Claims.Count == 0
                ? null
                : [.. removed.Claims.Select(claim => new ReplacementClaimDocument(claim.By.Value, claim.Replaces.Value))],
            removed.ReplacedBy is null);

    public RemovedRulePlugin ToRemovedRulePlugin() =>
        new(
            RulePluginId.From(Id),
            ContentHash,
            IsCleanedUp ? null : RulePluginId.From(ReplacedBy),
            RemovedAt,
            (Claims ?? []).Select(claim => new ReplacementClaim(
                CompendiumEntryId.From(claim.By), CompendiumEntryId.From(claim.Replaces), IsActive: false)));

    // A server of the former version cannot read a document without a replacement
    private static RulePluginId NoReplacement(RulePluginId id) =>
        RulePluginId.From($"{id.Value[..id.Value.IndexOf('@', StringComparison.Ordinal)]}@0.0.0{(id.Version.Value == "0.0.0" ? "-none" : "")}");
}

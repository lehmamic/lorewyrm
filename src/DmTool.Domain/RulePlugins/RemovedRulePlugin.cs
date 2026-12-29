using DmTool.Domain.Compendium;
using NodaTime;

namespace DmTool.Domain.RulePlugins;

public sealed class RemovedRulePlugin : Entity<RulePluginId>
{
    public RemovedRulePlugin(
        RulePluginId id,
        string contentHash,
        RulePluginId? replacedBy,
        Instant removedAt,
        IEnumerable<ReplacementClaim> claims)
    {
        if (id == replacedBy)
        {
            throw new DomainException("A rule plugin cannot be replaced by itself.");
        }

        Id = id;
        ContentHash = contentHash;
        ReplacedBy = replacedBy;
        RemovedAt = removedAt;
        Claims = [.. claims.Select(claim => claim with { IsActive = false })];
    }

    public string ContentHash { get; }

    public RulePluginId? ReplacedBy { get; }

    public Instant RemovedAt { get; }

    public IReadOnlyList<ReplacementClaim> Claims { get; }

    public static RemovedRulePlugin From(
        RulePluginReplacement replacement, IEnumerable<ReplacementClaim> claims, Instant now) =>
        new(replacement.Plugin.Id, replacement.Plugin.ContentHash, replacement.By.Id, now, claims);

    public static RemovedRulePlugin CleanedUp(RulePlugin plugin, IEnumerable<ReplacementClaim> claims, Instant now) =>
        new(plugin.Id, plugin.ContentHash, replacedBy: null, now, claims);

    public bool HasSameContent(string manifestJson, string script, string pack) =>
        ContentHash == RulePlugin.HashOf(manifestJson, script, pack);
}

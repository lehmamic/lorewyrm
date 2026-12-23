using NodaTime;

namespace DmTool.Domain.RulePlugins;

public sealed class RemovedRulePlugin : Entity<RulePluginId>
{
    public RemovedRulePlugin(RulePluginId id, string contentHash, RulePluginId replacedBy, Instant removedAt)
    {
        if (id == replacedBy)
        {
            throw new DomainException("A rule plugin cannot be replaced by itself.");
        }

        Id = id;
        ContentHash = contentHash;
        ReplacedBy = replacedBy;
        RemovedAt = removedAt;
    }

    public string ContentHash { get; }

    public RulePluginId ReplacedBy { get; }

    public Instant RemovedAt { get; }

    public static RemovedRulePlugin From(RulePluginReplacement replacement, Instant now) =>
        new(replacement.Plugin.Id, replacement.Plugin.ContentHash, replacement.By.Id, now);

    public bool HasSameContent(string manifestJson, string script, string pack) =>
        ContentHash == RulePlugin.HashOf(manifestJson, script, pack);
}

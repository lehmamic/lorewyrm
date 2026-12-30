using System.Text.Json;
using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Infrastructure.Persistence.RulesContent;

internal static class ContentKey
{
    public static string Of(params object?[] parts) => JsonSerializer.Serialize(parts);

    // The order of the tiers decides which version of an entry is shown, the order within a tier decides nothing
    public static string[][] Books(SourceAccess access, RuleSystemId systemId) =>
        [.. access.OpenTiersOf(systemId).Select(tier => tier.Order(StringComparer.Ordinal).ToArray())];
}

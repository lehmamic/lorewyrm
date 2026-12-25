namespace DmTool.Application.Campaigns;

public sealed record RuleOptionResponse(string OptionId, bool IsEnabled)
{
    public static IReadOnlyList<RuleOptionResponse> From(IReadOnlyDictionary<string, bool> options) =>
    [
        .. options.OrderBy(option => option.Key, StringComparer.Ordinal)
            .Select(option => new RuleOptionResponse(option.Key, option.Value)),
    ];
}

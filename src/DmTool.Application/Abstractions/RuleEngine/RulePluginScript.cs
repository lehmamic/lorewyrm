using System.Globalization;
using DmTool.Domain.Compendium;

namespace DmTool.Application.Abstractions.RuleEngine;

public sealed record RulePluginScript(string Id, string Version, string ApiVersion, string Source)
{
    public IReadOnlyDictionary<string, string> Name { get; init; } =
        new Dictionary<string, string> { [LocalizedText.Fallback] = Id };

    public int? ApiMajor =>
        int.TryParse(ApiVersion.Split('.')[0], NumberStyles.None, CultureInfo.InvariantCulture, out var major) ? major : null;
}

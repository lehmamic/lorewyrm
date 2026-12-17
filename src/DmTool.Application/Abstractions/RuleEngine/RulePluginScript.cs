using System.Globalization;

namespace DmTool.Application.Abstractions.RuleEngine;

public sealed record RulePluginScript(string Id, string Version, string ApiVersion, string Source)
{
    public int? ApiMajor =>
        int.TryParse(ApiVersion.Split('.')[0], NumberStyles.None, CultureInfo.InvariantCulture, out var major) ? major : null;
}

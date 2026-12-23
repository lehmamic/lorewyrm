using System.Reflection;

namespace DmTool.Server.RulePlugins;

internal static class BuildId
{
    public static string Current { get; } = From(
        typeof(BuildId).Assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
        ?? string.Empty);

    internal static string From(string informationalVersion) => informationalVersion[(informationalVersion.IndexOf('+') + 1)..];
}

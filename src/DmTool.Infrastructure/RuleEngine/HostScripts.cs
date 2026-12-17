namespace DmTool.Infrastructure.RuleEngine;

internal static class HostScripts
{
    public const string Primitives = "primitives.js";
    public const string ShimV1 = "shim-v1.js";

    public static IReadOnlyDictionary<int, string> EmbeddedShims { get; } = new Dictionary<int, string> { [1] = ShimV1 };

    public static string Read(string name)
    {
        using var stream = typeof(HostScripts).Assembly.GetManifestResourceStream($"{typeof(HostScripts).Namespace}.{name}")
            ?? throw new InvalidOperationException($"The host script {name} is not embedded.");
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}

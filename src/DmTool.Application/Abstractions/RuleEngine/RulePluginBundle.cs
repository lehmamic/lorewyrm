using DmTool.Application.Abstractions.Compendium;

namespace DmTool.Application.Abstractions.RuleEngine;

public sealed record RulePluginBundle(string Name, string Manifest, string Script, string Pack)
{
    public const string EmptyPack = """{"entries":[]}""";

    public IReadOnlyList<ContentPackBundle> Compendium { get; init; } = [];
}

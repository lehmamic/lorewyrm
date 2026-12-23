namespace DmTool.Application.Abstractions.RuleEngine;

public sealed record RulePluginBundle(string Name, string Manifest, string Script, string Pack)
{
    public const string EmptyPack = """{"entries":[]}""";
}

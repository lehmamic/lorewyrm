namespace DmTool.Application.Abstractions.RuleEngine;

public sealed record RulePluginBundle(string Name, string Manifest, string Script, string Pack);

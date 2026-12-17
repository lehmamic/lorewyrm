using System.Text.Json;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed record GoldenCase(string Name, string Plugin, string Operation, int Seed, JsonElement Input, JsonElement Expected)
{
    public override string ToString() => Name;
}

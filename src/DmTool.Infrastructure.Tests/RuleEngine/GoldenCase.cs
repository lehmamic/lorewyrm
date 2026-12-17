using System.Text.Json;

namespace DmTool.Infrastructure.Tests.RuleEngine;

public sealed record GoldenCase(
    string Name, string Operation, int Seed, string? Locale, JsonElement Input, JsonElement? Expected, string? Error);

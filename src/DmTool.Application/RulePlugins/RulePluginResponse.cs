using NodaTime;

namespace DmTool.Application.RulePlugins;

public sealed record RulePluginResponse(
    string Id,
    string SystemId,
    string Version,
    string Api,
    IReadOnlyDictionary<string, string> Name,
    IReadOnlyList<string> Languages,
    string License,
    string Manifest,
    string Script,
    string Pack,
    string? Theme,
    string ContentHash,
    Instant InstalledAt);

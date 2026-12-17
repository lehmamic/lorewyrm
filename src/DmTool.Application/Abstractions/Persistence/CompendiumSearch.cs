using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CompendiumSearch(
    RuleSystemId SystemId,
    IReadOnlyList<string> Types,
    string? Text,
    int Skip,
    int Take);

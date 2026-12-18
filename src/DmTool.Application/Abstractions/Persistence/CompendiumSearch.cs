using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record CompendiumSearch(
    RuleSystemId SystemId,
    SourceAccess Access,
    IReadOnlyList<string> Types,
    string? Text,
    int Skip,
    int Take);

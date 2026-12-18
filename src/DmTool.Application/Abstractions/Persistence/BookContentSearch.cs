using DmTool.Domain.Compendium;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record BookContentSearch(
    RuleSystemId SystemId,
    SourceAccess Access,
    BookId? BookId,
    string Text,
    string Locale,
    int Skip,
    int Take);

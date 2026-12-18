using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.Compendium;

internal static class SourceSelection
{
    public static string? Select(
        RuleSystemId systemId, IEnumerable<(string Source, SourceKind Kind)> candidates, SourceAccess access) =>
        candidates
            .Distinct()
            .Where(candidate => access.IsUnlocked(systemId, candidate.Source, candidate.Kind))
            .OrderByDescending(candidate => candidate.Kind == SourceKind.Book)
            .Select(candidate => candidate.Source)
            .FirstOrDefault();
}

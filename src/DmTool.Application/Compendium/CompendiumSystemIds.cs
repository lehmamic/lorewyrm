using DmTool.Domain;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal static class CompendiumSystemIds
{
    public static RuleSystemId Parse(string value) =>
        RuleSystemId.TryFrom(value, out var systemId)
            ? systemId
            : throw new DomainException($"'{value}' is not a rule system id.");
}

using DmTool.Application.Exceptions;
using DmTool.Domain.RuleSystems;

namespace DmTool.Application.Compendium;

internal static class CompendiumSystemIds
{
    public static RuleSystemId Parse(string value) =>
        RuleSystemId.TryFrom(value, out var systemId)
            ? systemId
            : throw new InvalidInputException($"'{value}' is not a rule system id.");
}

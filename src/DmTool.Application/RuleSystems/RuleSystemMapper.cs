using DmTool.Application.Exceptions;
using DmTool.Domain.RuleSystems;
using Riok.Mapperly.Abstractions;

namespace DmTool.Application.RuleSystems;

[Mapper]
internal static partial class RuleSystemMapper
{
    [MapperIgnoreSource(nameof(RuleSystem.IsActive))]
    public static partial RuleSystemResponse ToResponse(this RuleSystem system);

    public static RuleSystemResponse ToResponse(this RuleSystemId id) => RuleSystemCatalog.Get(id).ToResponse();

    public static RuleSystemId ParseRuleSystemId(string value) =>
        RuleSystemId.TryFrom(value, out var id)
            ? id
            : throw new InvalidInputException($"The rule system '{value}' is unknown.");

    private static string MapId(RuleSystemId id) => id.Value;
}

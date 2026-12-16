using DmTool.Domain.RuleSystems;

namespace DmTool.Domain.Worlds;

public sealed record OfficialSetting(RuleSystemId RuleSystemId, string Name);

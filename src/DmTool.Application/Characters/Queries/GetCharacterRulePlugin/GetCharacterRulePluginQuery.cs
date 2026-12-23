using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed record GetCharacterRulePluginQuery(CharacterId CharacterId, PluginCompatibility? Client = null)
    : IQuery<CharacterRulePluginResponse>;

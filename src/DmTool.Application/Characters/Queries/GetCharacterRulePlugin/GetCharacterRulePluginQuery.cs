using DmTool.Application.RulePlugins;
using DmTool.Domain.Characters;
using Mediator;

namespace DmTool.Application.Characters.Queries.GetCharacterRulePlugin;

public sealed record GetCharacterRulePluginQuery(CharacterId CharacterId) : IQuery<RulePluginResponse?>;

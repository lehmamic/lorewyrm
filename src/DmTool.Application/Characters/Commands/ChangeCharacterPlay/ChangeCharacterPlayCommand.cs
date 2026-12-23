using DmTool.Domain.Characters;
using DmTool.Domain.RulePlugins;
using Mediator;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlay;

public sealed record ChangeCharacterPlayCommand(CharacterId CharacterId, string Patch, PluginCompatibility? Client = null)
    : ICommand<CharacterResponse>;

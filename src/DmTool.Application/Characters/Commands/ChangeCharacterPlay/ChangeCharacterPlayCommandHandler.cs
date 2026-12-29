using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Characters.Play;
using DmTool.Application.Compendium;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterPlay;

public sealed class ChangeCharacterPlayCommandHandler(
    ICharacterRepository characters,
    CharacterLoader loader,
    CharacterRules rules,
    CharacterOptions options,
    EntryReplacementCatalog replacements,
    CharacterCalculator calculator,
    CharacterResponses responses,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterPlayCommand, CharacterResponse>
{
    public const int MaxRetries = CharacterPlayChanger.MaxRetries;

    public async ValueTask<CharacterResponse> Handle(ChangeCharacterPlayCommand command, CancellationToken cancellationToken)
    {
        var changer = new CharacterPlayChanger(
            characters, loader, rules, options, replacements, calculator, policy, clock);
        var character = await changer.ChangeAsync(
            command.CharacterId, _ => Task.FromResult(command.Patch), cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}

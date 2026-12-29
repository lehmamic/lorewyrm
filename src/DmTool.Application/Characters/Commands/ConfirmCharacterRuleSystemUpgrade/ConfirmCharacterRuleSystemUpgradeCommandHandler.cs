using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Migrations;
using DmTool.Domain.Migrations;
using Mediator;

namespace DmTool.Application.Characters.Commands.ConfirmCharacterRuleSystemUpgrade;

public sealed class ConfirmCharacterRuleSystemUpgradeCommandHandler(
    CharacterLoader loader,
    CharacterRules rules,
    CharacterMigrator migrator,
    CharacterAccess access,
    CharacterResponses responses,
    IAuthorizationPolicy policy)
    : ICommandHandler<ConfirmCharacterRuleSystemUpgradeCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(
        ConfirmCharacterRuleSystemUpgradeCommand command, CancellationToken cancellationToken)
    {
        var (character, campaign) = await loader.LoadForEditAsync(command.CharacterId, policy, cancellationToken);

        if (campaign is not null)
        {
            throw new ConflictException(
                "This character plays in a campaign, so its game master confirms a new major version of the rule system.");
        }

        if (!access.IsOwner(character))
        {
            throw new AccessDeniedException("Only the player of a character confirms a new major version for it.");
        }

        var upgrade = await rules.FindUpgradeAsync(character, cancellationToken)
            ?? throw new ConflictException("No newer major version of the rule system is installed.");
        var migration = await migrator.PrepareAsync(
            character, campaign, upgrade, migrator.StoredReading, cancellationToken);
        if (migration.Kind == MigrationResultKind.WaitingForBook)
        {
            throw new CharacterOptionLockedException(CharacterMigrator.NamesOf(migration.Locked ?? []));
        }

        await migrator.ApplyAsync(character, migration, MigrationTrigger.CharacterUpgrade, run: null, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}

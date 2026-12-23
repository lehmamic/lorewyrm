using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium;
using DmTool.Application.Migrations;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;

namespace DmTool.Application.Characters;

public sealed class CharacterLoader(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterMigrator migrator,
    CharacterRules rules,
    EntryReplacementCatalog replacements)
{
    private const int MaxAttempts = 3;

    public async Task<(Character Character, Campaign? Campaign)> LoadAsync(
        CharacterId id, IAuthorizationPolicy policy, CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            var character = await characters.LoadLiveAsync(id, cancellationToken);
            var campaign = await access.AuthorizeAsync(character, policy, cancellationToken);
            var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin;
            (await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken)).ApplyTo(character);
            if (attempt == MaxAttempts)
            {
                return (character, campaign);
            }

            try
            {
                await migrator.MigrateOpenedAsync(character, campaign, cancellationToken);
                return (character, campaign);
            }
            catch (ConcurrentChangeException)
            {
            }
        }
    }
}

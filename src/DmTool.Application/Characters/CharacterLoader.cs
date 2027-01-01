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
    CalculationRepeater repeater,
    CharacterRules rules,
    EntryReplacementCatalog replacements)
{
    private const int MaxAttempts = 3;

    public Task<(Character Character, Campaign? Campaign)> LoadForReadAsync(
        CharacterId id, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        LoadAsync(
            id,
            character => access.AuthorizeReadAsync(character, policy, cancellationToken),
            repeatsCalculation: true,
            cancellationToken);

    public Task<(Character Character, Campaign? Campaign)> LoadForEditAsync(
        CharacterId id, IAuthorizationPolicy policy, CancellationToken cancellationToken) =>
        LoadAsync(
            id,
            character => access.AuthorizeEditAsync(character, policy, cancellationToken),
            repeatsCalculation: false,
            cancellationToken);

    private async Task<(Character Character, Campaign? Campaign)> LoadAsync(
        CharacterId id,
        Func<Character, Task<Campaign?>> authorizeAsync,
        bool repeatsCalculation,
        CancellationToken cancellationToken)
    {
        for (var attempt = 0; ; attempt++)
        {
            var character = await characters.LoadLiveAsync(id, cancellationToken);
            var campaign = await authorizeAsync(character);
            var plugin = (await rules.ResolveAsync(character, campaign, cancellationToken)).Plugin;
            (await replacements.LoadAsync(character.RuleSystemId, plugin, cancellationToken)).ApplyTo(character);
            if (attempt == MaxAttempts)
            {
                return (character, campaign);
            }

            try
            {
                await migrator.MigrateOpenedAsync(character, campaign, cancellationToken);
                if (repeatsCalculation)
                {
                    await repeater.RepeatIfDueAsync(character, campaign, cancellationToken);
                }

                return (character, campaign);
            }
            catch (ConcurrentChangeException)
            {
            }
        }
    }
}

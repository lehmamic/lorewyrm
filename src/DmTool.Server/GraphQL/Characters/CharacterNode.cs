using DmTool.Application.Authorization;
using DmTool.Application.Characters.Queries.GetCharacter;
using DmTool.Application.Characters.Queries.GetCharacterKeptChoices;
using DmTool.Application.Characters.Queries.GetCharacterRulePlugin;
using DmTool.Application.Characters.Queries.ListCharacterSecrets;
using DmTool.Application.Characters.Queries.ListLockedOptions;
using DmTool.Domain.Characters;
using DmTool.Server.GraphQL.RulePlugins;
using DmTool.Server.RulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.Characters;

[Node]
[ObjectType<CharacterModel>]
internal static partial class CharacterNode
{
    [NodeResolver]
    public static async Task<CharacterModel?> GetCharacterAsync(
        CharacterId id, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        try
        {
            return CharacterModel.From(await mediator.Send(new GetCharacterQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    [GraphQLDescription("The secrets of the character that the viewer may read, oldest first. Reads them for each character, so do not select it in lists.")]
    public static async Task<IReadOnlyList<CharacterSecretModel>> GetSecretsAsync(
        [Parent] CharacterModel character, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        [
            .. (await mediator.Send(new ListCharacterSecretsQuery(character.Id), cancellationToken))
            .Select(CharacterSecretModel.From),
        ];

    [GraphQLDescription("What the character uses and cannot open now. Reads the compendium, so do not select it in lists.")]
    public static async Task<IReadOnlyList<LockedOptionModel>> GetLockedOptionsAsync(
        [Parent] CharacterModel character,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        [.. (await mediator.Send(new ListLockedOptionsQuery(character.Id, locale), cancellationToken)).Select(LockedOptionModel.From)];

    [GraphQLDescription(
        "JSON, KeptChoices of the plugin API for a change of a choice of the finished character. Null without rule options. Do not select it in lists.")]
    public static async Task<string?> GetKeptChoicesAsync(
        [Parent] CharacterModel character, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new GetCharacterKeptChoicesQuery(character.Id), cancellationToken);

    [GraphQLDescription("The rule plugin the character is played with. Large, so do not select it in lists.")]
    public static async Task<RulePluginModel?> GetRulePluginAsync(
        [Parent] CharacterModel character,
        [Service] IMediator mediator,
        [Service] ClientPluginApi client,
        CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCharacterRulePluginQuery(character.Id, client.Compatibility), cancellationToken))
        .Plugin is { } plugin
            ? RulePluginModel.From(plugin)
            : null;

    [GraphQLDescription("True when a plugin is installed but the client (header X-Plugin-Api) supports none of its versions.")]
    public static async Task<bool> GetRulePluginNeedsClientUpdateAsync(
        [Parent] CharacterModel character,
        [Service] IMediator mediator,
        [Service] ClientPluginApi client,
        CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCharacterRulePluginQuery(character.Id, client.Compatibility), cancellationToken))
        .NeedsClientUpdate;

    [GraphQLDescription("A newer major version of the rule system the viewer can confirm for a character without a campaign.")]
    public static async Task<RuleSystemUpgradeModel?> GetPendingRuleSystemUpgradeAsync(
        [Parent] CharacterModel character, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCharacterRulePluginQuery(character.Id), cancellationToken)).PendingUpgrade is { } upgrade
            ? RuleSystemUpgradeModel.From(upgrade)
            : null;

    [GraphQLDescription(
        "True when the stored calculation does not come from the plugin version the server calculates with or from the installed versions of its content packs.")]
    [GraphQLName("isCalculationOutdated")]
    public static async Task<bool> GetIsCalculationOutdatedAsync(
        [Parent] CharacterModel character, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        (await mediator.Send(new GetCharacterRulePluginQuery(character.Id), cancellationToken)).IsCalculationOutdated;
}

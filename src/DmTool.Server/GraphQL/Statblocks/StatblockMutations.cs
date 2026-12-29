using DmTool.Application.Statblocks.Commands.CopyCompendiumEntry;
using DmTool.Application.Statblocks.Commands.CreateStatblock;
using DmTool.Application.Statblocks.Commands.DeleteStatblock;
using DmTool.Application.Statblocks.Commands.RestoreStatblock;
using DmTool.Application.Statblocks.Commands.UpdateStatblock;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Statblocks;
using DmTool.Server.GraphQL.Errors;
using DmTool.Server.RulePlugins;
using Mediator;

namespace DmTool.Server.GraphQL.Statblocks;

[MutationType]
internal static partial class StatblockMutations
{
    [Error<ValidationError>]
    public static async Task<StatblockModel> CreateStatblockAsync(
        [ID("Campaign")] CampaignId campaignId,
        string name,
        string? data,
        string? notes,
        string? baseEntryId,
        [ID("Statblock")] StatblockId? baseStatblockId,
        string? sourceKey,
        [GraphQLDescription("The compendium entry the values were copied from, only shown as the origin.")] string? copiedFromEntryId,
        [Service] IMediator mediator,
        [Service] ClientPluginApi client,
        CancellationToken cancellationToken) =>
        StatblockModel.From(await mediator.Send(
            new CreateStatblockCommand(campaignId, name, data, notes, baseEntryId, baseStatblockId, sourceKey, client.Compatibility, copiedFromEntryId),
            cancellationToken));

    [Error<ValidationError>]
    public static async Task<StatblockModel> CopyCompendiumEntryToStatblockAsync(
        [ID("Campaign")] CampaignId campaignId,
        string entryId,
        string? name,
        [Service] IMediator mediator,
        CancellationToken cancellationToken,
        string locale = "en") =>
        StatblockModel.From(await mediator.Send(
            new CopyCompendiumEntryCommand(campaignId, entryId, name, locale), cancellationToken));

    [Error<ValidationError>]
    public static async Task<StatblockModel> UpdateStatblockAsync(
        [ID("Statblock")] StatblockId id,
        string name,
        string data,
        string? notes,
        string? baseEntryId,
        [ID("Statblock")] StatblockId? baseStatblockId,
        [GraphQLDescription("The stateVersion the edit is based on. Refused when the stat block was migrated since.")] string? stateVersion,
        [Service] IMediator mediator,
        CancellationToken cancellationToken) =>
        StatblockModel.From(await mediator.Send(
            new UpdateStatblockCommand(id, name, data, notes, baseEntryId, baseStatblockId, stateVersion),
            cancellationToken));

    [Error<ValidationError>]
    [ID("Statblock")]
    public static async Task<StatblockId> DeleteStatblockAsync(
        [ID("Statblock")] StatblockId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        await mediator.Send(new DeleteStatblockCommand(id), cancellationToken);

    [Error<ValidationError>]
    public static async Task<StatblockModel> RestoreStatblockAsync(
        [ID("Statblock")] StatblockId id, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        StatblockModel.From(await mediator.Send(new RestoreStatblockCommand(id), cancellationToken));
}

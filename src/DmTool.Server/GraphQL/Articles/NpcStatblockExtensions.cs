using DmTool.Application.Authorization;
using DmTool.Application.Statblocks.Queries.GetStatblock;
using DmTool.Server.GraphQL.Characters;
using DmTool.Server.GraphQL.Statblocks;
using Mediator;

namespace DmTool.Server.GraphQL.Articles;

[ExtendObjectType<NpcStatblockModel>]
internal static partial class NpcStatblockExtensions
{
    [GraphQLDescription("The own stat block, or null when it was deleted.")]
    public static async Task<StatblockModel?> GetStatblockAsync(
        [Parent] NpcStatblockModel npcStatblock, [Service] IMediator mediator, CancellationToken cancellationToken)
    {
        if (npcStatblock.StatblockId is not { } id)
        {
            return null;
        }

        try
        {
            return StatblockModel.From(await mediator.Send(new GetStatblockQuery(id), cancellationToken));
        }
        catch (ResourceNotFoundException)
        {
            return null;
        }
    }

    [GraphQLDescription("The character sheet of the NPC, or null when it was deleted.")]
    public static async Task<CharacterModel?> GetCharacterAsync(
        [Parent] NpcStatblockModel npcStatblock, [Service] IMediator mediator, CancellationToken cancellationToken) =>
        npcStatblock.CharacterId is { } id
            ? await CharacterNode.GetCharacterAsync(id, mediator, cancellationToken)
            : null;
}

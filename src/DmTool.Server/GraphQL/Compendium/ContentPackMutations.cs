using DmTool.Application.Compendium.Commands.RestoreContentPack;
using DmTool.Application.Compendium.Commands.RetireContentPack;
using DmTool.Server.GraphQL.Errors;
using Mediator;

namespace DmTool.Server.GraphQL.Compendium;

[MutationType]
internal static partial class ContentPackMutations
{
    [Error<ValidationError>]
    [GraphQLDescription("Marks all entries and book sections of a content pack as removed. Nothing is deleted. Only for administrators.")]
    public static async Task<ContentPackModel> RetireContentPackAsync(
        [ID("ContentPack")] string id, [Service] IMediator mediator, [Service] IHostApplicationLifetime lifetime) =>
        ContentPackModel.From(await mediator.Send(new RetireContentPackCommand(id), lifetime.ApplicationStopping));

    [Error<ValidationError>]
    [GraphQLDescription("Brings a retired content pack back. Only for administrators.")]
    public static async Task<ContentPackModel> RestoreContentPackAsync(
        [ID("ContentPack")] string id, [Service] IMediator mediator, [Service] IHostApplicationLifetime lifetime) =>
        ContentPackModel.From(await mediator.Send(new RestoreContentPackCommand(id), lifetime.ApplicationStopping));
}

using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Encounters;
using DmTool.Application.Exceptions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionNpc;

public sealed class SetSessionNpcCommandHandler(
    SessionEditor editor, IArticleRepository articles, IAuthorizationPolicy policy)
    : ICommandHandler<SetSessionNpcCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(SetSessionNpcCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.None,
            async (campaign, token) =>
            {
                if (!command.IsPresent)
                {
                    return;
                }

                await articles.EnsureScenesAsync(
                    [command.SceneId], campaign.Id, "The scene is not available in this campaign.", token);

                if (!(await articles.ListByIdsAsync([command.NpcId], token)).Any(npc => npc.IsNpcOf(campaign.Id)))
                {
                    throw new ReferenceNotFoundException("The NPC does not exist in this campaign.");
                }
            },
            (session, now) =>
            {
                if (command.IsPresent)
                {
                    session.AddNpc(command.SceneId, command.NpcId, now);
                }
                else
                {
                    session.RemoveNpc(command.SceneId, command.NpcId, now);
                }
            },
            cancellationToken);
}

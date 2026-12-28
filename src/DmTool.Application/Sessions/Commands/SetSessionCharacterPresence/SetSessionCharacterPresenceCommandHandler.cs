using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.SetSessionCharacterPresence;

public sealed class SetSessionCharacterPresenceCommandHandler(
    SessionEditor editor, ICharacterRepository characters, IAuthorizationPolicy policy)
    : ICommandHandler<SetSessionCharacterPresenceCommand, SessionResponse>
{
    public async ValueTask<SessionResponse> Handle(
        SetSessionCharacterPresenceCommand command, CancellationToken cancellationToken) =>
        await editor.EditAsync(
            command.SessionId,
            policy,
            SessionParts.None,
            async (campaign, token) =>
            {
                if (command.IsPresent)
                {
                    return;
                }

                if (await characters.FindByIdAsync(command.CharacterId, token) is not { IsDeleted: false } character
                    || character.CampaignId != campaign.Id)
                {
                    throw new ReferenceNotFoundException("The character does not play in this campaign.");
                }
            },
            (session, now) => session.SetCharacterPresence(command.CharacterId, command.IsPresent, now),
            cancellationToken);
}

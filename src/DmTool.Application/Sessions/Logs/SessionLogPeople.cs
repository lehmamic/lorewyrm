using DmTool.Domain.Characters;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Application.Sessions.Logs;

public sealed class SessionLogPeople(
    IReadOnlyDictionary<UserId, User> authors, IReadOnlyDictionary<CharacterId, Character> characters, UserId viewer)
{
    public SessionLogAuthorResponse AuthorOf(SessionLog log) =>
        new(log.AuthorId.Value, authors.GetValueOrDefault(log.AuthorId)?.DisplayName, log.AuthorId == viewer);

    public SessionReferenceResponse? CharacterOf(SessionLog log) =>
        log.CharacterId is { } id && characters.GetValueOrDefault(id) is { Name: { } name }
            ? new SessionReferenceResponse(id.Value, name)
            : null;
}

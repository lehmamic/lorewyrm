using DmTool.Application.Sessions;
using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Application.Abstractions.Persistence;

public sealed record PendingSessionMail(SessionId SessionId, UserId RecipientId, SessionSnapshot Before, Guid Revision);

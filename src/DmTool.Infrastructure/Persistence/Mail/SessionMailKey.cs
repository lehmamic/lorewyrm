using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Infrastructure.Persistence.Mail;

internal sealed record SessionMailKey(SessionId SessionId, UserId RecipientId);

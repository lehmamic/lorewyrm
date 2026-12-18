using DmTool.Domain.Users;

namespace DmTool.Application.Invitations;

public sealed record InviteeData(UserId? UserId, string? Email, string? Name);

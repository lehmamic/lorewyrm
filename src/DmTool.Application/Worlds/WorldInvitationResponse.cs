using NodaTime;

namespace DmTool.Application.Worlds;

public sealed record WorldInvitationResponse(Guid Id, string Token, string? Name, string? Email, Instant InvitedAt);

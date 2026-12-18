using DmTool.Domain.Sessions;

namespace DmTool.Application.Sessions;

public sealed record SessionVoteResponse(Guid UserId, DateVote Vote);

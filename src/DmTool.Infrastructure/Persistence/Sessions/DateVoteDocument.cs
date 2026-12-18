using DmTool.Domain.Sessions;
using DmTool.Domain.Users;

namespace DmTool.Infrastructure.Persistence.Sessions;

internal sealed record DateVoteDocument(UserId UserId, DateVote Vote);

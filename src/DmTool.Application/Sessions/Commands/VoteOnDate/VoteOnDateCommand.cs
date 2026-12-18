using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.VoteOnDate;

public sealed record VoteOnDateCommand(SessionId SessionId, DateProposalId ProposalId, DateVote? Vote) : ICommand<SessionResponse>;

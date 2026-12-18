using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.FixSessionDate;

public sealed record FixSessionDateCommand(SessionId SessionId, DateProposalId ProposalId) : ICommand<SessionResponse>;

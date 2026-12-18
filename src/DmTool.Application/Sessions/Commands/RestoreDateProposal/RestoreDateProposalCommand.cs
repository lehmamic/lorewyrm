using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RestoreDateProposal;

public sealed record RestoreDateProposalCommand(SessionId SessionId, DateProposalId ProposalId) : ICommand<SessionResponse>;

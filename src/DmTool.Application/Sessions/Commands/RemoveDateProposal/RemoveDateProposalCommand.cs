using DmTool.Domain.Sessions;
using Mediator;

namespace DmTool.Application.Sessions.Commands.RemoveDateProposal;

public sealed record RemoveDateProposalCommand(SessionId SessionId, DateProposalId ProposalId) : ICommand<SessionResponse>;

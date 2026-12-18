using DmTool.Domain.Sessions;
using Mediator;
using NodaTime;

namespace DmTool.Application.Sessions.Commands.AddDateProposal;

public sealed record AddDateProposalCommand(SessionId SessionId, LocalDateTime Date) : ICommand<SessionResponse>;

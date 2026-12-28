using DmTool.Application.Sessions.Logs;
using NodaTime;

namespace DmTool.Application.Sessions.Queries.ListCampaignStory;

// Position counts in all played sessions of the campaign in the asked order, also those a filter leaves out.
public sealed record StorySessionResponse(
    int Position, Guid SessionId, string Title, LocalDateTime? Date, IReadOnlyList<SessionLogResponse> Entries);

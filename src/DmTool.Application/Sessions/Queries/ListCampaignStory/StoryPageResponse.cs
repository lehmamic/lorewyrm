namespace DmTool.Application.Sessions.Queries.ListCampaignStory;

public sealed record StoryPageResponse(IReadOnlyList<StorySessionResponse> Sessions, bool HasNextPage);

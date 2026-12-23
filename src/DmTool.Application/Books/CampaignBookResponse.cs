namespace DmTool.Application.Books;

public sealed record CampaignBookResponse(
    string BookId,
    string Name,
    bool IsOpen,
    bool UnlockedByViewer,
    bool ViewerCanUnlock,
    string? Published = null);

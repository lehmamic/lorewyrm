using DmTool.Domain.Authorization;
using DmTool.Domain.Characters;
using DmTool.Domain.Users;

namespace DmTool.Domain.Sessions;

// A live diary without its text, so that it can never be saved.
public sealed record DiaryHead(SessionId SessionId, UserId AuthorId, CharacterId CharacterId, bool IsReleased)
{
    public bool IsReadByGroup => IsReleased;

    public bool IsVisibleTo(UserId viewer, CampaignRole? role) =>
        SessionLog.IsVisible(viewer, AuthorId, role, isDeleted: false, isByGameMaster: false, IsReadByGroup);
}

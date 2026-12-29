using DmTool.Domain.Authorization;
using DmTool.Domain.Users;

namespace DmTool.Application.Authorization;

public interface IAuthorizationPolicy
{
    bool IsAdministrator { get; }

    bool IsPackagePublisher { get; }

    bool IsCurrentUser(UserId user);

    bool Can(CampaignMembers members, CampaignPermission permission);

    bool Can(WorldMembers members, WorldPermission permission);

    CampaignRole? RoleIn(CampaignMembers members);

    WorldRole? RoleIn(WorldMembers members);

    void EnsureCan(CampaignMembers members, CampaignPermission permission);

    void EnsureCan(WorldMembers members, WorldPermission permission);

    void EnsureAdministrator();

    void EnsurePackagePublisher();

    T? Reveal<T>(GameMasterSecret<T> secret, CampaignMembers members)
        where T : class;
}

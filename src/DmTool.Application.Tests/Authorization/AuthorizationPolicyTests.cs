using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Authorization;
using DmTool.Domain.Authorization;
using DmTool.Domain.Users;
using NSubstitute;

namespace DmTool.Application.Tests.Authorization;

public sealed class AuthorizationPolicyTests
{
    private static readonly UserId GameMaster = UserId.New();
    private static readonly UserId Player = UserId.New();
    private static readonly UserId Stranger = UserId.New();

    private static readonly CampaignMembers Campaign =
        CampaignMembers.StartedBy(GameMaster).With(Player, CampaignRole.Player);

    private static readonly WorldMembers World = WorldMembers.OwnedBy(GameMaster).With(Player, WorldRole.Contributor);

    private static readonly GameMasterSecret<string> Secret = new("The innkeeper is a dragon.");

    [Fact]
    public void GameMastersMaySeeSecrets() =>
        PolicyFor(GameMaster).EnsureCan(Campaign, CampaignPermission.ViewSecrets);

    [Fact]
    public void PlayersAskingForAGameMasterPermissionAreDenied()
    {
        var exception = Assert.Throws<AccessDeniedException>(() =>
            PolicyFor(Player).EnsureCan(Campaign, CampaignPermission.ViewSecrets));

        Assert.Contains("ViewSecrets", exception.Message);
    }

    [Fact]
    public void NonMembersDoNotLearnThatTheCampaignExists() =>
        Assert.Throws<ResourceNotFoundException>(() =>
            PolicyFor(Stranger).EnsureCan(Campaign, CampaignPermission.View));

    [Fact]
    public void ContributorsMayEditAWorldButNotManageItsMembers()
    {
        var policy = PolicyFor(Player);

        policy.EnsureCan(World, WorldPermission.EditContent);
        Assert.Throws<AccessDeniedException>(() => policy.EnsureCan(World, WorldPermission.ManageMembers));
    }

    [Fact]
    public void NonMembersDoNotLearnThatTheWorldExists() =>
        Assert.Throws<ResourceNotFoundException>(() => PolicyFor(Stranger).EnsureCan(World, WorldPermission.View));

    [Fact]
    public void CanAnswersWithoutThrowing()
    {
        Assert.True(PolicyFor(GameMaster).Can(Campaign, CampaignPermission.ManageMembers));
        Assert.False(PolicyFor(Player).Can(Campaign, CampaignPermission.ManageMembers));
        Assert.False(PolicyFor(Stranger).Can(World, WorldPermission.View));
        Assert.False(AnonymousPolicy().Can(Campaign, CampaignPermission.View));
    }

    [Fact]
    public void RevealsSecretsToGameMastersOnly()
    {
        Assert.Equal(Secret.Value, PolicyFor(GameMaster).Reveal(Secret, Campaign));
        Assert.Null(PolicyFor(Player).Reveal(Secret, Campaign));
        Assert.Null(PolicyFor(Stranger).Reveal(Secret, Campaign));
        Assert.Null(AnonymousPolicy().Reveal(Secret, Campaign));
    }

    [Fact]
    public void AnonymousCallersAreDenied() =>
        Assert.Throws<AccessDeniedException>(() =>
            AnonymousPolicy().EnsureCan(Campaign, CampaignPermission.View));

    [Fact]
    public void OnlyAdministratorsPassTheAdministratorCheck()
    {
        PolicyFor(Stranger, isAdministrator: true).EnsureAdministrator();

        Assert.Throws<AccessDeniedException>(() => PolicyFor(GameMaster).EnsureAdministrator());
        Assert.Throws<AccessDeniedException>(() => AnonymousPolicy().EnsureAdministrator());
    }

    [Fact]
    public void AdministratorsAndPackagePublishersPassThePublisherCheck()
    {
        PolicyFor(Stranger, isAdministrator: true).EnsurePackagePublisher();
        PolicyFor(Stranger, isPackagePublisher: true).EnsurePackagePublisher();

        Assert.Throws<AccessDeniedException>(() => PolicyFor(GameMaster).EnsurePackagePublisher());
        Assert.Throws<AccessDeniedException>(() => AnonymousPolicy().EnsurePackagePublisher());
    }

    [Fact]
    public void AdministratorsCountAsPackagePublishers()
    {
        Assert.True(PolicyFor(Stranger, isAdministrator: true).IsPackagePublisher);
        Assert.True(PolicyFor(Stranger, isPackagePublisher: true).IsPackagePublisher);
        Assert.False(PolicyFor(GameMaster).IsPackagePublisher);
        Assert.False(AnonymousPolicy().IsPackagePublisher);
    }

    [Fact]
    public void PackagePublishersAreNoAdministrators()
    {
        var policy = PolicyFor(Stranger, isPackagePublisher: true);

        Assert.False(policy.IsAdministrator);
        Assert.Throws<AccessDeniedException>(policy.EnsureAdministrator);
    }

    private static AuthorizationPolicy PolicyFor(
        UserId user, bool isAdministrator = false, bool isPackagePublisher = false)
    {
        var currentUser = Substitute.For<ICurrentUser>();
        currentUser.IsAuthenticated.Returns(true);
        currentUser.Id.Returns(user);
        currentUser.IsAdministrator.Returns(isAdministrator);
        currentUser.IsPackagePublisher.Returns(isPackagePublisher);
        return new AuthorizationPolicy(currentUser);
    }

    private static AuthorizationPolicy AnonymousPolicy()
    {
        var currentUser = Substitute.For<ICurrentUser>();
        currentUser.IsAuthenticated.Returns(false);
        currentUser.Id.Returns(_ => throw new InvalidOperationException("No user."));
        return new AuthorizationPolicy(currentUser);
    }
}

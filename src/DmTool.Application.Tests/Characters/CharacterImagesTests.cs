using DmTool.Application.Books;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Application.Characters;
using DmTool.Application.Characters.Commands.ChangeCharacterImages;
using DmTool.Application.Characters.Queries.ListCharacterAvatars;
using DmTool.Application.Images;
using DmTool.Application.Images.Queries.GetImage;
using DmTool.Domain.Authorization;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Characters;
using DmTool.Domain.Images;
using DmTool.Domain.RuleSystems;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Characters;

public sealed class CharacterImagesTests
{
    private readonly HandlerContext _context = new();
    private readonly UserId _gameMaster = UserId.New();
    private readonly UserId _player = UserId.New();
    private readonly UserId _otherPlayer = UserId.New();
    private readonly UserId _stranger = UserId.New();
    private readonly Campaign _campaign;
    private readonly Character _character;

    public CharacterImagesTests()
    {
        var world = _context.Has(WorldFactory.Own(_gameMaster));
        _campaign = _context.Has(CampaignFactory.With(
            CampaignFactory.Start(world, _gameMaster),
            CampaignMembers.StartedBy(_gameMaster)
                .With(_player, CampaignRole.Player)
                .With(_otherPlayer, CampaignRole.Player)));
        _character = Character.StartForCampaign(
            _campaign.Id, _player, RuleSystemCatalog.DnD2024, "creation", "class", "{}", StateVersions.Current, WorldFactory.CreatedAt);
        _context.Characters.AddAsync(_character, Token);
        _context.SignedIn = _player;
    }

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ThePlayerAndTheGameMasterSetAndRemoveThePictures(bool asGameMaster)
    {
        _context.SignedIn = asGameMaster ? _gameMaster : _player;
        var avatar = Uploaded(_context.SignedIn);
        var cover = Uploaded(_context.SignedIn);

        var changed = await ChangeAsync(avatar, cover);

        Assert.Equal(new CharacterImagesResponse(avatar.Value, cover.Value), changed.Images);
        Assert.Equal(new CharacterImages(avatar, cover), _character.Images);

        var removed = await ChangeAsync(null, null);

        Assert.Equal(new CharacterImagesResponse(null, null), removed.Images);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task OthersDoNotChangeThePictures(bool isMember)
    {
        _context.SignedIn = isMember ? _otherPlayer : _stranger;
        var avatar = Uploaded(_context.SignedIn);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(avatar, null));
        Assert.Equal(CharacterImages.None, _character.Images);
    }

    [Fact]
    public async Task AnImageOfSomebodyElseIsRefused()
    {
        var foreign = Uploaded(_otherPlayer);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(foreign, null));
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(null, foreign));
        Assert.Equal(CharacterImages.None, _character.Images);
    }

    [Fact]
    public async Task AnImageOfSomebodyElseStaysWhereItAlreadyIs()
    {
        var foreign = Uploaded(_gameMaster);
        var own = Uploaded(_player);
        _character.ChangeImages(new CharacterImages(foreign, null), WorldFactory.CreatedAt);

        var changed = await ChangeAsync(foreign, own);

        Assert.Equal(new CharacterImagesResponse(foreign.Value, own.Value), changed.Images);
        await Assert.ThrowsAsync<ResourceNotFoundException>(() => ChangeAsync(null, foreign));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ThoseWhoMayOpenTheCharacterSeeItsPictures(bool isAvatar)
    {
        var image = Attached(isAvatar);

        foreach (var viewer in new[] { _player, _gameMaster })
        {
            _context.SignedIn = viewer;
            Assert.Equal("image/png", (await GetAsync(image)).ContentType);
        }

        foreach (var other in new[] { _otherPlayer, _stranger })
        {
            _context.SignedIn = other;
            await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(image));
        }
    }

    [Fact]
    public async Task ThePicturesOfADeletedCharacterAreHidden()
    {
        var image = Attached(isAvatar: true);
        _character.Delete(WorldFactory.CreatedAt);

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(image));
    }

    [Fact]
    public async Task TheGameMasterLosesThePicturesOfACharacterThatLeftTheCampaign()
    {
        var image = Attached(isAvatar: true);
        _character.LeaveCampaign(WorldFactory.CreatedAt);
        _context.SignedIn = _gameMaster;

        await Assert.ThrowsAsync<ResourceNotFoundException>(() => GetAsync(image));

        _context.SignedIn = _player;
        Assert.Equal("image/png", (await GetAsync(image)).ContentType);
    }

    [Fact]
    public async Task AvatarsAreListedOnlyForCharactersTheViewerMayAccess()
    {
        var image = Attached(isAvatar: true);
        var npc = Character.StartForNpc(
            Domain.Articles.ArticleId.New(), _campaign.Id, RuleSystemCatalog.DnD2024, "Old Marta", "create", "class", "{}",
            StateVersions.Current, WorldFactory.CreatedAt);
        var npcAvatar = ImageId.New();
        npc.ChangeImages(new CharacterImages(npcAvatar, null), WorldFactory.CreatedAt);
        await _context.Characters.AddAsync(npc, Token);
        var withoutAvatar = CharacterFactory.InCampaign(_campaign.Id, "Bare");
        await _context.Characters.AddAsync(withoutAvatar, Token);
        CharacterId[] ids = [_character.Id, npc.Id, withoutAvatar.Id, CharacterId.New()];

        Assert.Equal(
            [new CharacterAvatarResponse(_character.Id.Value, image.Value)],
            await ListAvatarsAsync(ids));

        _context.SignedIn = _gameMaster;
        Assert.Equal(
            [
                new CharacterAvatarResponse(_character.Id.Value, image.Value),
                new CharacterAvatarResponse(npc.Id.Value, npcAvatar.Value),
            ],
            await ListAvatarsAsync(ids));

        _context.SignedIn = _stranger;
        Assert.Empty(await ListAvatarsAsync(ids));
    }

    private ImageId Uploaded(UserId uploader)
    {
        var image = new StoredImage(ImageId.New(), "image/png", [1], uploader, WorldFactory.CreatedAt);
        _context.Images.FindAsync(image.Id, Token).Returns(image);
        return image.Id;
    }

    private ImageId Attached(bool isAvatar)
    {
        var image = Uploaded(UserId.New());
        _character.ChangeImages(
            isAvatar ? new CharacterImages(image, null) : new CharacterImages(null, image), WorldFactory.CreatedAt);
        return image;
    }

    private Task<CharacterResponse> ChangeAsync(ImageId? avatar, ImageId? cover) =>
        new ChangeCharacterImagesCommandHandler(
                _context.Characters,
                _context.CharacterAccess,
                _context.CharacterResponses,
                _context.UploadedImages,
                _context.Policy,
                _context.Clock)
            .Handle(
                new ChangeCharacterImagesCommand(_character.Id, new CharacterImagesData(avatar?.Value, cover?.Value)), Token)
            .AsTask();

    private Task<ImageContentResponse> GetAsync(ImageId id) =>
        new GetImageQueryHandler(
                _context.Images,
                _context.Worlds,
                _context.Campaigns,
                _context.Characters,
                _context.CharacterAccess,
                _context.Compendium,
                _context.BookContent,
                new BookCatalog(_context.ContentPacks),
                _context.SourceAccess,
                _context.CurrentUser,
                _context.Policy)
            .Handle(new GetImageQuery(id), Token)
            .AsTask();

    private Task<IReadOnlyList<CharacterAvatarResponse>> ListAvatarsAsync(IReadOnlyCollection<CharacterId> ids) =>
        new ListCharacterAvatarsQueryHandler(
                _context.Characters, _context.Campaigns, _context.CharacterAccess, _context.Policy)
            .Handle(new ListCharacterAvatarsQuery(ids), Token)
            .AsTask();
}

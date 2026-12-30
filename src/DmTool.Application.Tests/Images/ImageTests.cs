using DmTool.Application.Books;
using DmTool.Application.Abstractions.Images;
using DmTool.Application.Authorization;
using DmTool.Application.Exceptions;
using DmTool.Application.Images.Commands.UploadImage;
using DmTool.Application.Images.Queries.GetImage;
using DmTool.Domain.Appearances;
using DmTool.Domain.Compendium;
using DmTool.Domain.Images;
using DmTool.Domain.Users;
using DmTool.Testing;
using NSubstitute;

namespace DmTool.Application.Tests.Images;

public sealed class ImageTests
{
    private static readonly byte[] Png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00];

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    private readonly HandlerContext _context = new();

    [Fact]
    public async Task StoresAValidImageForTheCaller()
    {
        var response = await Upload().Handle(new UploadImageCommand("image/png", Png), Token);

        await _context.Images.Received(1).SaveAsync(
            Arg.Is<StoredImage>(image => image.Id.Value == response.Id && image.UploadedBy == _context.SignedIn),
            Token);
    }

    [Theory]
    [InlineData("image/gif")]
    [InlineData("image/jpeg")]
    public async Task RejectsUnsupportedOrMismatchingContent(string contentType) =>
        await Assert.ThrowsAsync<InvalidInputException>(async () => await Upload().Handle(new UploadImageCommand(contentType, Png), Token));

    [Fact]
    public async Task RejectsImagesOverTwoMegabytes()
    {
        var data = new byte[(2 * 1024 * 1024) + 1];
        Png.CopyTo(data, 0);

        await Assert.ThrowsAsync<InvalidInputException>(async () => await Upload().Handle(new UploadImageCommand("image/png", data), Token));
    }

    [Fact]
    public async Task TheUploaderMayReadAnUnattachedImage()
    {
        var image = Stored(_context.SignedIn);

        var content = await Get().Handle(new GetImageQuery(image.Id), Token);

        Assert.Equal("image/png", content.ContentType);
    }

    [Fact]
    public async Task MembersOfAWorldWithTheCoverMayReadIt()
    {
        var image = Stored(UserId.New());
        var world = WorldFactory.Own(_context.SignedIn);
        world.ChangeAppearance(new Appearance(AppearanceColor.Red, image.Id), WorldFactory.CreatedAt);
        _context.Worlds.ListByCoverImageAsync(image.Id, Token).Returns([world]);

        var content = await Get().Handle(new GetImageQuery(image.Id), Token);

        Assert.Equal(Png, content.Data);
    }

    [Fact]
    public async Task OthersDoNotSeeTheImage()
    {
        var image = Stored(UserId.New());
        var world = WorldFactory.Own(UserId.New());
        _context.Worlds.ListByCoverImageAsync(image.Id, Token).Returns([world]);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(new GetImageQuery(image.Id), Token));
    }

    [Fact]
    public async Task ACompendiumImageIsShownWhenItsBookIsUnlocked()
    {
        var image = Stored(null);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(image: new EntryImage(image.Id, null, null)));
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        var content = await Get().Handle(new GetImageQuery(image.Id, _context.SourceAccess.CampaignWithBooks), Token);

        Assert.Equal(Png, content.Data);
        Assert.True(content.NeedsLicense);
    }

    [Fact]
    public async Task ACompendiumImageOfAnUnlockedBookIsHiddenWithoutTheCampaign()
    {
        var image = Stored(null);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(image: new EntryImage(image.Id, null, null)));
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(new GetImageQuery(image.Id), Token));
    }

    [Fact]
    public async Task AnSrdImageIsOpenToEveryone()
    {
        var image = Stored(null);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            sources: [new EntrySource(CompendiumEntryFactory.Srd, SourceKind.Srd, null)],
            image: new EntryImage(image.Id, null, null)));

        var content = await Get().Handle(new GetImageQuery(image.Id), Token);

        Assert.False(content.NeedsLicense);
    }

    [Fact]
    public async Task ACompendiumImageOfALockedBookIsHidden()
    {
        var image = Stored(null);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(image: new EntryImage(image.Id, null, null)));

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(new GetImageQuery(image.Id), Token));
    }

    [Fact]
    public async Task AnImageWithoutUploaderAndEntryIsHidden()
    {
        var image = Stored(null);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(new GetImageQuery(image.Id), Token));
    }

    [Fact]
    public async Task ABookImageIsShownOnlyWhileItsBookIsOpenInTheCampaign()
    {
        var image = Stored(null);
        await _context.BookContent.SaveAsync(
            [BookSectionFactory.Section(images: [new BookSectionImage("map.png", image.Id)])], Token);
        var inCampaign = new GetImageQuery(image.Id, _context.SourceAccess.CampaignWithBooks);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(inCampaign, Token));
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        Assert.True((await Get().Handle(inCampaign, Token)).NeedsLicense);
        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(new GetImageQuery(image.Id), Token));
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task AnImageThatTheReaderHasIsCheckedButNotRead(bool isUploaded)
    {
        var image = Stored(isUploaded ? _context.SignedIn : null);
        var hidden = Stored(isUploaded ? UserId.New() : null);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(
            sources: [new EntrySource(CompendiumEntryFactory.Srd, SourceKind.Srd, null)],
            image: new EntryImage(image.Id, null, null)));

        var content = await Get().Handle(new GetImageQuery(image.Id, ReaderHasIt: true), Token);

        Assert.Equal((image.ContentType, null, false), (content.ContentType, content.Data, content.NeedsLicense));
        await Assert.ThrowsAsync<ResourceNotFoundException>(
            async () => await Get().Handle(new GetImageQuery(hidden.Id, ReaderHasIt: true), Token));
        await _context.Images.DidNotReceive().FindAsync(image.Id, Token);
    }

    [Fact]
    public async Task AnImageOfABookThatTheReaderHasStillNeedsTheLicense()
    {
        var image = Stored(null);
        _context.Compendium.Seed(CompendiumEntryFactory.Entry(image: new EntryImage(image.Id, null, null)));
        var query = new GetImageQuery(image.Id, _context.SourceAccess.CampaignWithBooks, ReaderHasIt: true);

        await Assert.ThrowsAsync<ResourceNotFoundException>(async () => await Get().Handle(query, Token));
        _context.SourceAccess.UnlockedBooks.Add(CompendiumEntryFactory.Book);

        var content = await Get().Handle(query, Token);
        Assert.Equal((null, true), (content.Data, content.NeedsLicense));
    }

    private StoredImage Stored(UserId? uploader)
    {
        var image = new StoredImage(ImageId.New(), "image/png", Png, uploader, WorldFactory.CreatedAt);
        _context.Images.Holds(image);
        return image;
    }

    private UploadImageCommandHandler Upload() => new(_context.Images, _context.CurrentUser, _context.Clock);

    private GetImageQueryHandler Get() =>
        new(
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
            _context.Policy);
}

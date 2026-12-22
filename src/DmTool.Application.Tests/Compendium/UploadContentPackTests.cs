using DmTool.Application.Abstractions.Compendium;
using DmTool.Application.Authorization;
using DmTool.Application.Compendium.Commands.ImportContentPack;
using DmTool.Application.Compendium.Commands.UploadContentPack;
using Mediator;
using NSubstitute;

namespace DmTool.Application.Tests.Compendium;

public sealed class UploadContentPackTests
{
    private static readonly ImportContentPackResponse Imported = new("sample", "1.0.0", ImportStatus.Imported, 1, 0, 0, 0);

    private readonly HandlerContext _context = new();
    private readonly IContentPackArchiveReader _archives = Substitute.For<IContentPackArchiveReader>();
    private readonly ISender _sender = Substitute.For<ISender>();

    private static CancellationToken Token => TestContext.Current.CancellationToken;

    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public async Task ImportsTheContentOfTheArchiveForAnAdministratorOrAPackagePublisher(
        bool isAdministrator, bool isPackagePublisher)
    {
        _context.CurrentUser.IsAdministrator.Returns(isAdministrator);
        _context.CurrentUser.IsPackagePublisher.Returns(isPackagePublisher);
        var images = new Dictionary<string, byte[]> { ["toad.png"] = [1] };
        _archives.ReadAsync(Stream.Null, Token).Returns(new ContentPackBundle("pack.json", "{}", images));
        _sender.Send(new ImportContentPackCommand("{}", images), Token).Returns(Imported);

        Assert.Equal(Imported, await Upload());
    }

    [Fact]
    public async Task NeitherReadsNorImportsTheArchiveForAnyoneElse()
    {
        await Assert.ThrowsAsync<AccessDeniedException>(async () => await Upload());

        Assert.Empty(_archives.ReceivedCalls());
        Assert.Empty(_sender.ReceivedCalls());
    }

    [Fact]
    public async Task ASecondUploadWaitsForTheFirstEvenWhenThatFails()
    {
        _context.CurrentUser.IsAdministrator.Returns(true);
        _archives.ReadAsync(Stream.Null, Token)
            .Returns(new ContentPackBundle("pack.json", "{}", new Dictionary<string, byte[]>()));
        var running = new TaskCompletionSource<ImportContentPackResponse>();
        _sender.Send(Arg.Any<ImportContentPackCommand>(), Token)
            .Returns(new ValueTask<ImportContentPackResponse>(running.Task), new ValueTask<ImportContentPackResponse>(Imported));

        var first = Upload();
        var second = Upload();

        Assert.False(second.IsCompleted);
        Assert.Single(_archives.ReceivedCalls());
        Assert.Single(_sender.ReceivedCalls());

        running.SetException(new InvalidOperationException("The import stopped."));

        await Assert.ThrowsAsync<InvalidOperationException>(() => first);
        Assert.Equal(Imported, await second);
    }

    private async Task<ImportContentPackResponse> Upload() =>
        await new UploadContentPackCommandHandler(_context.Policy, _archives, _sender)
            .Handle(new UploadContentPackCommand(Stream.Null), Token);
}

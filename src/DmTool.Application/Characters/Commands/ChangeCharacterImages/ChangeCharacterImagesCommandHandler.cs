using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Application.Images;
using DmTool.Domain.Characters;
using Mediator;
using NodaTime;

namespace DmTool.Application.Characters.Commands.ChangeCharacterImages;

public sealed class ChangeCharacterImagesCommandHandler(
    ICharacterRepository characters,
    CharacterAccess access,
    CharacterResponses responses,
    UploadedImages images,
    IAuthorizationPolicy policy,
    IClock clock)
    : ICommandHandler<ChangeCharacterImagesCommand, CharacterResponse>
{
    public async ValueTask<CharacterResponse> Handle(ChangeCharacterImagesCommand command, CancellationToken cancellationToken)
    {
        var character = await characters.LoadLiveAsync(command.CharacterId, cancellationToken);
        await access.AuthorizeEditAsync(character, policy, cancellationToken);

        var avatar = await images.ResolveAsync(
            command.Images.AvatarImageId, character.Images.AvatarImageId, cancellationToken);
        var cover = await images.ResolveAsync(
            command.Images.CoverImageId, character.Images.CoverImageId, cancellationToken);

        character.ChangeImages(new CharacterImages(avatar, cover), clock.GetCurrentInstant());
        await characters.UpdateAsync(character, cancellationToken);

        return await responses.CreateAsync(character, cancellationToken);
    }
}

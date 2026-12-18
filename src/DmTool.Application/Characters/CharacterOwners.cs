using DmTool.Application.Exceptions;
using DmTool.Domain.Campaigns;
using DmTool.Domain.Users;

namespace DmTool.Application.Characters;

internal static class CharacterOwners
{
    public static void EnsureMember(this Campaign campaign, UserId? ownerId)
    {
        if (ownerId is { } owner && !campaign.Members.IsMember(owner))
        {
            throw new InvalidInputException("The player of the character is not a member of this campaign.");
        }
    }
}

using System.Buffers.Text;
using System.Security.Cryptography;
using Vogen;

namespace DmTool.Domain.Invitations;

[ValueObject<string>]
public readonly partial struct InvitationToken
{
    private const int ByteLength = 32;
    private const int TextLength = 43;

    public static InvitationToken New() =>
        From(Base64Url.EncodeToString(RandomNumberGenerator.GetBytes(ByteLength)));

    private static Validation Validate(string value) =>
        value.Length == TextLength && value.All(character => char.IsAsciiLetterOrDigit(character) || character is '-' or '_')
            ? Validation.Ok
            : Validation.Invalid("The invitation token is malformed.");
}

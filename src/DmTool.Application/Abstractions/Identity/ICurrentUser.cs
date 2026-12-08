namespace DmTool.Application.Abstractions.Identity;

public interface ICurrentUser
{
    bool IsAuthenticated { get; }

    string Subject { get; }

    string? Email { get; }

    string? DisplayName { get; }
}

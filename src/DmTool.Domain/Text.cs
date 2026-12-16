namespace DmTool.Domain;

internal static class Text
{
    public static string Required(string? value, int maxLength, string what)
    {
        var trimmed = value?.Trim() ?? string.Empty;

        if (trimmed.Length == 0)
        {
            throw new DomainException($"The {what} must not be empty.");
        }

        return trimmed.Length > maxLength
            ? throw new DomainException($"The {what} must not exceed {maxLength} characters.")
            : trimmed;
    }

    public static string? Optional(string? value, int maxLength, string what)
    {
        var trimmed = value?.Trim();

        if (string.IsNullOrEmpty(trimmed))
        {
            return null;
        }

        return trimmed.Length > maxLength
            ? throw new DomainException($"The {what} must not exceed {maxLength} characters.")
            : trimmed;
    }
}

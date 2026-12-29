using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Domain.Articles;

namespace DmTool.Application.Articles;

public sealed class ReaderLanguage(IUserPreferencesRepository preferences, ICurrentUser currentUser)
{
    private ContentLanguage? _language;

    internal async ValueTask<ContentLanguage> GetAsync(CancellationToken cancellationToken) =>
        _language ??= ContentLanguage.OfLocale(
            currentUser.IsAuthenticated
                ? (await preferences.FindAsync(currentUser.Id, cancellationToken))?.Locale
                : null);

    // A language somebody named, else the language of the user.
    internal async ValueTask<ContentLanguage> OrAsync(string? code, CancellationToken cancellationToken) =>
        code is null ? await GetAsync(cancellationToken) : ContentLanguage.Of(code);
}

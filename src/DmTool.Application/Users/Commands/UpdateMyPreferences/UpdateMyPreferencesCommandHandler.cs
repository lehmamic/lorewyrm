using DmTool.Application.Abstractions.Identity;
using DmTool.Application.Abstractions.Persistence;
using DmTool.Application.Authorization;
using DmTool.Domain.Users;
using Mediator;
using NodaTime;

namespace DmTool.Application.Users.Commands.UpdateMyPreferences;

[AllowWithoutResourceAuthorization("Changes only the caller's own preferences.")]
public sealed class UpdateMyPreferencesCommandHandler(
    ICurrentUser currentUser, IUserPreferencesRepository repository, IClock clock)
    : ICommandHandler<UpdateMyPreferencesCommand, UserPreferencesResponse>
{
    public async ValueTask<UserPreferencesResponse> Handle(
        UpdateMyPreferencesCommand command, CancellationToken cancellationToken)
    {
        var preferences = await repository.FindAsync(currentUser.Id, cancellationToken)
                          ?? UserPreferences.For(currentUser.Id);

        if (preferences.Change(
                command.Theme,
                command.Locale,
                command.StudioHintDismissed,
                command.MeasurementSystem,
                command.PaperFormat,
                clock.GetCurrentInstant()))
        {
            await repository.SaveAsync(preferences, cancellationToken);
        }

        return preferences.ToResponse();
    }
}

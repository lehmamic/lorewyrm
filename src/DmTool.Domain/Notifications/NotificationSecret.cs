using DmTool.Domain.Characters;

namespace DmTool.Domain.Notifications;

public sealed record NotificationSecret(CharacterId CharacterId, CharacterSecretId CharacterSecretId);

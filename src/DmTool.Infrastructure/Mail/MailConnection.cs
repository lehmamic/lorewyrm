using System.Data.Common;
using MailKit.Security;

namespace DmTool.Infrastructure.Mail;

internal sealed record MailConnection(
    string Host,
    int Port,
    SecureSocketOptions Security,
    string? UserName,
    string? Password,
    string From,
    string FromName)
{
    private const string DefaultFromName = "Lorewyrm";

    public static MailConnection Parse(string? connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"No mail connection configured: the app host passes it as the '{InfrastructureServiceCollectionExtensions.MailConnectionName}' connection string.");
        }

        var builder = new DbConnectionStringBuilder { ConnectionString = connectionString };

        var endpoint = Value(builder, "Endpoint") is { } value && Uri.TryCreate(value, UriKind.Absolute, out var uri)
            ? uri
            : throw new InvalidOperationException("The mail connection string needs an Endpoint such as smtp://host:587.");

        var security = endpoint.Scheme switch
        {
            "smtp" => SecureSocketOptions.StartTlsWhenAvailable,
            "smtps" => SecureSocketOptions.SslOnConnect,
            _ => throw new InvalidOperationException($"The mail endpoint scheme '{endpoint.Scheme}' is neither smtp nor smtps."),
        };

        return new MailConnection(
            endpoint.Host,
            endpoint.IsDefaultPort ? (security == SecureSocketOptions.SslOnConnect ? 465 : 587) : endpoint.Port,
            security,
            Value(builder, "Username"),
            Value(builder, "Password"),
            Value(builder, "From") ?? throw new InvalidOperationException("The mail connection string needs a From address."),
            Value(builder, "FromName") ?? DefaultFromName);
    }

    private static string? Value(DbConnectionStringBuilder builder, string key) =>
        builder.TryGetValue(key, out var value) && value is string text && !string.IsNullOrWhiteSpace(text) ? text : null;
}

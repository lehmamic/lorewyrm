using DmTool.Server.Errors;
using HotChocolate.Execution;

namespace DmTool.Server.GraphQL.Errors;

internal sealed class ClientErrorFilter : IErrorFilter
{
    public const string NotFoundCode = "NOT_FOUND";
    public const string ForbiddenCode = "FORBIDDEN";
    public const string InvalidCode = "INVALID";
    public const string RulePluginFailedCode = "RULE_PLUGIN_FAILED";
    public const string PluginExtension = "plugin";

    public IError OnError(IError error)
    {
        if (ClientErrors.Find(error.Exception) is not { } clientError)
        {
            return error;
        }

        var translated = error.WithMessage(clientError.Message).WithCode(CodeOf(clientError.Kind)).WithException(null);

        return clientError.Plugin is { } plugin
            ? translated.SetExtension(PluginExtension, ExtensionOf(plugin))
            : translated;
    }

    private static string CodeOf(ClientErrorKind kind) =>
        kind switch
        {
            ClientErrorKind.NotFound => NotFoundCode,
            ClientErrorKind.Forbidden => ForbiddenCode,
            ClientErrorKind.RulePluginFailed => RulePluginFailedCode,
            _ => InvalidCode,
        };

    private static Dictionary<string, object?> ExtensionOf(FailedPlugin plugin) =>
        new()
        {
            ["id"] = plugin.Id,
            ["version"] = plugin.Version,
            ["name"] = plugin.Name.ToDictionary(text => text.Key, object? (text) => text.Value),
        };
}

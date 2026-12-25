namespace DmTool.Server.Errors;

internal enum ClientErrorKind
{
    NotFound,
    Forbidden,
    Invalid,
    RulePluginFailed,
}

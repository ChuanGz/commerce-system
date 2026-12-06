namespace Commerce.Api.Modules.Notifications;

public interface INotificationOutbox
{
    string Name { get; }
}

/// <summary>SQLite outbox stub (no table or worker yet). Behavior arrives in ECOM-07.</summary>
public sealed class SqliteNotificationOutbox : INotificationOutbox
{
    public string Name => "sqlite";
}

public static class NotificationsModule
{
    public static IServiceCollection AddNotificationsModule(this IServiceCollection services) =>
        services.AddScoped<INotificationOutbox, SqliteNotificationOutbox>();
}

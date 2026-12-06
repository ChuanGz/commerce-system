namespace Commerce.Api.Modules.Inventory;

/// <summary>Stock reservation. Behavior arrives in ECOM-04.</summary>
public interface IInventoryService;

public sealed class InventoryService : IInventoryService;

public static class InventoryModule
{
    public static IServiceCollection AddInventoryModule(this IServiceCollection services) =>
        services.AddScoped<IInventoryService, InventoryService>();
}

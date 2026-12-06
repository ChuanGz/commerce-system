namespace Commerce.Api.Modules.Pricing;

/// <summary>Server-owned pricing. Behavior arrives in ECOM-03.</summary>
public interface IPricingService;

public sealed class PricingService : IPricingService;

public static class PricingModule
{
    public static IServiceCollection AddPricingModule(this IServiceCollection services) =>
        services.AddScoped<IPricingService, PricingService>();
}

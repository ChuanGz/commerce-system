namespace Commerce.Api.Modules.Cart;

/// <summary>Guest cart. Behavior arrives in ECOM-05.</summary>
public interface ICartService;

public sealed class CartService : ICartService;

public static class CartModule
{
    public static IServiceCollection AddCartModule(this IServiceCollection services) =>
        services.AddScoped<ICartService, CartService>();
}

using SmartFuelCalculator.Models;
using SmartFuelCalculator.Services;

namespace SmartFuelCalculator.Endpoints;

public static class VehicleEndpoints
{
    public static IEndpointRouteBuilder MapVehicleEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/vehicles");

        group.MapGet("/", async (VehicleService service) =>
            Results.Ok(await service.GetAllAsync()));

        group.MapPost("/", async (VehicleUpsertDto dto, VehicleService service) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Name) || dto.AvgConsumptionPer100Km <= 0)
                return Results.BadRequest(new { message = "Geçerli bir araç adı ve tüketim değeri giriniz." });

            var created = await service.CreateAsync(dto);
            return Results.Created($"/api/vehicles/{created.Id}", created);
        });

        group.MapPut("/{id:int}", async (int id, VehicleUpsertDto dto, VehicleService service) =>
        {
            if (string.IsNullOrWhiteSpace(dto.Name) || dto.AvgConsumptionPer100Km <= 0)
                return Results.BadRequest(new { message = "Geçerli bir araç adı ve tüketim değeri giriniz." });

            var updated = await service.UpdateAsync(id, dto);
            return updated ? Results.Ok(new { message = "Araç güncellendi." }) : Results.NotFound();
        });

        group.MapDelete("/{id:int}", async (int id, VehicleService service) =>
        {
            var deleted = await service.DeleteAsync(id);
            return deleted ? Results.NoContent() : Results.NotFound();
        });

        return app;
    }
}

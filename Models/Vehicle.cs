namespace SmartFuelCalculator.Models;

/// <summary>
/// Araç bilgilerini ve ortalama yakıt tüketimini temsil eder.
/// </summary>
public class Vehicle
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string FuelType { get; set; } = "Benzin";
    public double AvgConsumptionPer100Km { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

/// <summary>
/// Araç ekleme ve güncelleme istekleri için DTO.
/// </summary>
public record VehicleUpsertDto(
    string Name,
    string FuelType,
    double AvgConsumptionPer100Km
);

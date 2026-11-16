namespace SmartFuelCalculator.Models;

/// <summary>
/// Kaydedilmiş bir rota ve yakıt maliyeti hesaplamasını temsil eder.
/// </summary>
public class TripCalculation
{
    public int Id { get; set; }
    public int VehicleId { get; set; }
    public string? VehicleName { get; set; }
    public string? VehicleFuelType { get; set; }
    public string OriginAddress { get; set; } = string.Empty;
    public string DestinationAddress { get; set; } = string.Empty;
    public double DistanceKm { get; set; }
    public string NormalDurationText { get; set; } = string.Empty;
    public string TrafficDurationText { get; set; } = string.Empty;
    public double TrafficMultiplier { get; set; } = 1.0;
    public double ElevationGainMeters { get; set; } = 0;
    public double ElevationMultiplier { get; set; } = 1.0;
    public double FuelPricePerUnit { get; set; }
    public double ExtraCost { get; set; } = 0;
    public int PassengerCount { get; set; } = 1;
    public double TotalFuelConsumed { get; set; }
    public double TotalCost { get; set; }
    public int IsRoundTrip { get; set; } = 0;
    public string? Notes { get; set; }
    public string CreatedAt { get; set; } = string.Empty;
}

/// <summary>
/// Yeni rota hesaplama kaydı oluşturma DTO'su.
/// </summary>
public record CreateTripDto(
    int VehicleId,
    string OriginAddress,
    string DestinationAddress,
    double DistanceKm,
    string NormalDurationText,
    string TrafficDurationText,
    double TrafficMultiplier,
    double ElevationGainMeters,
    double ElevationMultiplier,
    double FuelPricePerUnit,
    double ExtraCost,
    int PassengerCount,
    double TotalFuelConsumed,
    double TotalCost,
    bool IsRoundTrip,
    string? Notes
);

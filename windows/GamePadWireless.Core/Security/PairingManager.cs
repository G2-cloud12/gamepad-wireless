using System.Security.Cryptography;

namespace GamePadWireless.Core.Security;

public sealed record PairingResult(bool Success, string? Token, string? ErrorCode, string? ErrorMessage);

public sealed class PairingManager
{
    private readonly object _lock = new();
    private readonly int _maxFailedAttempts;
    private readonly TimeSpan _lockoutDuration;
    private int _failedAttempts;
    private DateTimeOffset? _lockoutUntil;

    public string CurrentPin { get; private set; }
    public string? ActiveToken { get; private set; }
    public string? ConnectedDeviceName { get; private set; }

    public PairingManager(int maxFailedAttempts = 5, TimeSpan? lockoutDuration = null)
    {
        _maxFailedAttempts = maxFailedAttempts;
        _lockoutDuration = lockoutDuration ?? TimeSpan.FromSeconds(30);
        CurrentPin = GeneratePin();
    }

    public string RegeneratePin()
    {
        lock (_lock)
        {
            CurrentPin = GeneratePin();
            _failedAttempts = 0;
            _lockoutUntil = null;
            return CurrentPin;
        }
    }

    public PairingResult TryPair(string? pin, string? deviceName, DateTimeOffset? now = null)
    {
        var currentTime = now ?? DateTimeOffset.UtcNow;

        lock (_lock)
        {
            if (_lockoutUntil is not null && currentTime < _lockoutUntil.Value)
            {
                var remaining = Math.Ceiling((_lockoutUntil.Value - currentTime).TotalSeconds);
                return new PairingResult(false, null, "LOCKED_OUT",
                    $"Too many failed attempts. Try again in {remaining}s.");
            }

            if (_lockoutUntil is not null && currentTime >= _lockoutUntil.Value)
            {
                _lockoutUntil = null;
                _failedAttempts = 0;
            }

            var normalizedPin = pin?.Trim() ?? string.Empty;
            if (!CryptographicOperations.FixedTimeEquals(
                    System.Text.Encoding.UTF8.GetBytes(normalizedPin),
                    System.Text.Encoding.UTF8.GetBytes(CurrentPin)))
            {
                _failedAttempts++;
                if (_failedAttempts >= _maxFailedAttempts)
                {
                    _lockoutUntil = currentTime + _lockoutDuration;
                    return new PairingResult(false, null, "LOCKED_OUT",
                        $"Too many failed attempts. Locked for {(int)_lockoutDuration.TotalSeconds}s.");
                }

                var left = _maxFailedAttempts - _failedAttempts;
                return new PairingResult(false, null, "INVALID_PIN",
                    $"Incorrect pairing PIN. {left} attempt(s) remaining.");
            }

            _failedAttempts = 0;
            _lockoutUntil = null;
            ActiveToken = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            ConnectedDeviceName = string.IsNullOrWhiteSpace(deviceName)
                ? "Android Controller"
                : deviceName.Trim()[..Math.Min(deviceName.Trim().Length, 48)];

            return new PairingResult(true, ActiveToken, null, null);
        }
    }

    public bool ValidateToken(string? token)
    {
        lock (_lock)
        {
            if (string.IsNullOrEmpty(ActiveToken) || string.IsNullOrEmpty(token))
                return false;
            return CryptographicOperations.FixedTimeEquals(
                System.Text.Encoding.UTF8.GetBytes(token),
                System.Text.Encoding.UTF8.GetBytes(ActiveToken));
        }
    }

    public void ClearSession()
    {
        lock (_lock)
        {
            ActiveToken = null;
            ConnectedDeviceName = null;
        }
    }

    private static string GeneratePin()
    {
        var value = RandomNumberGenerator.GetInt32(100000, 1000000);
        return value.ToString();
    }
}

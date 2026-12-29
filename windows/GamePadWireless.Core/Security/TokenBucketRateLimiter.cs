namespace GamePadWireless.Core.Security;

public sealed class TokenBucketRateLimiter
{
    private readonly double _capacity;
    private readonly double _refillPerSecond;
    private double _tokens;
    private long _lastTimestampTicks;
    private readonly object _lock = new();

    public TokenBucketRateLimiter(double maxBurst = 250, double messagesPerSecond = 250)
    {
        _capacity = maxBurst;
        _refillPerSecond = messagesPerSecond;
        _tokens = maxBurst;
        _lastTimestampTicks = Environment.TickCount64;
    }

    public bool TryConsume()
    {
        lock (_lock)
        {
            var now = Environment.TickCount64;
            var elapsedSeconds = Math.Max(0, (now - _lastTimestampTicks) / 1000.0);
            _lastTimestampTicks = now;

            _tokens = Math.Min(_capacity, _tokens + elapsedSeconds * _refillPerSecond);
            if (_tokens < 1.0)
                return false;

            _tokens -= 1.0;
            return true;
        }
    }
}

using GamePadWireless.Core.Protocol;

namespace GamePadWireless.Core.Gamepad;

public sealed class SimulatedGamepad : IVirtualGamepad
{
    private readonly object _lock = new();

    public bool IsConnected { get; private set; }
    public string DriverName => "Simulated Xbox 360 (Test Mode)";
    public string? StatusDetail { get; private set; } = "Ready (No kernel driver)";
    public ControllerInputState CurrentState { get; private set; } = ControllerInputState.Neutral;
    public long UpdateCount { get; private set; }
    public long ResetCount { get; private set; }

    public event Action<ControllerInputState>? StateUpdated;

    public void Connect()
    {
        lock (_lock)
        {
            IsConnected = true;
            CurrentState = ControllerInputState.Neutral;
            StatusDetail = "Connected (Simulated)";
        }
    }

    public void Disconnect()
    {
        lock (_lock)
        {
            Reset();
            IsConnected = false;
            StatusDetail = "Disconnected";
        }
    }

    public void UpdateState(ControllerInputState state)
    {
        var clamped = state.Clamped();
        lock (_lock)
        {
            if (!IsConnected) return;
            CurrentState = clamped;
            UpdateCount++;
        }
        StateUpdated?.Invoke(clamped);
    }

    public void Reset()
    {
        lock (_lock)
        {
            CurrentState = ControllerInputState.Neutral;
            ResetCount++;
        }
        StateUpdated?.Invoke(ControllerInputState.Neutral);
    }

    public void Dispose()
    {
        Disconnect();
    }
}

using GamePadWireless.Core.Protocol;

namespace GamePadWireless.Core.Gamepad;

public interface IVirtualGamepad : IDisposable
{
    bool IsConnected { get; }
    string DriverName { get; }
    string? StatusDetail { get; }
    ControllerInputState CurrentState { get; }

    void Connect();
    void Disconnect();
    void UpdateState(ControllerInputState state);
    void Reset();
}

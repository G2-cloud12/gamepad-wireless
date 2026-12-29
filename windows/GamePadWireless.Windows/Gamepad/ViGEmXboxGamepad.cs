using GamePadWireless.Core.Gamepad;
using GamePadWireless.Core.Protocol;
using Nefarius.ViGEm.Client;
using Nefarius.ViGEm.Client.Targets;
using Nefarius.ViGEm.Client.Targets.Xbox360;

namespace GamePadWireless.Windows.Gamepad;

public sealed class ViGEmXboxGamepad : GamePadWireless.Core.Gamepad.IVirtualGamepad
{
    private readonly object _lock = new();
    private ViGEmClient? _client;
    private IXbox360Controller? _controller;

    public bool IsConnected { get; private set; }
    public string DriverName => "ViGEmBus (Virtual Xbox 360)";
    public string? StatusDetail { get; private set; } = "Not initialized";
    public ControllerInputState CurrentState { get; private set; } = ControllerInputState.Neutral;

    public void Connect()
    {
        lock (_lock)
        {
            if (IsConnected) return;

            _client = new ViGEmClient();
            _controller = _client.CreateXbox360Controller();
            _controller.AutoSubmitReport = false;
            _controller.Connect();

            IsConnected = true;
            StatusDetail = "Virtual Xbox 360 Controller Active";
            ApplyNeutralReport();
        }
    }

    public void Disconnect()
    {
        lock (_lock)
        {
            if (_controller is not null)
            {
                try
                {
                    ApplyNeutralReport();
                    _controller.Disconnect();
                }
                catch { }
                _controller = null;
            }

            _client?.Dispose();
            _client = null;
            IsConnected = false;
            StatusDetail = "Disconnected";
        }
    }

    public void UpdateState(ControllerInputState state)
    {
        var clamped = state.Clamped();
        lock (_lock)
        {
            if (!IsConnected || _controller is null) return;
            CurrentState = clamped;

            _controller.SetAxisValue(Xbox360Axis.LeftThumbX, ControllerInputState.FloatToAxisInt16(clamped.LeftStickX));
            _controller.SetAxisValue(Xbox360Axis.LeftThumbY, ControllerInputState.FloatToAxisInt16(clamped.LeftStickY));
            _controller.SetAxisValue(Xbox360Axis.RightThumbX, ControllerInputState.FloatToAxisInt16(clamped.RightStickX));
            _controller.SetAxisValue(Xbox360Axis.RightThumbY, ControllerInputState.FloatToAxisInt16(clamped.RightStickY));

            _controller.SetSliderValue(Xbox360Slider.LeftTrigger, ControllerInputState.FloatToTriggerByte(clamped.LeftTrigger));
            _controller.SetSliderValue(Xbox360Slider.RightTrigger, ControllerInputState.FloatToTriggerByte(clamped.RightTrigger));

            var b = clamped.Buttons;
            _controller.SetButtonState(Xbox360Button.A, b.HasFlag(ControllerButtons.A));
            _controller.SetButtonState(Xbox360Button.B, b.HasFlag(ControllerButtons.B));
            _controller.SetButtonState(Xbox360Button.X, b.HasFlag(ControllerButtons.X));
            _controller.SetButtonState(Xbox360Button.Y, b.HasFlag(ControllerButtons.Y));
            _controller.SetButtonState(Xbox360Button.LeftShoulder, b.HasFlag(ControllerButtons.LB));
            _controller.SetButtonState(Xbox360Button.RightShoulder, b.HasFlag(ControllerButtons.RB));
            _controller.SetButtonState(Xbox360Button.Back, b.HasFlag(ControllerButtons.Back));
            _controller.SetButtonState(Xbox360Button.Start, b.HasFlag(ControllerButtons.Start));
            _controller.SetButtonState(Xbox360Button.Guide, b.HasFlag(ControllerButtons.Guide));
            _controller.SetButtonState(Xbox360Button.LeftThumb, b.HasFlag(ControllerButtons.L3));
            _controller.SetButtonState(Xbox360Button.RightThumb, b.HasFlag(ControllerButtons.R3));
            _controller.SetButtonState(Xbox360Button.Up, b.HasFlag(ControllerButtons.DPadUp));
            _controller.SetButtonState(Xbox360Button.Down, b.HasFlag(ControllerButtons.DPadDown));
            _controller.SetButtonState(Xbox360Button.Left, b.HasFlag(ControllerButtons.DPadLeft));
            _controller.SetButtonState(Xbox360Button.Right, b.HasFlag(ControllerButtons.DPadRight));

            _controller.SubmitReport();
        }
    }

    public void Reset()
    {
        lock (_lock)
        {
            CurrentState = ControllerInputState.Neutral;
            if (IsConnected && _controller is not null)
            {
                ApplyNeutralReport();
            }
        }
    }

    private void ApplyNeutralReport()
    {
        if (_controller is null) return;
        _controller.ResetReport();
        _controller.SubmitReport();
    }

    public void Dispose() => Disconnect();
}

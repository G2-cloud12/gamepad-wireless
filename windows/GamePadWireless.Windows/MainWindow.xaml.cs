using System.Diagnostics;
using System.IO;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Media.Imaging;
using GamePadWireless.Core.Gamepad;
using GamePadWireless.Core.Protocol;
using GamePadWireless.Server;
using GamePadWireless.Windows.Gamepad;
using QRCoder;

namespace GamePadWireless.Windows;

public partial class MainWindow : Window
{
    private const int DefaultPort = 8765;
    private const string ViGEmDownloadUrl = "https://github.com/nefarius/ViGEmBus/releases/tag/v1.22.0";

    private IVirtualGamepad? _gamepad;
    private ControllerServer? _server;

    public MainWindow()
    {
        InitializeComponent();
        Loaded += MainWindow_Loaded;
        Closing += MainWindow_Closing;
    }

    private async void MainWindow_Loaded(object sender, RoutedEventArgs e)
    {
        InitializeGamepad();
        PopulateIpAddresses();

        var wwwroot = Path.Combine(AppContext.BaseDirectory, "wwwroot");
        _server = new ControllerServer(
            _gamepad!,
            DefaultPort,
            Directory.Exists(wwwroot) ? wwwroot : null);

        _server.SnapshotChanged += snap => Dispatcher.Invoke(() => ApplySnapshot(snap));
        _server.InputReceived += state => Dispatcher.BeginInvoke(() => ApplyInputState(state));
        _server.LogMessage += msg => Dispatcher.BeginInvoke(() => AppendLog(msg));

        try
        {
            await _server.StartAsync();
            ApplySnapshot(_server.GetSnapshot());
        }
        catch (Exception ex)
        {
            ServerStatusText.Text = "Server: Error";
            AppendLog($"Failed to start server: {ex.Message}");
        }
    }

    private void InitializeGamepad()
    {
        try
        {
            var vigem = new ViGEmXboxGamepad();
            vigem.Connect();
            _gamepad = vigem;
            DriverWarningBanner.Visibility = Visibility.Collapsed;
        }
        catch (Exception ex)
        {
            var sim = new SimulatedGamepad();
            sim.Connect();
            _gamepad = sim;
            DriverWarningBanner.Visibility = Visibility.Visible;
            AppendLog($"ViGEmBus unavailable ({ex.Message}). Using Simulated Test Mode.");
        }
    }

    private void PopulateIpAddresses()
    {
        var ips = ControllerServer.GetLocalIPv4Addresses().ToList();
        if (ips.Count == 0) ips.Add("127.0.0.1");

        IpSelector.ItemsSource = ips;
        // Prefer 192.168.x.x or 10.x.x.x LAN IP
        var preferred = ips.FirstOrDefault(ip => ip.StartsWith("192.168.") || ip.StartsWith("10.")) ?? ips[0];
        IpSelector.SelectedItem = preferred;
        UpdateQrCode();
    }

    private void UpdateQrCode()
    {
        if (IpSelector.SelectedItem is not string ip || _server is null) return;
        var url = $"http://{ip}:{_server.Port}/?ip={ip}&port={_server.Port}&pin={_server.PairingPin}";
        PhoneUrlText.Text = url;

        using var generator = new QRCodeGenerator();
        using var data = generator.CreateQrCode(url, QRCodeGenerator.ECCLevel.Q);
        var pngQr = new PngByteQRCode(data);
        var bytes = pngQr.GetGraphic(8);

        using var ms = new MemoryStream(bytes);
        var bitmap = new BitmapImage();
        bitmap.BeginInit();
        bitmap.CacheOption = BitmapCacheOption.OnLoad;
        bitmap.StreamSource = ms;
        bitmap.EndInit();
        bitmap.Freeze();
        QrCodeImage.Source = bitmap;
    }

    private void ApplySnapshot(ServerSnapshot snap)
    {
        ServerStatusText.Text = snap.IsRunning ? $"Server: Listening (:{snap.Port})" : "Server: Stopped";
        PinText.Text = snap.PairingPin;
        GamepadDriverText.Text = snap.DriverName;

        if (snap.ClientConnected)
        {
            ConnectionStatusText.Text = "Connected";
            ConnectedDeviceText.Text = $"{snap.ConnectedDevice ?? "Phone"} ({snap.ClientIp})";
            DisconnectButton.IsEnabled = true;
            LatencyText.Text = snap.LatencyMs > 0 ? $"Latency: {snap.LatencyMs:F0} ms" : "Latency: measuring...";
        }
        else
        {
            ConnectionStatusText.Text = "Waiting for phone...";
            ConnectedDeviceText.Text = "No device paired";
            DisconnectButton.IsEnabled = false;
            LatencyText.Text = "Latency: -- ms";
        }

        UpdateQrCode();
    }

    private void ApplyInputState(ControllerInputState state)
    {
        LeftStickText.Text = $"X: {state.LeftStickX:F2}  Y: {state.LeftStickY:F2}";
        RightStickText.Text = $"X: {state.RightStickX:F2}  Y: {state.RightStickY:F2}";
        TriggersText.Text = $"LT: {state.LeftTrigger * 100:F0}%  RT: {state.RightTrigger * 100:F0}%";
        ActiveButtonsText.Text = state.Buttons == ControllerButtons.None
            ? "Buttons: None"
            : $"Buttons: {state.Buttons}";
    }

    private void AppendLog(string line)
    {
        LogTextBox.AppendText(line + Environment.NewLine);
        LogTextBox.ScrollToEnd();
    }

    private void IpSelector_SelectionChanged(object sender, SelectionChangedEventArgs e) => UpdateQrCode();

    private void RegeneratePin_Click(object sender, RoutedEventArgs e)
    {
        _server?.RegeneratePin();
    }

    private async void Disconnect_Click(object sender, RoutedEventArgs e)
    {
        if (_server is not null)
        {
            await _server.DisconnectClientAsync();
        }
    }

    private void OpenViGEmDownload_Click(object sender, RoutedEventArgs e)
    {
        Process.Start(new ProcessStartInfo(ViGEmDownloadUrl) { UseShellExecute = true });
    }

    private async void MainWindow_Closing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        if (_server is not null)
        {
            await _server.DisposeAsync();
        }
        _gamepad?.Dispose();
    }
}

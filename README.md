# GamePad Wireless — Phone to PC Gaming Controller

Turn your Android smartphone into a responsive, low-latency wireless Xbox 360-style gaming controller for your Windows 10/11 laptop over local Wi-Fi.

## Features

- **Xbox-Style Landscape Controller UI**: Dual 360° analog joysticks (with L3/R3), 4-way + diagonal D-pad, ABXY face buttons, LB/RB bumpers, analog LT/RT triggers (`0%–100%`), and Guide/Start/Back buttons.
- **True Multi-Touch & Pointer Events**: Independent pointer capture prevents stuck buttons and supports simultaneous combos (e.g. A+X, left stick + RT + Y).
- **Real Windows Virtual Xbox 360 Controller**: Uses `Nefarius.ViGEm.Client` + **ViGEmBus v1.22.0** (Microsoft WHQL-signed) so Steam, Xbox/PC Game Pass, and native Windows games recognize your phone as a standard Xbox 360 controller (`joy.cpl`).
- **Instant QR Code Pairing & Security**: Random 6-digit PIN, brute-force lockout, 256-bit session token, per-connection rate limiting, and a 1500ms dead-man's switch that resets all inputs if Wi-Fi drops.
- **Built-In Customization & Test Mode**: Adjust dead-zones, sensitivity curves, button scale, presets (`Standard Xbox`, `Compact Thumb`, `Shooter / FPS`), drag-to-reposition controls, and verify inputs live in Test Mode.
- **PWA + Zero Mixed-Content**: Hosted on GitHub Pages *and* served directly over local HTTP by the Windows Companion app so Android Chrome connects with zero mixed-content blocks.

## Repository Structure

```text
gamepad-wireless/
├── mobile/                         # React + TypeScript + Vite + Tailwind + PWA
├── windows/                        # .NET 8 C# Companion & Virtual Gamepad
│   ├── GamePadWireless.Core/       # Protocol, security, IVirtualGamepad, SimulatedGamepad
│   ├── GamePadWireless.Server/     # Kestrel WebSocket + HTTP static host + UDP discovery
│   ├── GamePadWireless.Windows/    # WPF Desktop Dashboard + ViGEmBus Xbox 360 bridge
│   ├── GamePadWireless.Cli/        # Cross-platform CLI runner
│   └── GamePadWireless.Tests/      # xUnit protocol, security & E2E WebSocket tests
├── docs/
│   ├── ARCHITECTURE.md             # Driver evaluation & network security design
│   ├── PROTOCOL.md                 # WebSocket JSON protocol & 15-bit button bitmask
│   └── TROUBLESHOOTING.md          # Firewall, ViGEmBus, and Wi-Fi fixes
└── .github/workflows/
    ├── ci.yml                      # Mobile tests, .NET tests, win-x64 release artifact
    └── deploy-pages.yml            # GitHub Pages deployment for mobile/
```

## Quick Start (Windows 10/11 + Android)

### 1. Install the Virtual Xbox Driver (One-Time)
Download and install **ViGEmBus v1.22.0** on your Windows laptop:
- Official release: https://github.com/nefarius/ViGEmBus/releases/tag/v1.22.0
- Run `ViGEmBus_1.22.0_x64_x86_arm64.exe` (requires Administrator once).

### 2. Run the Windows Companion App
Download the latest `GamePadWireless-win-x64` artifact from GitHub Actions Releases (or build from source):

```powershell
# Build mobile bundle into companion wwwroot
cd mobile
npm ci
npm run build

# Publish self-contained Windows .exe
cd ../windows
dotnet publish GamePadWireless.Windows/GamePadWireless.Windows.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -o publish
```

Launch `GamePadWireless.exe` on your laptop. Allow TCP port `8765` on Private Wi-Fi networks if Windows Defender Firewall prompts.

### 3. Connect Your Android Phone
1. Ensure your phone and laptop are on the **same Wi-Fi network**.
2. Point your Android camera at the **QR Code** on the Windows Companion dashboard (or open `http://<laptop-ip>:8765/?pin=<PIN>` in Chrome).
3. Tap **Add to Home screen** in Chrome to install it as a fullscreen landscape PWA.
4. Rotate to landscape and play!

### 4. Verify Controller Recognition in Windows
Press `Win + R`, type `joy.cpl`, and press **Enter**. You should see **`Controller (XBOX 360 For Windows)`** while your phone is connected. Click **Properties** to test every stick, trigger, and button.

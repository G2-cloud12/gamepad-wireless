# Troubleshooting Guide

## 1. "ViGEmBus Driver Not Detected" in Windows Companion
- **Symptom**: The dashboard shows a yellow warning banner and runs in `Simulated Xbox 360 (Test Mode)`.
- **Fix**:
  1. Download **ViGEmBus v1.22.0** from https://github.com/nefarius/ViGEmBus/releases/tag/v1.22.0.
  2. Run the installer as Administrator.
  3. Restart `GamePadWireless.exe`.
  4. Confirm in **Device Manager → System devices → Nefarius Virtual Gamepad Emulation Bus**.

## 2. Phone Cannot Connect / Connection Timed Out
- **Same Wi-Fi**: Verify both phone and laptop are on the same Wi-Fi SSID (and not isolated on a "Guest" Wi-Fi network with AP isolation enabled).
- **Correct IP**: If your laptop has VPN, WSL, or VMware adapters, use the **Local Wi-Fi IP Address** dropdown on the Windows Companion to select your `192.168.x.x` or `10.x.x.x` Wi-Fi adapter.
- **Windows Firewall**: Allow TCP port `8765` inbound on Private networks:
  ```powershell
  New-NetFirewallRule -DisplayName "GamePad Wireless" -Direction Inbound -Protocol TCP -LocalPort 8765 -Action Allow -Profile Private
  ```

## 3. Mixed-Content Error from GitHub Pages (`https://`)
- **Symptom**: Opening the GitHub Pages URL (`https://...`) and trying to connect to `ws://192.168.x.x:8765` is blocked by Chrome's Mixed Content policy.
- **Fix**: Tap **Open Local Companion URL** inside the Connection modal, or scan the QR code on the Windows Companion dashboard. The companion serves the exact same app over `http://<laptop-ip>:8765/`.

## 4. High Latency or Stutter
- Connect your laptop and phone to a **5 GHz Wi-Fi** band instead of 2.4 GHz.
- Disable battery saver / Wi-Fi power saving on your phone during play.
- Keep both devices within strong Wi-Fi signal range.

## 5. Stuck Button After Switching Apps
- Switching apps or locking the phone automatically resets all axes and buttons to neutral.
- On the laptop side, if Wi-Fi drops silently, the **1500 ms watchdog** automatically resets the virtual Xbox 360 controller.

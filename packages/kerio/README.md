# Kerio VPN for Raycast

This local extension uses the Kerio Control VPN Client already installed on macOS.

**Diagnose Kerio VPN** opens a detail view with macOS tunnel status, the latest Kerio UI log status, IPv4 tunnel interfaces and their owners, O+Connect background service state, related processes, and the latest retained Kerio crash. Use **Refresh Diagnostics** to update the snapshot, **Copy Diagnostic Report** to copy it, or **Copy O+Connect Stop Command** to copy the Terminal command when the service is running.

**Kerio VPN Status** shows the connection status in its Raycast search subtitle, prefixed with **✓** when connected, **✲** when connecting, and **#** when disconnected; other states stay plain text. Run it for an immediate refresh. Raycast also schedules a read-only refresh every minute. The command displays **Checking certificate** when that is the latest state reported by the Kerio UI for an ongoing attempt.

**Toggle Kerio VPN** connects or disconnects Kerio, then requests a status refresh. If Kerio still shows a pending certificate check after the tunnel exited, the command cancels that attempt in Kerio. Run it again to start a new connection.

When connecting, the command opens Kerio and presses **Connect** when the button is available. Complete any password or second-factor prompt in Kerio. If multiple profiles require a choice, select the profile in Kerio.

If SecoClient is running when you start a Kerio connection, the command quits it first and waits for its VPN process to exit. It reopens SecoClient after Kerio has stayed connected for six seconds. If Kerio does not establish a stable connection during the 90-second wait, SecoClient stays closed.

If Tailscale is connected when you start a Kerio connection, the command disconnects it first so the two VPNs do not compete for the tunnel. Tailscale is reconnected after you disconnect Kerio, but only if the command is what paused it.

When Kerio asks for a second factor it opens a TOTP verification page in Microsoft Edge. Once the tunnel is established, the command closes that Edge tab for you.

## Widget

**Kerio VPN Status** is also available as a widget at the top of Raycast's Root Search. Add it from **Manage Widgets**. The card shows a status ring icon that follows the connection state (green when connected, yellow while connecting or checking the certificate, gray when disconnected, red when Kerio is unavailable), with the status beside it and the profile under it; hover the ring to see when it was last checked. It refreshes in the background every minute. Press Enter or click the card to toggle the connection, exactly like **Toggle Kerio VPN**; the card's action panel also offers **Refresh Status** and **Run Kerio Diagnose**. While the card is visible it polls every 30 seconds, so it follows an ongoing connection attempt live.

## Install or reload the extension

From the extracted folder, run:

```sh
npm ci
npm run dev
```

The extension remains available after stopping the development process.

For the connect button to work automatically, allow Raycast to control **System Events** in **System Settings → Privacy & Security → Automation** and enable the relevant Accessibility permission if macOS requests it. If automation is unavailable, the command opens the Kerio pane for manual connection. Closing the TOTP tab also needs Raycast to control **Microsoft Edge** in the same Automation pane; if it is not granted, the tab simply stays open. The extension does not read or store your VPN password.

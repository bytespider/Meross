# Pairing a Meross device

This guide takes a Meross device from its factory setup mode to a working
connection to your own MQTT broker. It covers the steps that the command
reference in the [main README](README.md) does not: which device to use,
what to copy from the Wi-Fi scan, why the broker listener must use TLS,
what to check when the device does not come online, and how to
reconfigure a device that is already on your network.

The guide assumes the device exposes the Meross setup API: a `Meross_*`
access point and HTTP on `10.10.10.1`. Most Wi-Fi models do. Devices that
only offer Bluetooth, Thread or Matter commissioning do not publish that
API during commissioning: pair those with the relevant platform first
(HomeKit, Matter or the vendor app). If you need local MQTT and the
device exposes the Meross API afterwards, use
[Reconfiguring an existing device](#reconfiguring-an-existing-device) to
point it at your broker. The
[HomeKit](TESTED_DEVICES.md#homekit-devices) and
[Matter](TESTED_DEVICES.md#matter-devices) sections explain how to check.

## Before you start

- **Node.js 20.10 or newer** (18.20 also works). There is nothing to
  clone, install or build: run the published CLI with `npx`.
- A **2.4 GHz Wi-Fi network** and its password. Meross devices do not
  join 5 GHz networks.
- A **TLS MQTT broker** that the device can reach after it joins your
  LAN. Read [Local MQTT](README.md#local-mqtt) before you start; a plain
  MQTT listener will not work. If the broker enforces authentication,
  you will need a user for the device; see
  [MQTT credentials](#mqtt-credentials).
- A computer with **Wi-Fi** that you can put next to the device, and
  permission to change its Wi-Fi connection. VPNs and virtual machines
  often keep traffic off the device's access point.
- The **device manual** for the reset/pairing button if your model is not
  listed in [TESTED_DEVICES.md](TESTED_DEVICES.md).

You do not need a Meross cloud account, and the device does not need to
have been set up in the Meross app first. A factory-reset device is
already in the right state, so this is usually the simplest starting
point.

Check that the CLI runs before you touch the device:

```bash
npx meross --version
```

## 1. Put the device into setup mode

1. Reset or power-cycle the device, then hold its button until the LED
   alternates amber and green (about 5–10 seconds). Holding for much
   longer usually factory-resets the device, which is also fine for a
   new one.
2. Open the Wi-Fi menu on your computer. The device advertises an open
   access point named `Meross_*`; the suffix varies by model.
3. Join that access point. There is no password. Your computer loses
   internet access while it is connected and may warn you about that.

Some HomeKit models hide the setup access point. If `Meross_*` does not
appear in the menu, choose "Join Other Network" and type the name from
the device label. The rest of this guide is unchanged.

The device is at `10.10.10.1` on that access point by default. Confirm
that you are on the device's network before continuing: `ifconfig` or
`ip addr` should show an address in `10.10.10.x`. A VPN or a VM network
adapter can leave you on the wrong interface.

## 2. Read the device's Wi-Fi scan

Ask the device which networks it can see:

```bash
npx meross info -a 10.10.10.1 --with-wifi
```

The first table describes the device: model, hardware and firmware
versions, UUID and MAC address. The Wi-Fi table lists nearby networks
with the values `setup` needs. Under each network name you will see a
line like:

```text
aa:bb:cc:dd:ee:ff  Ch: 1  Encryption: 6  Cipher: 3
```

Find your **2.4 GHz** network and copy these four values exactly:

| Value | In the scan | Option |
| --- | --- | --- |
| BSSID | `aa:bb:cc:dd:ee:ff` | `--wifi-bssid` |
| Channel | `Ch:` | `--wifi-channel` |
| Encryption | `Encryption:` | `--wifi-encryption` |
| Cipher | `Cipher:` | `--wifi-cipher` |

The BSSID is the access point's MAC address, not the device's. If the
same SSID appears more than once, pick the access point nearest the
device, or use a dedicated 2.4 GHz SSID while pairing.

Do not translate the encryption and cipher numbers into WPA names. They
are firmware values, and the CLI passes them through unchanged. Typical
WPA2 networks appear as `6`/`3` (as in the example) or `7`/`6` depending
on the firmware; use what your device printed for your network.

If your network is missing, check that it is 2.4 GHz and in range, and
that it is not hidden. A hidden SSID may be listed as `<hidden>`; unhide
it temporarily for pairing, or use another 2.4 GHz network.

Passing `--with-ability` lists what the device supports. You are looking
for `Appliance.Config.Wifi` or `Appliance.Config.WifiX` and
`Appliance.Config.Key`; if they are absent, the device probably cannot
be configured this way.

### MQTT credentials

If your broker enforces authentication, it must accept the credentials
the device sends. Print them while the device is still unconfigured (the
`--with-wifi` scan above shows the same row):

```bash
npx meross@latest info -a 10.10.10.1
```

The `Credentials` row gives the MQTT username (the device's MAC address)
and password. Create a broker user with those exact values before
running `setup`. If the broker allows anonymous clients, skip this.

If you change the shared key later, update the broker user to match; see
[Reconfiguring an existing device](#reconfiguring-an-existing-device).

## 3. Configure Wi-Fi and the MQTT broker

Run `setup` while you are still connected to the device's access point:

```bash
npx meross setup -a 10.10.10.1 \
  --wifi-ssid 'YourNetwork' \
  --wifi-pass 'YourPassword' \
  --wifi-encryption 6 \
  --wifi-cipher 3 \
  --wifi-channel 1 \
  --wifi-bssid 'aa:bb:cc:dd:ee:ff' \
  --mqtt mqtts://192.168.1.10:1883
```

At a minimum, supply `--wifi-ssid`, `--wifi-pass` and `--mqtt`. The four
values from the scan are optional; they help when the device fails to
join, for example when several access points share an SSID. Omit any
value you did not get from the scan.

About `--mqtt`:

- It takes the **host and port** of your broker's **TLS listener**. The
  scheme (`mqtts://` or `mqtt://`) is not sent to the device; Meross
  firmware always opens a TLS connection, so the listener on that port
  must have a certificate. See [Local MQTT](README.md#local-mqtt).
- The examples use port `1883` because that is the port used in this
  project's tested setup. Use the port your broker's TLS listener is
  actually on, and do not point the device at a plain MQTT listener.
- Pass `--mqtt` twice to configure a failover broker; the first is
  primary and the second is used if the first is unreachable.
- Add `-t` to set the device clock from your computer's time zone. It is
  optional, but harmless.

For a device in setup mode, leave `-u` and `-k` at their defaults (`0`
and `meross`). A device that was used before may still hold a cloud or
v1.x key: a factory reset clears it, or see the
[Troubleshooting section in the main README](README.md#troubleshooting).

When the command finishes, the device reboots, drops the `Meross_*`
access point and joins your network.

## 4. Verify the connection

1. Reconnect your computer to your normal Wi-Fi.
2. Find the device's new LAN address in your router's DHCP lease table.
   The MAC address from [step 2](#2-read-the-devices-wi-fi-scan)
   identifies it. A DHCP reservation makes later work easier.
3. Ask the device about itself, replacing the address with the one you
   found:

   ```bash
   npx meross info -a 192.168.1.50
   ```

   Check the output:

   - `Current MQTT broker` shows the host and port you configured.
   - `Credentials` matches the broker user you created, if any (the
     username is the device's MAC address).
   - `MQTT topics` shows the publish and subscribe topics for the
     device.

4. Check the broker log. A working device connects as
   `fmware:<uuid>_<random>`, uses its MAC address as the username, and
   subscribes to `/appliance/<uuid>/subscribe`. The broker log is a more
   reliable confirmation than the LED.
5. For a full round-trip test — publish a signed request and read the
   answer — follow
   [Verify MQTT](TESTED_DEVICES.md#4-verify-mqtt). That is the same
   procedure used for device test reports.

The LED stops alternating and settles once the device is connected. The
exact colour and blink pattern vary by model, so treat the broker log as
the authoritative check.

## 5. Use the device

The device is now configured to use your broker. The credentials and
topics printed by `info` are what an MQTT client or home-automation
integration needs; the [library README](packages/lib/README.md#mqtt-configuration)
documents the topic layout and how the password is derived.

For Home Assistant, either:

- add the broker to the MQTT integration and create entities from the
  device's topics, or
- use the [Meross LAN](https://github.com/krahabb/meross_lan) custom
  integration, which supports local MQTT and direct HTTP access.

Both approaches use the same credentials. The device does not publish
Home Assistant MQTT discovery messages, so the entities are added by
hand or by the integration.

## Reconfiguring an existing device

A device that is already on your network can be moved to a different
broker, or to a different Wi-Fi network, without putting it back into
setup mode. This is also the second half of the
[HomeKit](TESTED_DEVICES.md#homekit-devices) and
[Matter](TESTED_DEVICES.md#matter-devices) route: pair the device with
its platform first, then reconfigure it here if the Meross API is
available.

1. Check that the API is reachable:

   ```bash
   npx meross info -a 192.168.1.50
   ```

   If this times out, the device does not expose the Meross API on the
   LAN and this tool cannot change its broker. Use the platform's own
   integration, or see the [HomeKit](TESTED_DEVICES.md#homekit-devices)
   and [Matter](TESTED_DEVICES.md#matter-devices) sections. If it fails
   with a sign error, the device uses a different shared key; pass the
   same `-k <current-key>` to `info` and `setup`, and see
   [Troubleshooting](README.md#troubleshooting).

2. Point the device at the new broker:

   ```bash
   npx meross setup -a 192.168.1.50 \
     --mqtt mqtts://192.168.1.10:1883
   ```

   Without any `--wifi-*` options, `setup` keeps the current Wi-Fi
   settings and only writes the MQTT gateway and credentials. It also
   writes the shared key, so pass `-k <current-key>` if the device does
   not use the default `meross` (for a v1.x device, `-k ''`).

3. Confirm the change:

   ```bash
   npx meross info -a 192.168.1.50
   ```

   `Current MQTT broker` should show the new host and port. Confirm the
   broker connection as in [step 4](#4-verify-the-connection).

To change only the signing key, use `npx meross key` (see
[Key](README.md#key)). To move the device to a different Wi-Fi network,
add the `--wifi-*` options from
[step 2](#2-read-the-devices-wi-fi-scan) to the `setup` command, or put
the device back into setup mode and follow
[steps 1-4](#1-put-the-device-into-setup-mode).

If the device rejects the change, for example with a sign error or by
dropping back to pairing mode, put it back into setup mode and repeat
[step 3](#3-configure-wi-fi-and-the-mqtt-broker).

## Troubleshooting

**`Unable to connect to device` at `10.10.10.1`.** Your computer is not
on the device's access point. Join `Meross_*`, confirm you have a
`10.10.10.x` address, and turn off VPNs and VM network adapters.

**`Meross_*` is not in the Wi-Fi menu.** The device is not in setup
mode, or it hides the access point (some HomeKit models). Hold the
button until the LED alternates amber and green, then join the network
by name.

**Your SSID is not in the scan.** The device joins only 2.4 GHz
networks, so a 5 GHz-only SSID will not appear. Check that the network is
in range and not hidden; unhide it temporarily for pairing.

**The device never rejoins, or returns to pairing mode.** The Wi-Fi
credentials or security settings do not match. Recheck the password and
SSID, add the four scan values, avoid WPA3-only or band-steering SSIDs,
and check MAC filtering on the router.

**`5001 sign error`, or the device drops back to pairing mode.** The
shared key does not match, usually because the device was first
configured by v1.x. See
[Devices configured with v1.x](README.md#devices-configured-with-v1x)
and pass `-k ''`.

**The device is on the LAN but the broker shows no client.** The device
is reaching a plain MQTT listener, the wrong port, a rejected
certificate, or a firewall. Confirm TLS on the configured port, check
the broker log for TLS or certificate errors, and allow the device's
subnet through the firewall.

**`info` works on the setup AP but not on the LAN.** The device is on
another subnet or VLAN, or its DHCP address changed. Find its current
lease, and put the computer and device on the same network.

**`npx meross` runs an old version.** A cached or pinned version is
being used. Run `npx meross@latest`.

The broker log is the best diagnostic. `TLS to non-TLS listener` or a
plaintext-handshake error means the port is not a TLS listener. No log
entry at all means the device never reached the broker: check Wi-Fi,
DHCP, routing and firewall before changing the certificate.

For shared-key errors and devices configured with v1.x, see the
[Troubleshooting section in the main README](README.md#troubleshooting).

## Related documentation

- [README.md](README.md) — command reference, broker requirements, v1.x
  troubleshooting.
- [TESTED_DEVICES.md](TESTED_DEVICES.md) — verified models and firmware,
  the [HomeKit](TESTED_DEVICES.md#homekit-devices) and
  [Matter](TESTED_DEVICES.md#matter-devices) checks, the
  [MQTT round-trip](TESTED_DEVICES.md#4-verify-mqtt), and device reports.
- [packages/lib/README.md](packages/lib/README.md#mqtt-configuration) —
  MQTT topics, device credentials and the programmatic API.

# Meross CLI

CLI for configuring Meross devices to use a local MQTT broker.

## Installation

```bash
npm install -g meross
```

Or run it without installing:

```bash
npx meross --help
```

See the [main README](https://github.com/bytespider/meross#readme) for the
full option lists,
[PAIRING.md](https://github.com/bytespider/meross/blob/main/PAIRING.md)
for the pairing procedure, and
[Local MQTT](https://github.com/bytespider/meross#local-mqtt) for the TLS
requirement.

## Commands

### Info

Inspect a device on its setup AP (`10.10.10.1`) or on the LAN:

```bash
npx meross info -a 10.10.10.1 --with-ability --with-wifi
```

`--with-wifi` lists nearby networks with the `encryption`, `cipher`,
`channel` and BSSID values needed by `setup`.

### Setup

Pairing is covered step by step in
[PAIRING.md](https://github.com/bytespider/meross/blob/main/PAIRING.md),
including the Wi-Fi scan values and the TLS broker requirement. The
command is:

```bash
npx meross setup -a 10.10.10.1 \
  --wifi-ssid '<2.4GHz SSID>' --wifi-pass '<password>' \
  --mqtt mqtts://192.168.1.10:1883
```

The CLI handles ECDH and the `Wifi`/`WifiX` message variants
automatically.

### Key

Change the device signing key after pairing. The command signs with the
current key and writes the new key via `Appliance.Config.Key`; the current
MQTT gateway is reused unless `--mqtt` is supplied.

```bash
npx meross key -a <device-ip> -k '' --new-key meross
```

Update every integration and MQTT client that uses the device to the new
key. Use `--mqtt <host:port>` when the device has no current gateway.

### Diagnose

Capture the raw HTTP exchange and optionally write a submission-ready
Markdown report:

```bash
npx meross diagnose -a 10.10.10.1 \
  -o device-capture.txt --report device-report.md
```

The report contains the parsed device details, capture summary, raw
capture, and a ready-to-run `gh issue create` command.

### Sign

Generate a signed MQTT request for the
[round-trip verification](https://github.com/bytespider/meross/blob/main/TESTED_DEVICES.md#4-verify-mqtt):

```bash
npx meross sign --method GET --namespace Appliance.System.All \
  --from lab/response > request.json
```

### Device reports

The
[verification procedure](https://github.com/bytespider/meross/blob/main/TESTED_DEVICES.md#verification-procedure)
is npx-first and needs no repository checkout. Use `diagnose --report`
to generate a report, then attach it to a Device test report issue or run
the printed `gh issue create` command. `gh issue create` has no dry-run;
review the report (or use `--web`) before submitting.

## Troubleshooting

- The CLI prints plain text when stdout is not a TTY; `-q` suppresses
  progress lines.
- Set `LOG_LEVEL=debug` for verbose library logs.
- If the device was first configured with v1.x, its shared key is empty
  while the 2.x CLI defaults to `meross`; pass `-k ''` to `info`, `setup`
  and `sign`. Use the documented `--mqtt` option and a `mqtts://` TLS URL.
  See the [main README troubleshooting section](https://github.com/bytespider/meross#troubleshooting).
- Some HomeKit devices hide their setup AP; join it by name if it does
  not appear in the Wi-Fi menu.

## Reporting issues

Report device results and bugs on the
[GitHub Issues page](https://github.com/bytespider/meross/issues). Attach
`device-report.md` from `diagnose --report`; it includes the device and
capture details.

Redact UUIDs, MAC addresses, SSIDs and passwords if you do not want them
public.

## License

ISC

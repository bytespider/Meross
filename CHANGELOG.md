# Changelog

## 2.1.1

- Add `meross key` to reconfigure a device's signing key after pairing.
  The command signs with the current key and writes the new key through
  `Appliance.Config.Key`; it reuses the current MQTT gateway unless
  `--mqtt` is supplied.

## 2.1.0

- Fix HTTP handling for devices that return non-conformant responses by
  moving the transport to `node:http`/`node:https`; raise the default
  timeout to 30 seconds.
- Add `meross diagnose` for raw HTTP captures and `meross sign` for
  signed MQTT requests.
- Add `diagnose --report` to generate a Markdown device report with
  parsed device details, the raw capture, and a `gh issue create`
  command.
- Make CLI output work in non-TTY shells; tables fall back to plain text.
- Removed the legacy `node-fetch`/`form-data` dependency chain; 2.1.0
  no longer depends on `form-data` (addresses the CRLF-injection advisory).
  Users on 2.0.2 should upgrade.
- Update the device-testing documentation and issue template;
  verification is npx-first.

# Changelog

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
- Update the device-testing documentation and issue template;
  verification is npx-first.

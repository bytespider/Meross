---
name: Device test report
about: Report a Meross device/firmware combination tested with this tool
title: "[Device] "
---

<!--
Fastest path:

  npx meross@latest diagnose -a 10.10.10.1 -o device-capture.txt --report device-report.md

Attach device-report.md, or run the gh command printed in it. The report
contains the device details and the raw HTTP capture. Redact UUIDs, MACs,
SSIDs and passwords if you do not want them public.
-->

## Report

Attach `device-report.md`, or paste it below.

## What failed

Describe the exact stage that failed and any error text, including
whether a pairing-session reset or power cycle was needed.

## Additional context

<!-- Broker version/TLS setup, Wi-Fi security, HomeKit details, anything else. -->

## Consent

- [ ] This report may be summarised in `TESTED_DEVICES.md`.

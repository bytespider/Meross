export type ParsedHttpResponse = {
  statusLine: string | null;
  body: string;
  json: unknown;
};

export type DeviceReportInput = {
  rawCapture: string;
  response: Buffer;
  ip: string;
  port: number;
  cliVersion: string;
  capturePath?: string;
  reportPath: string;
};

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject | null {
  return typeof value === 'object' && value !== null
    ? (value as JsonObject)
    : null;
}

function stringValue(
  object: JsonObject | null,
  key: string,
): string | undefined {
  const value = object?.[key];
  return typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
    ? String(value)
    : undefined;
}

function extractDeviceInfo(json: unknown): {
  model?: string;
  subType?: string;
  hardware?: string;
  firmware?: string;
  chipSet?: string;
  uuid?: string;
  macAddress?: string;
  homekitVersion?: string;
  encrypt?: string;
} | null {
  const payload = asObject(asObject(json)?.payload);
  const system = asObject(asObject(payload?.all)?.system);
  if (!system) {
    return null;
  }

  const hardware = asObject(system.hardware);
  const firmware = asObject(system.firmware);

  return {
    model: stringValue(hardware, 'type'),
    subType: stringValue(hardware, 'subType'),
    hardware: stringValue(hardware, 'version'),
    firmware: stringValue(firmware, 'version'),
    chipSet: stringValue(hardware, 'chipType'),
    uuid: stringValue(hardware, 'uuid'),
    macAddress: stringValue(hardware, 'macAddress'),
    homekitVersion: stringValue(firmware, 'homekitVersion'),
    encrypt: stringValue(firmware, 'encrypt'),
  };
}

function escapeCell(value: string | undefined): string {
  return (value ?? '—').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

export function parseHttpResponse(response: Buffer): ParsedHttpResponse {
  const text = response.toString('utf8');
  const crlfIndex = text.indexOf('\r\n\r\n');
  const lfIndex = text.indexOf('\n\n');
  const index = crlfIndex >= 0 ? crlfIndex : lfIndex;

  if (index < 0) {
    return { statusLine: null, body: '', json: null };
  }

  const separatorLength = crlfIndex >= 0 ? 4 : 2;
  const headerText = text.slice(0, index);
  const body = text.slice(index + separatorLength);
  const statusLine = headerText.split(/\r?\n/)[0]?.trim() || null;

  let json: unknown = null;
  if (body.trim()) {
    try {
      json = JSON.parse(body);
    } catch {
      json = null;
    }
  }

  return { statusLine, body, json };
}

export function buildDeviceReport(input: DeviceReportInput): string {
  const parsed = parseHttpResponse(input.response);
  const device = extractDeviceInfo(parsed.json);

  const model = device?.model ?? 'unknown';
  const firmware = device?.firmware ?? 'unknown';
  const title = `[Device] ${model} ${firmware}`.replace(/"/g, "'");
  const capturePath = input.capturePath ?? 'not written';

  const rows: Array<[string, string | undefined]> = [
    ['Model', device?.model],
    ['Hardware', device?.hardware],
    ['Firmware', device?.firmware],
    ['Chipset', device?.chipSet],
    ['Sub type', device?.subType],
    ['UUID', device?.uuid],
    ['MAC', device?.macAddress],
    ['HomeKit version', device?.homekitVersion],
    ['Encrypt', device?.encrypt],
  ];

  const table = rows
    .map(([label, value]) => `| ${label} | ${escapeCell(value)} |`)
    .join('\n');

  const ghCommand = `gh issue create --repo bytespider/meross --title "${title}" --body-file "${input.reportPath}"`;
  const issueUrl = `https://github.com/bytespider/meross/issues/new?template=device-test.md&title=${encodeURIComponent(title)}`;

  return [
    '# Meross device report',
    '',
    `Generated: ${new Date().toISOString()}`,
    `CLI: meross ${input.cliVersion}`,
    `Node: ${process.version}`,
    `OS: ${process.platform} ${process.arch}`,
    `Endpoint: http://${input.ip}:${input.port}/config`,
    '',
    '## Device',
    '',
    '| Field | Value |',
    '| --- | --- |',
    table,
    '',
    '## Capture',
    '',
    `- Status: ${parsed.statusLine ?? 'no response'}`,
    `- Response bytes: ${input.response.length}`,
    `- Raw capture file: \`${capturePath}\``,
    '',
    '## What failed',
    '',
    '<!-- Describe the stage that failed and any error text. -->',
    '',
    '## Stages',
    '',
    '- [ ] HTTP `Appliance.System.All`',
    '- [ ] HTTP `Appliance.System.Ability`',
    '- [ ] HTTP `Appliance.Config.WifiList`',
    '- [ ] HTTP `SET` (for example `Appliance.System.Time`)',
    '- [ ] ECDH key exchange (if advertised)',
    '- [ ] Wi-Fi pairing (left the setup AP)',
    '- [ ] MQTT TLS connection',
    '- [ ] MQTT signed command answered on the `from` topic',
    '',
    '## Raw capture',
    '',
    '<details>',
    '<summary>Request and response</summary>',
    '',
    '````text',
    input.rawCapture,
    '````',
    '</details>',
    '',
    '## Submitting',
    '',
    'The report includes the raw capture, so this command creates a complete issue:',
    '',
    '```bash',
    ghCommand,
    '```',
    '',
    `If \`gh\` is not installed, open ${issueUrl} and attach this report.`,
    '',
  ].join('\n');
}

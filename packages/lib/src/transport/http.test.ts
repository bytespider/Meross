import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';

import { HTTPTransport, httpRequest } from './http.js';
import Encryption from '../encryption.js';
import base64 from '../utils/base64.js';

const message = { test: 'message' };

type RawHandler = (socket: net.Socket, request: Buffer) => void;

async function withRawServer(
  handler: RawHandler,
  fn: (url: string) => Promise<void>,
) {
  const server = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);

    const onData = (chunk: Buffer) => {
      buffer = Buffer.concat([buffer, chunk]);

      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) {
        return;
      }

      const headerText = buffer.subarray(0, headerEnd).toString('latin1');
      const match = /content-length:\s*(\d+)/i.exec(headerText);
      const contentLength = match ? Number(match[1]) : 0;
      const requestLength = headerEnd + 4 + contentLength;
      if (buffer.length < requestLength) {
        return;
      }

      socket.off('data', onData);
      handler(socket, buffer.subarray(0, requestLength));
    };

    socket.on('data', onData);
    socket.on('error', () => {});
  });

  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', resolve),
  );
  const { port } = server.address() as AddressInfo;

  try {
    await fn(`http://127.0.0.1:${port}/config`);
  } finally {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

function parseRequest(request: Buffer) {
  const headerEnd = request.indexOf('\r\n\r\n');
  const lines = request.subarray(0, headerEnd).toString('latin1').split('\r\n');
  const [requestLine, ...headerLines] = lines;
  const headers: Record<string, string> = {};

  for (const line of headerLines) {
    const separator = line.indexOf(':');
    if (separator === -1) continue;
    headers[line.slice(0, separator).trim().toLowerCase()] = line
      .slice(separator + 1)
      .trim();
  }

  return {
    requestLine,
    headers,
    body: request.subarray(headerEnd + 4).toString('utf-8'),
  };
}

function respond(
  socket: net.Socket,
  statusLine: string,
  headers: string[],
  body?: string,
  lineEnding = '\r\n',
) {
  const response =
    `${statusLine}${lineEnding}` +
    headers.map((header) => `${header}${lineEnding}`).join('') +
    lineEnding +
    (body ?? '');

  socket.end(response);
}

test('HTTPTransport sends a JSON POST and parses a conformant response', async () => {
  let request: ReturnType<typeof parseRequest> | undefined;

  await withRawServer(
    (socket, raw) => {
      request = parseRequest(raw);
      const body = JSON.stringify({ success: true });
      respond(
        socket,
        'HTTP/1.1 200 OK',
        [
          'Content-Type: application/json',
          `Content-Length: ${Buffer.byteLength(body)}`,
        ],
        body,
      );
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      const response = await transport['_send']({ message });

      assert.deepEqual(response, { success: true });
    },
  );

  assert.ok(request);
  assert.equal(request.requestLine, 'POST /config HTTP/1.1');
  assert.equal(
    request.headers['content-type'],
    'application/json; charset=utf-8',
  );
  assert.equal(request.headers['accept'], 'application/json');
  assert.equal(
    request.headers['content-length'],
    `${Buffer.byteLength(JSON.stringify(message))}`,
  );
  assert.deepEqual(JSON.parse(request.body), message);
});

test('HTTPTransport parses the malformed response captured from an MSS310', async () => {
  // Byte-for-byte shape of the response from a Meross MSS310 in pairing mode:
  // status line terminated by a bare LF, one header terminated by CRLF, then
  // a CRLF blank line, a body with no Content-Length, and a final LF.
  const payload = {
    header: {
      messageId: 'abc123',
      namespace: 'Appliance.System.All',
      method: 'GETACK',
      payloadVersion: 1,
      from: '/appliance/00000000000000000000000000000000/publish',
      timestamp: 1224,
      timestampMs: 331,
      sign: '98f7e5d54d26f36b6991b7af8769df2b',
    },
    payload: {
      all: {
        system: {
          hardware: { type: 'mss310', uuid: '00000000000000000000000000000000' },
        },
      },
    },
  };

  const deviceResponse =
    'HTTP/1.1 200 OK\n' +
    'Content-Type: application/json\r\n' +
    '\r\n' +
    JSON.stringify(payload) +
    '\n';

  await withRawServer(
    (socket) => {
      socket.end(deviceResponse);
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      const response = await transport['_send']({ message });

      assert.deepEqual(response, payload);
    },
  );
});

test('HTTPTransport parses a bare-LF response with Content-Length', async () => {
  const body = JSON.stringify({ success: true });
  const response =
    'HTTP/1.1 200 OK\n' +
    'Content-Type: application/json\n' +
    `Content-Length: ${Buffer.byteLength(body)}\n` +
    '\n' +
    body;

  await withRawServer(
    (socket) => {
      socket.end(response);
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      assert.deepEqual(await transport['_send']({ message }), {
        success: true,
      });
    },
  );
});

test('HTTPTransport buffers a response that arrives in several chunks', async () => {
  const body = JSON.stringify({ success: true });
  const response =
    'HTTP/1.1 200 OK\n' +
    'Content-Type: application/json\n' +
    `Content-Length: ${Buffer.byteLength(body)}\n` +
    '\n' +
    body;

  await withRawServer(
    (socket) => {
      const midpoint = Math.floor(response.length / 2);
      socket.write(response.slice(0, midpoint));
      setTimeout(() => socket.end(response.slice(midpoint)), 20);
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      assert.deepEqual(await transport['_send']({ message }), {
        success: true,
      });
    },
  );
});

test('HTTPTransport decodes a chunked response', async () => {
  await withRawServer(
    (socket) => {
      socket.end(
        'HTTP/1.1 200 OK\r\n' +
          'Content-Type: application/json\r\n' +
          'Transfer-Encoding: chunked\r\n' +
          '\r\n' +
          '5\r\n{"suc\r\n' +
          'b\r\ncess":true}\r\n' +
          '0\r\n' +
          '\r\n',
      );
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      assert.deepEqual(await transport['_send']({ message }), {
        success: true,
      });
    },
  );
});

test('HTTPTransport should handle an HTTP error response', async () => {
  await withRawServer(
    (socket) => {
      respond(socket, 'HTTP/1.1 500 Internal Server Error', [
        'Content-Length: 0',
      ]);
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      await assert.rejects(
        async () => {
          await transport['_send']({ message });
        },
        { message: 'HTTP error! status: 500' },
      );
    },
  );
});

test('HTTPTransport should reject an empty response body', async () => {
  await withRawServer(
    (socket) => {
      respond(socket, 'HTTP/1.1 200 OK', ['Content-Length: 0']);
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      await assert.rejects(
        async () => {
          await transport['_send']({ message });
        },
        { message: /Empty response body/ },
      );
    },
  );
});

test('HTTPTransport should throw an error for server error messages', async () => {
  const body = JSON.stringify({ error: 'Server error' });

  await withRawServer(
    (socket) => {
      respond(
        socket,
        'HTTP/1.1 200 OK',
        [
          'Content-Type: application/json',
          `Content-Length: ${Buffer.byteLength(body)}`,
        ],
        body,
      );
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      await assert.rejects(
        async () => {
          await transport['_send']({ message });
        },
        { message: 'Error from server: Server error' },
      );
    },
  );
});

test('HTTPTransport encrypts the request and decrypts the response', async () => {
  const key = randomBytes(32);
  const responsePayload = { payload: { togglex: { onoff: 1 } } };
  const encryptedResponse = base64.encode(
    await Encryption.encrypt(
      Buffer.from(JSON.stringify(responsePayload), 'utf-8'),
      key,
    ),
  );

  let request: ReturnType<typeof parseRequest> | undefined;

  await withRawServer(
    (socket, raw) => {
      request = parseRequest(raw);
      respond(
        socket,
        'HTTP/1.1 200 OK',
        [
          'Content-Type: text/plain; charset=utf-8',
          `Content-Length: ${Buffer.byteLength(encryptedResponse)}`,
        ],
        encryptedResponse,
      );
    },
    async (url) => {
      const transport = new HTTPTransport({ url });
      const response = await transport['_send']({ message, encryptionKey: key });

      assert.deepEqual(response, responsePayload);
    },
  );

  assert.ok(request);
  assert.equal(request.headers['content-type'], 'text/plain; charset=utf-8');
  const decryptedRequest = await Encryption.decrypt(
    base64.decode(request.body),
    key,
  );
  assert.deepEqual(JSON.parse(decryptedRequest.toString('utf-8')), message);
});

test('httpRequest times out when the device never responds', async () => {
  await withRawServer(
    (socket) => {
      // Accept the request and stay silent.
      socket.on('data', () => {});
    },
    async (url) => {
      await assert.rejects(
        async () => {
          await httpRequest(
            url,
            { method: 'POST', headers: {}, body: '{}' },
            100,
          );
        },
        { message: /timed out after 100ms/ },
      );
    },
  );
});

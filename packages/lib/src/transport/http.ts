import * as http from 'node:http';
import * as https from 'node:https';
import { Buffer } from 'node:buffer';
import Encryption from '../encryption.js';
import {
  type TransportOptions,
  Transport,
  TransportSendOptions,
} from './transport.js';
import base64 from '../utils/base64.js';
import logger from '../utils/logger.js';

export type HTTPTransportOptions = TransportOptions & {
  url: string;
  /**
   * Allow self-signed certificates. Only applies to `https:` URLs.
   * Defaults to `true`.
   */
  rejectUnauthorized?: boolean;
};

export type HTTPRequestInit = {
  method: string;
  headers: Record<string, string>;
  body?: string;
};

export type HTTPResponse = {
  status: number;
  statusText: string;
  headers: http.IncomingHttpHeaders;
  body: string;
};

const httpLogger = logger.child({
  name: 'http',
});

/**
 * Perform a single HTTP(S) request and buffer the response body.
 *
 * Meross devices (at least the older firmware revisions) do not speak
 * conformant HTTP/1.1. They terminate the status line with a bare `\n`,
 * mix `\n` and `\r\n` within the same response, and omit `Content-Length`,
 * delimiting the body by closing the connection instead:
 *
 *   HTTP/1.1 200 OK\n
 *   Content-Type: application/json\r\n
 *   \r\n
 *   {"header": ...}\n
 *
 * llhttp rejects that in its default (strict) mode, which is why
 * `fetch()`/undici and node-fetch both fail with
 * `Parse Error: Missing expected CR after response line`.
 *
 * `insecureHTTPParser` is the escape hatch Node provides for exactly this
 * situation. It is a per-request option (the `--insecure-http-parser` CLI
 * flag does not affect `fetch()`), so the transport uses `node:http`
 * directly instead of `fetch()`.
 *
 * We deliberately use a fresh, non-pooled connection for every request
 * (`agent: false`) because the devices close the socket to delimit the
 * response body.
 */
export function httpRequest(
  url: string,
  init: HTTPRequestInit,
  timeout: number,
  options: { rejectUnauthorized?: boolean } = {},
): Promise<HTTPResponse> {
  return new Promise<HTTPResponse>((resolve, reject) => {
    const target = new URL(url);
    const isHttps = target.protocol === 'https:';
    const client = isHttps ? https : http;

    const headers: Record<string, string> = { ...init.headers };
    const hasContentLength = Object.keys(headers).some(
      (name) => name.toLowerCase() === 'content-length',
    );
    if (init.body !== undefined && !hasContentLength) {
      headers['Content-Length'] = `${Buffer.byteLength(init.body)}`;
    }

    const requestOptions: https.RequestOptions = {
      method: init.method,
      headers,
      agent: false,
      timeout,
      insecureHTTPParser: true,
      ...(isHttps
        ? { rejectUnauthorized: options.rejectUnauthorized ?? true }
        : {}),
    };

    const request = client.request(target, requestOptions, (response) => {
      const chunks: Buffer[] = [];

      response.on('data', (chunk: Buffer) => {
        chunks.push(chunk);
      });

      response.on('end', () => {
        resolve({
          status: response.statusCode ?? 0,
          statusText: response.statusMessage ?? '',
          headers: response.headers,
          body: Buffer.concat(chunks).toString('utf-8'),
        });
      });

      response.on('error', reject);
    });

    request.on('timeout', () => {
      request.destroy(
        new Error(`HTTP request timed out after ${timeout}ms`),
      );
    });

    request.on('error', reject);

    request.end(init.body);
  });
}

export class HTTPTransport extends Transport {
  private url: string;
  private rejectUnauthorized: boolean;

  constructor(options: HTTPTransportOptions) {
    super(options);
    this.url = options.url;
    this.id = `${this.url}`;
    this.rejectUnauthorized = options.rejectUnauthorized ?? true;

    httpLogger.debug(`HTTPTransport initialized with URL: ${this.url}`);
  }

  protected async _send(
    options: TransportSendOptions,
  ): Promise<Record<string, any>> {
    const { message, encryptionKey } = options;

    const requestLogger = logger.child({
      name: 'request',
      requestId: message.header?.messageId,
    });

    let body = JSON.stringify(message);
    let headers: Record<string, string> = {
      'Content-Type': 'application/json; charset=utf-8',
      Accept: 'application/json',
    };

    // Encrypt the message if encryptionKey is provided
    if (encryptionKey) {
      const data = Buffer.from(body, 'utf-8');

      const encryptedData = await Encryption.encrypt(data, encryptionKey);
      body = base64.encode(encryptedData);

      headers = {
        'Content-Type': 'text/plain; charset=utf-8',
        Accept: 'text/plain',
      };
    }

    requestLogger.http(
      `POST ${this.url} ${JSON.stringify(headers)} ${body}`,
      {
        request: { method: 'POST', url: this.url, headers, body },
      },
    );

    const response = await httpRequest(
      this.url,
      { method: 'POST', headers, body },
      this.timeout,
      { rejectUnauthorized: this.rejectUnauthorized },
    ).catch((error: Error) => {
      throw new Error(
        `Request to ${this.url} failed: ${error.message}`,
        { cause: error },
      );
    });

    requestLogger.http(
      `${response.status} ${response.statusText} ${JSON.stringify(
        response.headers,
      )} ${response.body}`,
      {
        response,
      },
    );

    if (response.status < 200 || response.status >= 300) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    let responseBody: string;

    // Decrypt the response if encryptionKey is provided
    if (encryptionKey) {
      const data = base64.decode(response.body);
      const decryptedData = await Encryption.decrypt(data, encryptionKey);
      responseBody = decryptedData.toString('utf-8');
    } else {
      responseBody = response.body;
    }

    if (!responseBody.trim()) {
      throw new Error(
        `Empty response body from ${this.url}. The device may have left pairing mode.`,
      );
    }

    let responseMessage;
    try {
      responseMessage = JSON.parse(responseBody);
    } catch (error) {
      throw new Error(
        `Unable to parse response from ${this.url}: ${
          (error as Error).message
        }. Body: ${responseBody.slice(0, 200)}`,
        { cause: error },
      );
    }

    if (responseMessage.error) {
      throw new Error(`Error from server: ${responseMessage.error}`);
    }
    return responseMessage;
  }
}

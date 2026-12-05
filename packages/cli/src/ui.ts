import TerminalKit from 'terminal-kit';

const { terminal } = TerminalKit;

/**
 * True when the process has a terminal attached. The CLI must still work
 * when output is piped or captured by a CI/agent shell.
 */
export const isTTY = Boolean(process.stdout.isTTY);

const ensureNewline = (text: string): string =>
  text.endsWith('\n') ? text : `${text}\n`;

export function writeError(text: string): void {
  if (isTTY) {
    terminal.red(text);
  } else {
    process.stderr.write(ensureNewline(text));
  }
}

export function writeSuccess(text: string): void {
  if (isTTY) {
    terminal.green(text);
  } else {
    process.stdout.write(ensureNewline(text));
  }
}

export function writeWarning(text: string): void {
  if (isTTY) {
    terminal.yellow(text);
  } else {
    process.stdout.write(ensureNewline(text));
  }
}

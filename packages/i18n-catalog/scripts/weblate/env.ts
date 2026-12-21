export const DEFAULT_WEBLATE_URL = 'https://hosted.weblate.org';
export const DEFAULT_WEBLATE_PROJECT = 'podverse';

export type WeblateConnection = {
  url: string;
  project: string;
};

export type WeblateConfig = WeblateConnection & {
  token: string;
};

export type WeblateEnvOptions = {
  env?: NodeJS.ProcessEnv;
  promptToken?: () => Promise<string>;
  stdinIsTTY?: boolean;
};

function readEnv(env: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = env[name];
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

export function resolveWeblateConnection(options: WeblateEnvOptions = {}): WeblateConnection {
  const env = options.env ?? process.env;
  return {
    url: readEnv(env, 'WEBLATE_URL') ?? DEFAULT_WEBLATE_URL,
    project: readEnv(env, 'WEBLATE_PROJECT') ?? DEFAULT_WEBLATE_PROJECT,
  };
}

export function redactSecret(text: string, secret: string): string {
  if (secret === '') {
    return text;
  }
  return text.split(secret).join('[redacted]');
}

export async function promptHiddenToken(
  stdin: NodeJS.ReadStream = process.stdin,
  stderr: NodeJS.WriteStream = process.stderr
): Promise<string> {
  if (stdin.isTTY !== true) {
    throw new Error('WEBLATE_API_TOKEN is unset');
  }

  stderr.write('Weblate API token: ');
  const wasRaw = stdin.isRaw;
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding('utf8');

  return await new Promise((resolve, reject) => {
    let value = '';

    const cleanup = (): void => {
      stdin.off('data', onData);
      if (stdin.isTTY === true) {
        stdin.setRawMode(wasRaw);
      }
      stdin.pause();
    };

    const onData = (chunk: string): void => {
      for (const char of chunk) {
        if (char === '\n' || char === '\r' || char === '\u0004') {
          cleanup();
          stderr.write('\n');
          resolve(value);
          return;
        }
        if (char === '\u0003') {
          cleanup();
          stderr.write('\n');
          reject(new Error('Token prompt cancelled'));
          return;
        }
        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
          continue;
        }
        value += char;
      }
    };

    stdin.on('data', onData);
  });
}

export async function resolveWeblateConfig(
  options: WeblateEnvOptions = {}
): Promise<WeblateConfig> {
  const env = options.env ?? process.env;
  const connection = resolveWeblateConnection(options);
  const envToken = readEnv(env, 'WEBLATE_API_TOKEN');
  if (envToken !== undefined) {
    return { ...connection, token: envToken };
  }

  const stdinIsTTY = options.stdinIsTTY ?? process.stdin.isTTY === true;
  if (!stdinIsTTY) {
    throw new Error('WEBLATE_API_TOKEN is unset');
  }

  const promptToken = options.promptToken ?? promptHiddenToken;
  const prompted = (await promptToken()).trim();
  if (prompted === '') {
    throw new Error('WEBLATE_API_TOKEN is unset');
  }
  return { ...connection, token: prompted };
}

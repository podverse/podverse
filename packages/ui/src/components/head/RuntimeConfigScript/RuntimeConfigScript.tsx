'use client';

const serializeRuntimeConfig = (runtimeConfig: unknown): string => {
  return JSON.stringify(runtimeConfig).replace(/</g, '\\u003c');
};

export type RuntimeConfigScriptProps = {
  runtimeConfig: unknown;
  globalThisProperty: string;
};

/**
 * Server HTML uses `text/javascript` so the browser assigns the config while parsing head.
 * The client render uses `text/plain` so React does not try to execute the script again.
 */
export function RuntimeConfigScript({
  runtimeConfig,
  globalThisProperty,
}: RuntimeConfigScriptProps) {
  const script = `globalThis[${JSON.stringify(globalThisProperty)}] = ${serializeRuntimeConfig(runtimeConfig)};`;
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: script }}
    />
  );
}

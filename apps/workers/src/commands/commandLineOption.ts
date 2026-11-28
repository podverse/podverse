import type { CommandLineArgs } from '@workers/commands/index.js';

export function hasOption(args: CommandLineArgs, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(args, name);
}

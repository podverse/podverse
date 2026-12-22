export function parseArgs() {
  const args = process.argv.slice(2); // Skip the first two arguments (node and script path)
  const positional: string[] = [];
  const parsedArgs: { [key: string]: string | string[] } = { _: positional };
  let currentKey: string | null = null;

  args.forEach((arg) => {
    if (arg.startsWith('-')) {
      currentKey = arg.replace(/^-+/, ''); // Remove leading dashes
      parsedArgs[currentKey] = '';
    } else if (currentKey) {
      parsedArgs[currentKey] = arg;
      currentKey = null;
    } else {
      positional.push(arg); // Collect positional arguments
    }
  });

  return parsedArgs;
}

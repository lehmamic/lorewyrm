#!/usr/bin/env node
import { runCli } from './cli.ts';
import { commands, topics } from './commands.ts';

const { stdout, stderr, exitCode } = await runCli(process.argv.slice(2), commands, topics);
if (stdout) {
  console.log(stdout);
}
if (stderr) {
  console.error(stderr);
}
process.exitCode = exitCode;

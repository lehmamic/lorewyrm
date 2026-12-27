import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';

import type { Workflow } from '@lorewyrm/plugin-api';
import type { PreviewNewCharacter } from '@lorewyrm/plugin-preview/protocol';

import { displayPath } from '../read-json.ts';
import { type Flow, open, play, requireNoDialog, settle } from './flow-driver.ts';
import type { FlowLine } from './flow-script.ts';
import { launchBrowser } from './launch-browser.ts';
import { openPage, type PageSettings, type PictureLocale, type PreviewPage, type Width } from './preview-page.ts';
import { printable } from './printable.ts';

const newCharacter: PreviewNewCharacter = '_new';
const flowWidth: Width = 'wide';
const flowLocale: PictureLocale = 'en';

export type Play = PageSettings & {
  executable: string;
  file: string;
  lines: readonly FlowLine[];
  workflows: readonly Workflow[];
  character: string | undefined;
  // Missing without --screenshot, shots are then left out.
  shots?: { folder: string; widths: readonly Width[]; locales: readonly PictureLocale[] };
  output?: string;
};

function writeInto(file: string, content: string | Buffer, what: string): void {
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  } catch (error) {
    throw new Error(`${what} cannot be written to ${displayPath(file)} (${(error as Error).message}).`, {
      cause: error,
    });
  }
}

async function shoot(page: PreviewPage, flow: Flow, shots: NonNullable<Play['shots']>, name: string) {
  for (const width of shots.widths) {
    for (const locale of shots.locales) {
      await page.setWidth(width);
      await page.show({ language: locale, picture: true });
      await settle(flow);
      const file = `${name}-${width}-${locale}.png`;
      writeInto(join(shots.folder, file), await page.capture(file), 'The picture');
    }
  }
  await page.setWidth(flowWidth);
  await page.show({ language: flow.locale, picture: true });
  await settle(flow);
}

async function failurePicture(page: PreviewPage, { file, shots }: Play): Promise<string> {
  const name = `${basename(file, extname(file))}-failed.png`;
  try {
    const path = join(shots?.folder ?? mkdtempSync(join(tmpdir(), 'lorewyrm-flow-')), name);
    writeInto(path, await page.capture(name), 'The picture');
    return `Picture: ${path}`;
  } catch (error) {
    return `There is no picture of the page: ${(error as Error).message}`;
  }
}

// Why: the address names the step also when it never became ready.
async function placeOf(page: PreviewPage): Promise<string> {
  const { workflow, step } = await page.place().catch(() => ({ workflow: null, step: null }));
  return workflow && step ? `Step ${printable(step, 80)} of ${printable(workflow, 80)}` : 'On the sheet';
}

async function run(page: PreviewPage, flow: Flow, input: Play): Promise<void> {
  let at = input.lines[0]!;
  let taken = 0;
  let leftOut = 0;
  try {
    await open(flow, at.command);
    for (const line of input.lines) {
      at = line;
      const { command } = line;
      if (command.op === 'shot') {
        if (input.shots) {
          await shoot(page, flow, input.shots, command.name);
          taken += input.shots.widths.length * input.shots.locales.length;
        } else {
          leftOut += 1;
        }
      } else if (command.op === 'locale') {
        flow.locale = command.locale;
        await page.show({ language: command.locale, picture: true });
        await settle(flow);
      } else {
        await play(flow, command);
        if (command.op !== 'confirm') {
          await settle(flow);
        }
      }
    }
    const [unused] = flow.agreed;
    if (unused) {
      throw new Error(`No line has asked about "${printable(unused.option, 80)}", remove the confirm line.`);
    }
    await requireNoDialog(flow);
    if (input.output) {
      const character = await page.output();
      writeInto(input.output, `${JSON.stringify(character, null, 2)}\n`, 'The character');
      console.log(`Character written to ${displayPath(input.output)}`);
    }
  } catch (error) {
    input.signal.throwIfAborted();
    throw new Error(
      [
        `${displayPath(input.file)}:${at.line}: ${printable(at.text, 200)}`,
        `  ${await placeOf(page)}`,
        `  ${printable((error as Error).message, 2000)}`,
        `  ${await failurePicture(page, input)}`,
      ].join('\n'),
      { cause: error },
    );
  }
  if (input.shots) {
    console.log(`${taken} pictures written to ${displayPath(input.shots.folder)}`);
  } else if (leftOut > 0) {
    console.log(`${leftOut} shot lines left out, pictures need --screenshot <folder>.`);
  }
  console.log(`The flow ran through, ${input.lines.length} lines.`);
}

export async function playFlow(input: Play): Promise<void> {
  const first = input.lines.find(({ command }) => command.op !== 'locale');
  if (first?.command.op !== 'create' && input.character === undefined) {
    throw new Error('There is no character: start the flow with create, or name one with --character <file>.');
  }
  const browser = launchBrowser(input.executable);
  let closing: Promise<void> | undefined;
  const close = () => (closing ??= browser.close());
  const stop = () => void close();
  input.signal.addEventListener('abort', stop);
  try {
    input.signal.throwIfAborted();
    const page = await openPage(browser, input, flowWidth);
    await run(
      page,
      {
        page,
        workflows: input.workflows,
        character: input.character ?? newCharacter,
        newCharacter,
        locale: flowLocale,
        agreed: [],
        report: null,
      },
      input,
    );
  } catch (error) {
    input.signal.throwIfAborted();
    throw error;
  } finally {
    input.signal.removeEventListener('abort', stop);
    await close();
  }
}

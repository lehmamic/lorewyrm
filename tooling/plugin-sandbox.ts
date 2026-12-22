import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

import ts from 'typescript';

import { networkApis } from '../src/packages/system-api/src/host/network-apis.ts';

const repositoryRoot = resolve(import.meta.dirname, '..');

const sandboxedFolders = [
  'src/packages/system-api/src',
  'src/packages/system-api/host',
  'src/packages/system-api/fixtures/plugins',
  'src/systems',
];

const ignoredFolders = new Set(['node_modules', 'dist', '__generated__']);

const forbiddenNames = new Set([...networkApis, 'sendBeacon']);

const globalObjects = new Set(['globalThis', 'self', 'window', 'global']);

export function sandboxedFiles(): string[] {
  return sandboxedFolders.flatMap((folder) => {
    const absolute = join(repositoryRoot, folder);
    if (!existsSync(absolute)) {
      throw new Error(`${folder} does not exist, update the folders in tooling/plugin-sandbox.ts.`);
    }
    return readdirSync(absolute, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.[cm]?[jt]sx?$/.test(file))
      .filter((file) => !file.split(sep).some((part) => ignoredFolders.has(part)))
      .map((file) => relative(repositoryRoot, join(absolute, file)));
  });
}

function withoutTypeSyntax(node: ts.Expression): ts.Expression {
  let expression = node;
  while (
    ts.isParenthesizedExpression(expression) ||
    ts.isAsExpression(expression) ||
    ts.isSatisfiesExpression(expression) ||
    ts.isTypeAssertionExpression(expression) ||
    ts.isNonNullExpression(expression)
  ) {
    expression = expression.expression;
  }
  return expression;
}

function isGlobalObject(node: ts.Expression): boolean {
  const expression = withoutTypeSyntax(node);
  if (ts.isIdentifier(expression)) {
    return globalObjects.has(expression.text);
  }
  if (ts.isPropertyAccessExpression(expression)) {
    return globalObjects.has(expression.name.text) && isGlobalObject(expression.expression);
  }
  return (
    ts.isElementAccessExpression(expression) &&
    ts.isStringLiteralLike(expression.argumentExpression) &&
    globalObjects.has(expression.argumentExpression.text) &&
    isGlobalObject(expression.expression)
  );
}

function textPropertyName(node: ts.BindingElement): string | undefined {
  const name = node.propertyName;
  const key = name && ts.isComputedPropertyName(name) ? name.expression : name;
  return key && ts.isStringLiteralLike(key) ? key.text : undefined;
}

function isPropertyName(node: ts.Identifier): boolean {
  const { parent } = node;
  if (ts.isPropertyAccessExpression(parent) && parent.name === node) {
    return !isGlobalObject(parent.expression);
  }
  return (
    (ts.isPropertyAssignment(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isMethodSignature(parent) ||
      ts.isPropertyDeclaration(parent)) &&
    parent.name === node
  );
}

export function networkUses(file: string, source: string): string[] {
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const uses: string[] = [];

  function report(node: ts.Node, name: string) {
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    uses.push(`${file}:${line + 1} uses ${name}`);
  }

  function visit(node: ts.Node) {
    if (ts.isIdentifier(node) && forbiddenNames.has(node.text) && !isPropertyName(node)) {
      report(node, node.text);
    } else if (ts.isPropertyAccessExpression(node) && node.name.text === 'sendBeacon') {
      report(node, 'sendBeacon');
    } else if (
      ts.isElementAccessExpression(node) &&
      ts.isStringLiteralLike(node.argumentExpression) &&
      forbiddenNames.has(node.argumentExpression.text)
    ) {
      report(node, node.argumentExpression.text);
    } else if (ts.isBindingElement(node) && forbiddenNames.has(textPropertyName(node) ?? '')) {
      report(node, textPropertyName(node)!);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      report(node, 'import()');
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return uses;
}

export function networkUsesInSandbox(): string[] {
  return sandboxedFiles().flatMap((file) => networkUses(file, readFileSync(join(repositoryRoot, file), 'utf8')));
}

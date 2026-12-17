// Resolves the app's "@/..." imports and extensionless paths for Node's built-in test runner,
// and stubs the one native module the roster libraries import.
import { existsSync } from 'node:fs';
import { dirname, resolve as resolvePath } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolvePath(dirname(fileURLToPath(import.meta.url)), '..');
const stubs = {
  '@react-native-async-storage/async-storage': resolvePath(root, 'tests/stubs/async-storage.mjs'),
};

function withExtension(base) {
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`]) {
    if (existsSync(candidate) && !candidate.endsWith('/')) {
      if (candidate === base && !/\.[cm]?[jt]sx?$/.test(base)) continue;
      return candidate;
    }
  }
  return null;
}

export async function resolve(specifier, context, next) {
  if (stubs[specifier]) {
    return { url: pathToFileURL(stubs[specifier]).href, shortCircuit: true };
  }
  let base = null;
  if (specifier.startsWith('@/')) {
    base = resolvePath(root, specifier.slice(2));
  } else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
    base = resolvePath(dirname(fileURLToPath(context.parentURL)), specifier);
  }
  if (base) {
    const file = withExtension(base);
    if (file) {
      const format = /\.tsx?$/.test(file) ? 'module-typescript' : undefined;
      return { url: pathToFileURL(file).href, format, shortCircuit: true };
    }
  }
  return next(specifier, context);
}

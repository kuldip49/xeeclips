const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--context-only')) {
  throw new Error('Usage: node prepare-xeestream-qa.cjs [--context-only]');
}

const root = path.resolve(__dirname, '../../..');
const scratch = path.join(root, '.cache');
fs.mkdirSync(scratch, { recursive: true });
const context = fs.mkdtempSync(path.join(scratch, 'clipkaro-qa-image-'));
const paths = ['package.json', 'package-lock.json', 'apps/backend', 'packages/shared'];
const excluded = new Set(['node_modules', 'dist', 'coverage', 'test-results', 'playwright-report']);
for (const relative of paths) {
  const destination = path.join(context, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(path.join(root, relative), destination, {
    recursive: true,
    filter(source) {
      const name = path.basename(source);
      return !name.startsWith('.') && !excluded.has(name) &&
        name !== 'schema.review.prisma' && !fs.lstatSync(source).isSymbolicLink();
    }
  });
}
// Build the checked-out revision with its own lockfile. The scratch context
// contains only backend source and shared code, so root secrets and QA media
// never go to Docker.
if (args.includes('--context-only')) {
  console.log(context);
} else {
  execFileSync('docker', ['build', '--file', path.join(context, 'apps/backend/Dockerfile'),
    '--tag', 'xeeclip-backend:clipkaro-isolated-qa', context], { stdio: 'inherit' });
}

// Makes the only two shared-file edits the customer module needs. Running this is your approval.
//   node server/src/modules/customer/integrate.mjs --check   show the edits, change nothing
//   node server/src/modules/customer/integrate.mjs           apply
//   node server/src/modules/customer/integrate.mjs --undo    revert
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../', import.meta.url);
const flags = process.argv.slice(2);
const unknown = flags.find((f) => !['--check', '--undo'].includes(f));
if (unknown) { console.error(`Unknown option ${unknown}`); process.exit(1); }
const undo = flags.includes('--undo');

const plan = {
  'server/src/app.js': [
    ["import adminRoutes from './modules/admin/admin.routes.js';",
      "import adminRoutes from './modules/admin/admin.routes.js';\nimport customerRoutes from './modules/customer/customer.routes.js';"],
    ["// app.use('/api/customer', customerRoutes);", "app.use('/api/customer', customerRoutes);"],
  ],
  'client/src/app/routes.jsx': [
    ["import { adminRoutes } from '../features/admin/adminRoutes.jsx';",
      "import { adminRoutes } from '../features/admin/adminRoutes.jsx';\nimport { customerRoutes } from '../features/customer/customerRoutes.jsx';"],
    ['<Route path="/" element={<Navigate to="/admin" replace />} />', '{customerRoutes}'],
  ],
};

const writes = [];
for (const [file, edits] of Object.entries(plan)) {
  const path = fileURLToPath(new URL(file, root));
  const original = readFileSync(path, 'utf8');
  const eol = original.includes('\r\n') ? '\r\n' : '\n';
  let text = original.replaceAll('\r\n', '\n');
  for (const [before, after] of edits) {
    const [from, to] = undo ? [after, before] : [before, after];
    // Applied means the new text starts a line, so a commented-out copy does not count.
    const applied = new RegExp(`^[ \\t]*${after.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm').test(text);
    if (applied !== undo) continue;
    if (!text.includes(from)) {
      console.error(`Stopped, nothing changed: ${file} no longer contains\n  ${from}\nAsk your integration lead to add it by hand.`);
      process.exit(1);
    }
    text = text.replace(from, () => to);
    console.log(`${file}\n  - ${from.replaceAll('\n', '\n    ')}\n  + ${to.replaceAll('\n', '\n    ')}`);
  }
  text = text.replaceAll('\n', eol);
  if (text !== original) writes.push([path, text]);
}

if (flags.includes('--check')) console.log('\nCheck only: no files were changed.');
else {
  writes.forEach(([path, text]) => writeFileSync(path, text));
  console.log(writes.length ? `\nDone: ${writes.length} file(s) updated.` : 'Nothing to do.');
}

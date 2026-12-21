// On Windows, VS Code may open the project as "c:\..." while Vitest resolves modules
// as "C:\...". Node then loads Vitest twice and every suite fails with "failed to find
// the current suite". Uppercasing the drive letter avoids that. Paths on macOS and
// Linux have no drive letter, so they stay unchanged.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = process.cwd().replace(/^[a-z]:/, (drive) => drive.toUpperCase());
const vitest = join(root, 'node_modules', 'vitest', 'vitest.mjs');

const result = spawnSync(process.execPath, [vitest, ...process.argv.slice(2)], {
  cwd: root,
  stdio: 'inherit',
});

process.exit(result.status ?? 1);

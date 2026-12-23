import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

if (!fs.existsSync(distDir)) {
  console.error('dist/ folder not found. Run "npm run build" first.');
  process.exit(1);
}

const stageDir = path.join(rootDir, '.gh-pages-stage');
if (fs.existsSync(stageDir)) {
  fs.rmSync(stageDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 250 });
}
fs.mkdirSync(stageDir, { recursive: true });

const remoteUrl = execFileSync(
  'git',
  ['-C', rootDir, 'remote', 'get-url', 'origin'],
  { encoding: 'utf8' }
).trim();

const runGit = (args) =>
  execFileSync('git', ['-C', stageDir, ...args], { stdio: 'inherit' });

const runGitWithRetry = (args, attempts = 5) => {
  for (let i = 1; i <= attempts; i += 1) {
    try {
      runGit(args);
      return;
    } catch (err) {
      if (i === attempts) throw err;
      const lockFile = path.join(stageDir, '.git', 'index.lock');
      if (fs.existsSync(lockFile)) {
        try {
          fs.rmSync(lockFile, { force: true });
        } catch {
          // Ignore transient lock cleanup failure
        }
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    }
  }
};

try {
  fs.cpSync(distDir, stageDir, { recursive: true });
  fs.writeFileSync(path.join(stageDir, '.nojekyll'), '');

  // Prevent GitHub Pages backup mirror from outranking primary domain https://piyogrillph.com/
  const mirrorIndexPath = path.join(stageDir, 'index.html');
  if (fs.existsSync(mirrorIndexPath)) {
    const html = fs.readFileSync(mirrorIndexPath, 'utf8');
    fs.writeFileSync(
      mirrorIndexPath,
      html.replace(
        /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
        '<meta name="robots" content="noindex, follow" />'
      )
    );
  }
  fs.writeFileSync(
    path.join(stageDir, 'robots.txt'),
    '# Backup mirror — canonical site is https://piyogrillph.com/\nUser-agent: *\nDisallow: /\nSitemap: https://piyogrillph.com/sitemap.xml\n'
  );

  // Clean /kitchen/ entry URL redirecting to ../#kitchen so relative assets resolve properly on GitHub Pages
  const kitchenDir = path.join(stageDir, 'kitchen');
  fs.mkdirSync(kitchenDir, { recursive: true });
  fs.writeFileSync(
    path.join(kitchenDir, 'index.html'),
    `<!doctype html><html lang="en"><head><meta charset="utf-8" /><meta name="robots" content="noindex, nofollow" /><title>PIYO Live Kitchen &amp; Cashier</title><meta http-equiv="refresh" content="0; url=../#kitchen" /><script>window.location.replace('../#kitchen');</script></head><body style="background:#061009;color:#FAF6EC;font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0"><a href="../#kitchen" style="color:#DFB96F">Opening PIYO Live Kitchen…</a></body></html>`
  );

  runGit(['init', '-b', 'gh-pages']);
  runGit(['config', 'core.autocrlf', 'false']);
  runGit(['config', 'core.fsync', 'none']);
  runGit(['config', 'gc.auto', '0']);
  runGit(['config', 'user.name', 'mediqtechsupport-byte']);
  runGit([
    'config',
    'user.email',
    'mediqtechsupport-byte@users.noreply.github.com',
  ]);
  runGitWithRetry(['add', '-A']);
  runGitWithRetry(['commit', '-m', 'Update live GitHub Pages site']);
  runGit(['remote', 'add', 'origin', remoteUrl]);
  runGit(['push', '-f', 'origin', 'gh-pages']);

  console.log('Published dist/ to gh-pages successfully.');
} finally {
  fs.rmSync(stageDir, {
    recursive: true,
    force: true,
    maxRetries: 3,
    retryDelay: 250,
  });
}

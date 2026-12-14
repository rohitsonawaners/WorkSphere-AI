const { spawn } = require('node:child_process');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const isWin = process.platform === 'win32';

function startProcess(name, cwd) {
  const command = isWin ? 'cmd.exe' : 'npm';
  const args = isWin ? ['/d', '/s', '/c', 'npm run dev'] : ['run', 'dev'];

  const child = spawn(command, args, {
    cwd: path.join(rootDir, cwd),
    stdio: 'inherit',
    shell: false,
  });

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const server = startProcess('server', 'server');
const client = startProcess('client', 'client');

function shutdown() {
  server.kill();
  client.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

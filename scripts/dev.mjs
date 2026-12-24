import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const processes = [];
let stopping = false;

function stopProcess(child) {
  if (child.exitCode !== null || child.signalCode !== null || child.pid === undefined) {
    return;
  }

  if (process.platform !== 'win32') {
    child.kill('SIGTERM');
    return;
  }

  const taskkill = spawn(
    'taskkill.exe',
    ['/PID', String(child.pid), '/T', '/F'],
    { stdio: 'ignore' },
  );

  taskkill.on('error', (error) => {
    console.error(`Gagal menghentikan proses ${child.pid}: ${error.message}`);
    child.kill();
  });
  taskkill.on('exit', (code) => {
    if (code !== 0 && child.exitCode === null) {
      console.error(`Gagal menghentikan proses ${child.pid} beserta turunannya.`);
      child.kill();
    }
  });
}

function stopAll(exitCode) {
  if (stopping) {
    return;
  }

  stopping = true;
  process.exitCode = exitCode;
  processes.forEach(stopProcess);
}

function startProcess(name, command, args, cwd) {
  const child = spawn(command, args, {
    cwd,
    stdio: 'inherit',
  });

  processes.push(child);

  child.on('error', (error) => {
    console.error(`[${name}] Gagal dijalankan: ${error.message}`);
    stopAll(1);
  });

  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`[${name}] Berhenti (exit code: ${code ?? signal ?? 'unknown'}).`);
      stopAll(code ?? 1);
    }
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
process.on('SIGBREAK', () => stopAll(0));

console.log('Menjalankan backend Laravel dan frontend Next.js. Tekan Ctrl+C untuk menghentikan keduanya.');

startProcess(
  'Backend',
  'php',
  ['artisan', 'serve', '--host=localhost', '--port=8000'],
  path.join(rootDirectory, 'backend'),
);

startProcess(
  'Frontend',
  process.platform === 'win32' ? process.env.ComSpec ?? 'cmd.exe' : 'npm',
  process.platform === 'win32' ? ['/d', '/s', '/c', 'npm run dev'] : ['run', 'dev'],
  path.join(rootDirectory, 'frontend'),
);

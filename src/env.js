
const { execFile } = require('child_process');

const TOOLS = [
  'node --version',
  'npm --version',
  'pnpm --version',
  'yarn --version',
  'python --version',
  'pip --version',
  'java -version',
  'dotnet --version',
  'cargo --version',
  'go version',
  'flutter --version',
  'gradle --version',
  'cmake --version',
  'git --version'
];

function extractVersion(name, output) {
  const lines = String(output || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (name === 'gradle') {
    return lines.find(line => /^Gradle\s+/i.test(line)) || '';
  }

  if (name === 'flutter') {
    return lines.find(line => /^Flutter\s+/i.test(line)) || '';
  }

  if (name === 'java') {
    return lines.find(line => /^(openjdk|java) version/i.test(line)) || lines[0] || '';
  }

  return lines[0] || '';
}

function check(command) {
  const [name, ...args] = command.split(' ');
  const win = process.platform === 'win32';

  return new Promise(resolve => {
    const executable = win ? 'cmd.exe' : name;
    const executableArgs = win
      ? ['/d', '/c', `${name} ${args.join(' ')}`]
      : args;

    execFile(
      executable,
      executableArgs,
      {
        timeout: 30000,
        maxBuffer: 10 * 1024 * 1024,
        windowsHide: true
      },
      (error, stdout, stderr) => {
        const output = [stdout, stderr]
          .filter(Boolean)
          .join('\n');

        const version = extractVersion(name, output);

        resolve({
          name,
          installed: !error && Boolean(version),
          version: !error ? version : '',
          error: error ? error.message : null
        });
      }
    );
  });
}

async function detect() {
  return Promise.all(TOOLS.map(check));
}

module.exports = {
  check,
  detect
};

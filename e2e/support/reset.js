const path = require('path');
const { execFileSync } = require('child_process');

const REPO_ROOT = path.resolve(__dirname, '..', '..');

function resetE2eDatabase() {
  // Always reset the dedicated campus_placement_e2e database inside Docker Compose
  // using the one-shot `seed` service (which sets ALLOW_SEED=true for the `mongo` host).
  execFileSync('docker', ['compose', '--profile', 'seed', 'run', '--rm', '-T', 'seed'], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
}

module.exports = { resetE2eDatabase };

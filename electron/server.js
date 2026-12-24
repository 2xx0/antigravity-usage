import express from 'express';
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');

const app = express();
const port = 3000;

app.use(express.static(path.join(__dirname, 'renderer')));

app.get('/api/quota', (req, res) => {
  const cli = path.join(projectRoot, 'dist', 'index.js');
  const args = ['quota', 'all', '--json'];
  if (req.query.refresh === 'true') args.push('--refresh');
  
  const proc = spawn('node', [cli, ...args], { cwd: projectRoot });
  let stdout = '';
  let stderr = '';

  proc.stdout.on('data', (data) => stdout += data);
  proc.stderr.on('data', (data) => stderr += data);

  proc.on('close', (code) => {
    if (code !== 0) {
      return res.status(500).json({ error: stderr || 'CLI execution failed' });
    }
    try {
      res.json(JSON.parse(stdout));
    } catch (e) {
      res.status(500).json({ error: 'Failed to parse CLI output' });
    }
  });
});

app.listen(port, () => {
  console.log(`Server running at http://localhost:${port}`);
});

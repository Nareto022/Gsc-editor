import { execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';

const execFileAsync = promisify(execFile);

const PORT = Number(process.env.PORT || 3000);
const COMPILER_BIN = path.resolve(process.cwd(), 'tools', 't6-compiler', 't6-gsc-cli');
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_BINARY_BYTES = 4 * 1024 * 1024;

interface CompileRequestBody {
  scriptPath?: unknown;
  sourceCode?: unknown;
  isClient?: unknown;
  headers?: unknown;
}

interface DecompileRequestBody {
  bytecodeBase64?: unknown;
  isClient?: unknown;
  fixup?: unknown;
  mode?: unknown;
}

function sanitizeScriptPath(raw: unknown): string {
  const value = typeof raw === 'string' ? raw.trim().replace(/\\/g, '/') : '';
  const cleaned = value
    .replace(/^\/+/, '')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..')
    .map((seg) => seg.replace(/[^a-zA-Z0-9_.-]/g, '_'))
    .join('/');

  if (!cleaned) return 'scripts/mp/mi_menu.gsc';
  return cleaned.toLowerCase().endsWith('.gsc') || cleaned.toLowerCase().endsWith('.csc')
    ? cleaned
    : `${cleaned}.gsc`;
}

function sanitizeRelativeHeaderPath(rawPath: string): string | null {
  const normalized = rawPath.trim().replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('\0')) return null;
  const parts = normalized.split('/').filter(Boolean);
  if (parts.length === 0 || parts.some((p) => p === '.' || p === '..')) return null;
  if (!parts.every((p) => /^[a-zA-Z0-9_.-]+$/.test(p))) return null;
  return parts.join('/');
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '8mb' }));

  app.get('/api/compiler-status', (_req: Request, res: Response) => {
    const available = fs.existsSync(COMPILER_BIN);
    res.json({
      available,
      engine: available ? 'xensik/gsc-tool (T6 PC)' : 'unavailable',
    });
  });

  app.post('/api/compile-gsc', async (req: Request, res: Response) => {
    if (!fs.existsSync(COMPILER_BIN)) {
      res.status(503).json({
        ok: false,
        error: 'El compilador xensik/gsc-tool no está disponible en este servidor.',
      });
      return;
    }

    const body = (req.body ?? {}) as CompileRequestBody;
    if (typeof body.sourceCode !== 'string' || !body.sourceCode.trim()) {
      res.status(400).json({ ok: false, error: 'El código fuente GSC está vacío.' });
      return;
    }
    if (Buffer.byteLength(body.sourceCode, 'utf8') > MAX_SOURCE_BYTES) {
      res.status(413).json({ ok: false, error: 'El script supera el límite máximo permitido de 5 MB.' });
      return;
    }

    const scriptPath = sanitizeScriptPath(body.scriptPath);
    const isClient = body.isClient === true;
    const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 't6-comp-'));

    try {
      const inputFile = path.join(workDir, 'input.gsc');
      const outputFile = path.join(workDir, 'output.gsc');
      const headersDir = path.join(workDir, 'headers');
      await fs.promises.mkdir(headersDir, { recursive: true });
      await fs.promises.writeFile(inputFile, body.sourceCode, 'utf8');

      if (body.headers && typeof body.headers === 'object' && !Array.isArray(body.headers)) {
        const entries = Object.entries(body.headers as Record<string, unknown>).slice(0, 64);
        for (const [rawKey, rawVal] of entries) {
          if (typeof rawVal !== 'string') continue;
          const safeRel = sanitizeRelativeHeaderPath(rawKey);
          if (!safeRel) continue;
          const targetPath = path.resolve(headersDir, safeRel);
          if (!targetPath.startsWith(headersDir + path.sep)) continue;
          await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
          await fs.promises.writeFile(targetPath, rawVal, 'utf8');
        }
      }

      const args = [
        '--mode',
        'compile',
        '--script',
        scriptPath,
        '--input',
        inputFile,
        '--output',
        outputFile,
        '--headers',
        headersDir,
      ];
      if (isClient) {
        args.push('--client');
      }

      const { stdout, stderr } = await execFileAsync(COMPILER_BIN, args, {
        timeout: 15000,
        maxBuffer: 2 * 1024 * 1024,
      });

      const compiledBytes = await fs.promises.readFile(outputFile);
      const cliOutput = [stdout, stderr]
        .filter(Boolean)
        .join('\n')
        .replaceAll(workDir, '')
        .trim();
      res.json({
        ok: true,
        scriptPath,
        byteLength: compiledBytes.length,
        bytecodeBase64: compiledBytes.toString('base64'),
        cliOutput,
      });
    } catch (err) {
      const errObj = err as { stdout?: string; stderr?: string; message?: string };
      const detail = [errObj.stderr, errObj.stdout, errObj.message]
        .filter(Boolean)
        .join('\n')
        .replaceAll(workDir, '')
        .trim();
      res.status(422).json({
        ok: false,
        error: detail || 'Error de sintaxis o compilación T6 GSC.',
      });
    } finally {
      await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  app.post('/api/decompile-gsc', async (req: Request, res: Response) => {
    if (!fs.existsSync(COMPILER_BIN)) {
      res.status(503).json({
        ok: false,
        error: 'El descompilador xensik/gsc-tool no está disponible en este servidor.',
      });
      return;
    }

    const body = (req.body ?? {}) as DecompileRequestBody;
    if (typeof body.bytecodeBase64 !== 'string' || !body.bytecodeBase64.trim()) {
      res.status(400).json({ ok: false, error: 'Falta el archivo binario compilado.' });
      return;
    }

    const rawBytes = Buffer.from(body.bytecodeBase64, 'base64');
    if (rawBytes.length === 0 || rawBytes.length > MAX_BINARY_BYTES) {
      res.status(400).json({ ok: false, error: 'Tamaño de binario inválido o superior a 4 MB.' });
      return;
    }

    const mode = body.mode === 'disasm' ? 'disasm' : 'decompile';
    const isClient = body.isClient === true;
    const fixup = body.fixup !== false;
    const workDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 't6-decomp-'));

    try {
      const inputFile = path.join(workDir, 'input.gsc');
      const outputFile = path.join(workDir, 'output.gsc');
      await fs.promises.writeFile(inputFile, rawBytes);

      const args = ['--mode', mode, '--input', inputFile, '--output', outputFile];
      if (isClient) args.push('--client');
      if (!fixup) args.push('--nofixup');

      const { stdout, stderr } = await execFileAsync(COMPILER_BIN, args, {
        timeout: 15000,
        maxBuffer: 2 * 1024 * 1024,
      });

      const sourceCode = await fs.promises.readFile(outputFile, 'utf8');
      const cliOutput = [stdout, stderr]
        .filter(Boolean)
        .join('\n')
        .replaceAll(workDir, '')
        .trim();
      res.json({ ok: true, sourceCode, cliOutput });
    } catch (err) {
      const errObj = err as { stdout?: string; stderr?: string; message?: string };
      const detail = [errObj.stderr, errObj.stdout, errObj.message]
        .filter(Boolean)
        .join('\n')
        .replaceAll(workDir, '')
        .trim();
      res.status(422).json({
        ok: false,
        error: detail || 'Error al descompilar bytecode T6.',
      });
    } finally {
      await fs.promises.rm(workDir, { recursive: true, force: true }).catch(() => {});
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`T6 GSC Studio server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

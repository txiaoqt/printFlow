import { spawn } from 'node:child_process';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

type DevScanFile = {
  dataBase64: string;
  name: string;
};

function readRequestBody(request: NodeJS.ReadableStream): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];

    request.on('data', (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function writeJsonResponse(response: import('node:http').ServerResponse, statusCode: number, payload: unknown) {
  const body = Buffer.from(JSON.stringify(payload));
  response.statusCode = statusCode;
  response.setHeader('Access-Control-Allow-Origin', '*');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Content-Length', String(body.length));
  response.end(body);
}

function runPythonScan(files: DevScanFile[], envVars: Record<string, string>): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const scriptPath = path.resolve(__dirname, 'api', 'scan_upload_cli.py');
    const child = spawn('python', [scriptPath], {
      cwd: __dirname,
      env: {
        ...process.env,
        ...envVars,
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];

    child.stdout.on('data', (chunk) => {
      stdoutChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    child.stderr.on('data', (chunk) => {
      stderrChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        const stderr = Buffer.concat(stderrChunks).toString('utf-8').trim();
        reject(new Error(stderr || `Python scanner exited with code ${code}.`));
        return;
      }

      const stdout = Buffer.concat(stdoutChunks).toString('utf-8').trim();
      try {
        resolve(JSON.parse(stdout));
      } catch (error) {
        reject(
          error instanceof Error
            ? new Error(`Failed to parse Python scanner response: ${error.message}`)
            : new Error('Failed to parse Python scanner response.'),
        );
      }
    });

    child.stdin.end(JSON.stringify({ files }));
  });
}

function pythonScannerDevPlugin(envVars: Record<string, string>): Plugin {
  return {
    name: 'python-scanner-dev-plugin',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/scan_upload', async (request, response, next) => {
        if (request.method === 'OPTIONS') {
          response.statusCode = 204;
          response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
          response.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          response.setHeader('Access-Control-Allow-Origin', '*');
          response.end();
          return;
        }

        if (request.method !== 'POST') {
          next();
          return;
        }

        try {
          const body = await readRequestBody(request);
          const forwardedHeaders: [string, string][] = Object.entries(request.headers).flatMap(
            ([key, value]) => {
              if (!value) {
                return [];
              }

              return [[key, Array.isArray(value) ? value.join(', ') : value]];
            },
          );
          const proxiedRequest = new Request('http://127.0.0.1/api/scan_upload', {
            body,
            headers: new Headers(forwardedHeaders),
            method: 'POST',
          });
          const formData = await proxiedRequest.formData();
          const files: DevScanFile[] = [];

          for (const entry of formData.getAll('files')) {
            if (!(entry instanceof File)) {
              continue;
            }

            files.push({
              dataBase64: Buffer.from(await entry.arrayBuffer()).toString('base64'),
              name: entry.name || 'uploaded-file',
            });
          }

          const payload = await runPythonScan(files, envVars);
          writeJsonResponse(response, 200, payload);
        } catch (error) {
          writeJsonResponse(response, 500, {
            error:
              error instanceof Error
                ? error.message
                : 'The local Python scanner could not process this upload.',
          });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const envVars = loadEnv(mode, process.cwd(), '');

  return {
  plugins: [
    pythonScannerDevPlugin(envVars),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      useCredentials: true,
      includeAssets: ['favicon.png', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'SwiftPress',
        short_name: 'SwiftPress',
        description: 'Cloud-based print-to-pickup, payment review, and queue management for customers and admins.',
        theme_color: '#4f46e5',
        background_color: '#f8fafc',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/',
        start_url: '/',
        categories: ['business', 'productivity', 'utilities'],
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  };
});

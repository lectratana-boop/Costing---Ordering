import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response } from 'express';

function resolvePort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg.startsWith('--port=')) {
      const parsed = Number(arg.slice('--port='.length));
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    } else if ((arg === '--port' || arg === '-p') && args[i + 1]) {
      const parsed = Number(args[i + 1]);
      if (Number.isInteger(parsed) && parsed > 0) return parsed;
    }
  }
  return Number(process.env.PORT) || 3000;
}

const PORT = resolvePort();
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_FILE = path.resolve(DATA_DIR, 'admin-auth.json');
if (!AUTH_STORE_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid auth store path configuration');
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

interface StoredAdminAuth {
  email: string;
  salt: string;
  hash: string;
  createdAt: string;
}

interface SessionPayload {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}

const revokedTokens = new Map<string, number>();
const attemptBuckets = new Map<string, { count: number; resetAt: number }>();

function cleanupExpiredState(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
  for (const [key, bucket] of attemptBuckets.entries()) {
    if (bucket.resetAt <= now) attemptBuckets.delete(key);
  }
}

function checkRateLimit(ip: string): boolean {
  cleanupExpiredState();
  const now = Date.now();
  const existing = attemptBuckets.get(ip);
  if (!existing || existing.resetAt <= now) {
    attemptBuckets.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (existing.count >= 25) {
    return false;
  }
  existing.count += 1;
  return true;
}

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function timingSafeEqualString(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256Buffer(a), sha256Buffer(b));
}

function readStoredAdminAuth(): StoredAdminAuth | null {
  try {
    if (!fs.existsSync(AUTH_STORE_FILE)) return null;
    const raw = fs.readFileSync(AUTH_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminAuth>;
    if (
      typeof parsed.email === 'string' &&
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.email.length > 0 &&
      parsed.salt.length >= 16 &&
      parsed.hash.length === 128
    ) {
      return {
        email: parsed.email,
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : new Date().toISOString(),
      };
    }
  } catch {
    // ignore corrupt store file
  }
  return null;
}

function writeStoredAdminAuth(record: StoredAdminAuth): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(AUTH_STORE_FILE, JSON.stringify(record, null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function getAuthMode(): { configured: boolean; source: 'env' | 'claimed' | 'none' } {
  const envEmail = (process.env.ADMIN_EMAIL || '').trim();
  const envPass = process.env.ADMIN_PASSCODE || '';
  if (envEmail.length > 0 && envPass.length > 0) {
    return { configured: true, source: 'env' };
  }
  if (readStoredAdminAuth()) {
    return { configured: true, source: 'claimed' };
  }
  return { configured: false, source: 'none' };
}

function verifyCredentials(emailInput: string, passwordInput: string): string | null {
  const normalizedEmail = emailInput.trim().toLowerCase();
  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envPass = process.env.ADMIN_PASSCODE || '';

  if (envEmail.length > 0 && envPass.length > 0) {
    const emailOk = timingSafeEqualString(normalizedEmail, envEmail);
    const passOk = timingSafeEqualString(passwordInput, envPass);
    return emailOk && passOk ? envEmail : null;
  }

  const stored = readStoredAdminAuth();
  if (!stored) return null;

  const emailOk = timingSafeEqualString(normalizedEmail, stored.email.trim().toLowerCase());
  const derived = crypto.scryptSync(passwordInput, stored.salt, 64);
  const storedHash = Buffer.from(stored.hash, 'hex');
  const passOk =
    derived.length === storedHash.length && crypto.timingSafeEqual(derived, storedHash);

  return emailOk && passOk ? stored.email : null;
}

function signSessionToken(email: string): { token: string; expiresAt: number } {
  const now = Date.now();
  const payload: SessionPayload = {
    sub: email,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return {
    token: `${encodedPayload}.${signature}`,
    expiresAt: payload.exp,
  };
}

function verifyBearerToken(authHeader: string | undefined): SessionPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<SessionPayload>;
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.jti !== 'string' ||
      typeof payload.iat !== 'number' ||
      typeof payload.exp !== 'number'
    ) {
      return null;
    }
    if (payload.exp <= Date.now()) return null;
    if (revokedTokens.has(payload.jti)) return null;
    return payload as SessionPayload;
  } catch {
    return null;
  }
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/auth/status', (req: Request, res: Response) => {
    const mode = getAuthMode();
    const session = verifyBearerToken(req.headers.authorization);
    res.json({
      configured: mode.configured,
      authenticated: Boolean(session),
      email: session?.sub ?? null,
    });
  });

  app.post('/api/auth/claim', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Trop de tentatives. Veuillez réessayer dans quelques minutes.' });
      return;
    }

    const mode = getAuthMode();
    if (mode.configured) {
      res.status(409).json({ error: 'Un accès administrateur est déjà configuré.' });
      return;
    }

    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(rawEmail)) {
      res.status(400).json({ error: 'Veuillez saisir une adresse e-mail valide.' });
      return;
    }
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({
        error: 'Le mot de passe doit contenir entre 8 et 128 caractères.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(rawPassword, salt, 64).toString('hex');
    writeStoredAdminAuth({
      email: rawEmail,
      salt,
      hash,
      createdAt: new Date().toISOString(),
    });

    const { token, expiresAt } = signSessionToken(rawEmail);
    res.status(201).json({
      token,
      email: rawEmail,
      expiresAt,
      configured: true,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Trop de tentatives. Patientez quelques minutes.' });
      return;
    }

    const mode = getAuthMode();
    if (!mode.configured) {
      res.status(412).json({ error: 'Accès administrateur non encore initialisé.' });
      return;
    }

    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email.trim() || !password) {
      res.status(400).json({ error: 'E-mail et mot de passe requis.' });
      return;
    }

    const verifiedEmail = verifyCredentials(email, password);
    if (!verifiedEmail) {
      res.status(401).json({ error: 'Identifiants incorrects.' });
      return;
    }

    const { token, expiresAt } = signSessionToken(verifiedEmail);
    res.json({
      token,
      email: verifiedEmail,
      expiresAt,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const session = verifyBearerToken(req.headers.authorization);
    if (session) {
      revokedTokens.set(session.jti, session.exp);
    }
    res.json({ ok: true });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint introuvable.' });
  });

  if (!IS_PROD) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(disableHmr ? { hmr: false, ws: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Cost - Ord server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Cost - Ord server:', err);
  process.exit(1);
});

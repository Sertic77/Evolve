import crypto from 'crypto';
import nodemailer from 'nodemailer';
import type { Request, Response, NextFunction } from 'express';

/* ==========================================================
   LÍMITE DE INTENTOS (RATE LIMIT) EN MEMORIA
   Protege inicio de sesión, registro y recuperación contra
   ataques de fuerza bruta y abuso de envío de correos.
========================================================== */
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

// Limpieza periódica para que el mapa no crezca indefinidamente
setInterval(() => {
  const now = Date.now();
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}, 10 * 60 * 1000).unref();

export function clientIp(req: Request): string {
  return (req.ip || req.socket.remoteAddress || 'desconocida').replace('::ffff:', '');
}

/** Registra un intento y devuelve cuántos segundos faltan si se superó el límite (0 = permitido). */
export function hit(key: string, max: number, windowMs: number): number {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return 0;
  }
  b.count += 1;
  if (b.count > max) return Math.ceil((b.resetAt - now) / 1000);
  return 0;
}

export function resetHits(key: string) {
  buckets.delete(key);
}

function waitMessage(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 1
    ? 'Demasiados intentos. Espera un momento e inténtalo de nuevo.'
    : `Demasiados intentos. Inténtalo de nuevo en ${minutes} minutos.`;
}

/**
 * Middleware de límite. `keyFn` permite limitar además por correo/usuario
 * (no solo por IP), para frenar ataques distribuidos contra una misma cuenta.
 */
export function rateLimit(opts: {
  name: string;
  max: number;
  /** Límite por IP (por defecto 4× el límite por cuenta, para no bloquear a quienes comparten red) */
  ipMax?: number;
  windowMs: number;
  keyFn?: (req: Request) => string | null | undefined;
}) {
  return (req: Request, res: Response, next: NextFunction) => {
    const keys: Array<[string, number]> = [[`${opts.name}:ip:${clientIp(req)}`, opts.ipMax ?? opts.max * 4]];
    const extra = opts.keyFn?.(req);
    if (extra) keys.push([`${opts.name}:id:${String(extra).trim().toLowerCase()}`, opts.max]);
    for (const [key, max] of keys) {
      const wait = hit(key, max, opts.windowMs);
      if (wait > 0) {
        res.setHeader('Retry-After', String(wait));
        return res.status(429).json({ error: waitMessage(wait) });
      }
    }
    next();
  };
}

/* ==========================================================
   CÓDIGOS DE VERIFICACIÓN
========================================================== */
export function generateCode(): string {
  // Aleatorio criptográficamente seguro (antes se usaba Math.random)
  return crypto.randomInt(100000, 1000000).toString();
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Máximo de intentos fallidos por código antes de invalidarlo */
export const MAX_CODE_ATTEMPTS = 5;

/* ==========================================================
   ENVÍO DE CORREOS (SMTP)
   Si SMTP_HOST está configurado, los códigos se envían por
   correo y NUNCA se devuelven en la respuesta.
   Si no está configurado (modo pruebas), el código se devuelve
   en la respuesta para poder probar sin correo.
========================================================== */
const SMTP_HOST = process.env.SMTP_HOST?.trim();
export const emailEnabled = Boolean(SMTP_HOST);

const transporter = emailEnabled
  ? nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: (Number(process.env.SMTP_PORT) || 587) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : null;

const MAIL_FROM = process.env.MAIL_FROM || process.env.SMTP_USER || 'Evolve <no-reply@evolve.app>';

export async function sendCodeEmail(to: string, kind: 'register' | 'reset', code: string): Promise<void> {
  if (!transporter) return;
  const subject = kind === 'register' ? 'Tu código para crear tu cuenta en Evolve' : 'Tu código para restablecer tu contraseña de Evolve';
  const intro =
    kind === 'register'
      ? 'Usa este código para terminar de crear tu cuenta en Evolve:'
      : 'Usa este código para restablecer tu contraseña de Evolve:';
  await transporter.sendMail({
    from: MAIL_FROM,
    to,
    subject,
    text: `${intro}\n\n${code}\n\nEl código vence en 15 minutos. Si no lo solicitaste, ignora este correo.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px">
      <h2 style="margin:0 0 12px">Evolve</h2>
      <p>${intro}</p>
      <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:16px 0">${code}</p>
      <p style="color:#666;font-size:13px">El código vence en 15 minutos. Si no lo solicitaste, ignora este correo.</p>
    </div>`,
  });
}

export function logSecurityConfig() {
  if (!process.env.JWT_SECRET) {
    console.warn('⚠️  JWT_SECRET no está definido: se usa una clave por defecto. NO usar así en producción.');
  }
  if (emailEnabled) {
    console.log(`✉️  Envío de correos activo (${SMTP_HOST}). Los códigos ya no se devuelven en la respuesta.`);
  } else {
    console.warn('⚠️  SMTP no configurado: MODO PRUEBAS, los códigos de verificación se devuelven en la respuesta.');
  }
}

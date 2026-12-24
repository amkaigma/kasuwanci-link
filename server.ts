import express from 'express';
import type { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface InquiryRecord {
  referenceId: string;
  name: string;
  businessName: string;
  phone: string;
  service: string;
  notes: string;
  submittedAt: string;
}

const INQUIRY_LOG_PATH = path.join(os.tmpdir(), 'kasuwanci_link_inquiries.json');
const UPLOAD_DIR = path.join(os.tmpdir(), 'kasuwanci_uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
}

function getFirebaseConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    }
  } catch {
    // Ignore read error
  }
  return {};
}

function getFirebaseApiKey(): string {
  return typeof getFirebaseConfig().apiKey === 'string' ? getFirebaseConfig().apiKey! : '';
}

function readFirestoreField(
  fields: Record<string, Record<string, unknown>> | undefined,
  key: string
): unknown {
  const entry = fields?.[key];
  if (!entry) return undefined;
  if ('stringValue' in entry) return entry.stringValue;
  if ('booleanValue' in entry) return entry.booleanValue;
  if ('integerValue' in entry) return Number(entry.integerValue);
  if ('doubleValue' in entry) return Number(entry.doubleValue);
  return undefined;
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; emailVerified: boolean } | null> {
  const apiKey = getFirebaseApiKey();
  if (!apiKey || !idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return {
      uid: user.localId,
      emailVerified: Boolean(user.emailVerified),
    };
  } catch {
    return null;
  }
}

// Legacy /uploads read-only helper (no new writes allowed to temporary disk)

function loadInquiries(): InquiryRecord[] {
  try {
    if (fs.existsSync(INQUIRY_LOG_PATH)) {
      const raw = fs.readFileSync(INQUIRY_LOG_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // Fallback to empty array if file is unreadable
  }
  return [];
}

function saveInquiries(records: InquiryRecord[]): void {
  try {
    fs.writeFileSync(INQUIRY_LOG_PATH, JSON.stringify(records, null, 2), 'utf-8');
  } catch {
    // Keep server responsive even if temp storage is unavailable
  }
}

const ALLOWED_SERVICES = new Set([
  'Business Website (₦10,000)',
  'Online Storefront (₦20,000)',
  'Custom Professional Website (Starting from ₦30,000)',
  'WhatsApp Ordering Integration',
  'Business Branding & Digital Presence',
  'Website Maintenance & Updates',
]);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  // Read-only legacy image route (with strict directory containment check).
  // New uploads MUST use Firebase Cloud Storage; temporary server disk writes are disabled.
  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const safeName = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(safeName)) {
      res.status(400).json({ error: 'Invalid image filename.' });
      return;
    }
    const resolvedBase = path.resolve(UPLOAD_DIR);
    const targetPath = path.resolve(resolvedBase, safeName);
    if (!targetPath.startsWith(resolvedBase + path.sep) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Image not found.' });
      return;
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(targetPath);
  });

  // Temporary disk image upload endpoint intentionally disabled in Phase 1.5.
  // Auth/email verification checks still run first; verified callers receive 503 directing them to Firebase Cloud Storage.
  app.post(
    '/api/uploads',
    express.json({ limit: '64kb' }),
    async (req: Request, res: Response) => {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const verifiedUser = await verifyFirebaseIdToken(token);

      if (!verifiedUser) {
        res.status(401).json({ error: 'Authentication required to upload images.' });
        return;
      }

      if (!verifiedUser.emailVerified) {
        res.status(403).json({ error: 'Please verify your email address before uploading images.' });
        return;
      }

      res.status(503).json({
        error:
          'Temporary server disk uploads are disabled to prevent data loss. Enable Firebase Cloud Storage and deploy storage.rules for persistent tenant-isolated uploads.',
      });
    }
  );

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'kasuwanci-link' });
  });

  // Read-only defense-in-depth price verification helper for approved public storefronts.
  // Note: Does not write to Firestore (no Admin SDK IAM on Starter Tier); final order enforcement happens inside firestore.rules.
  app.post('/api/orders/quote', async (req: Request, res: Response) => {
    const config = getFirebaseConfig();
    if (!config.apiKey || !config.projectId || !config.firestoreDatabaseId) {
      res.status(503).json({ error: 'Firebase configuration unavailable.' });
      return;
    }

    const body = req.body ?? {};
    const businessId = typeof body.businessId === 'string' ? body.businessId.trim() : '';
    const items = Array.isArray(body.items) ? body.items : [];

    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(businessId)) {
      res.status(400).json({ error: 'Invalid businessId.' });
      return;
    }
    if (items.length < 1 || items.length > 8) {
      res.status(400).json({ error: 'Orders must contain between 1 and 8 line items.' });
      return;
    }

    const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      config.projectId
    )}/databases/${encodeURIComponent(config.firestoreDatabaseId)}/documents`;

    try {
      const bizRes = await fetch(
        `${base}/businesses/${encodeURIComponent(businessId)}?key=${encodeURIComponent(config.apiKey)}`
      );
      if (!bizRes.ok) {
        res.status(403).json({ error: 'Storefront is not publicly available for orders.' });
        return;
      }
      const bizDoc = (await bizRes.json()) as {
        fields?: Record<string, Record<string, unknown>>;
      };
      const status = readFirestoreField(bizDoc.fields, 'status');
      const isPublished = readFirestoreField(bizDoc.fields, 'isPublished');
      const tenantId = readFirestoreField(bizDoc.fields, 'tenantId');

      if (status !== 'approved' || isPublished !== true || typeof tenantId !== 'string') {
        res.status(403).json({ error: 'Storefront is not currently accepting orders.' });
        return;
      }

      const verifiedItems: Array<{
        productId: string;
        name: string;
        size: string;
        price: number;
        quantity: number;
        lineTotal: number;
      }> = [];
      let subtotal = 0;

      for (const rawItem of items) {
        const productId =
          typeof rawItem?.productId === 'string' ? rawItem.productId.trim() : '';
        const size =
          typeof rawItem?.size === 'string' ? rawItem.size.trim().slice(0, 40) : 'Standard';
        const qty = Number(rawItem?.quantity);

        if (!/^[a-zA-Z0-9_-]{1,128}$/.test(productId) || !Number.isInteger(qty) || qty < 1 || qty > 99) {
          res.status(400).json({ error: 'Invalid product ID or quantity in order quote.' });
          return;
        }

        const prodRes = await fetch(
          `${base}/businesses/${encodeURIComponent(businessId)}/products/${encodeURIComponent(
            productId
          )}?key=${encodeURIComponent(config.apiKey)}`
        );
        if (!prodRes.ok) {
          res.status(400).json({ error: `Product ${productId} is unavailable.` });
          return;
        }
        const prodDoc = (await prodRes.json()) as {
          fields?: Record<string, Record<string, unknown>>;
        };
        const pBiz = readFirestoreField(prodDoc.fields, 'businessId');
        const pTenant = readFirestoreField(prodDoc.fields, 'tenantId');
        const pAvailable = readFirestoreField(prodDoc.fields, 'isAvailable');
        const pPrice = Number(readFirestoreField(prodDoc.fields, 'price'));
        const pName = String(readFirestoreField(prodDoc.fields, 'name') || '');

        if (pBiz !== businessId || pTenant !== tenantId || pAvailable !== true || !Number.isFinite(pPrice) || pPrice <= 0) {
          res.status(400).json({ error: `Product ${pName || productId} cannot be ordered right now.` });
          return;
        }

        const lineTotal = Number((pPrice * qty).toFixed(2));
        subtotal = Number((subtotal + lineTotal).toFixed(2));
        verifiedItems.push({
          productId,
          name: pName.slice(0, 120),
          size: size || 'Standard',
          price: pPrice,
          quantity: qty,
          lineTotal,
        });
      }

      res.json({
        ok: true,
        businessId,
        tenantId,
        paymentStatus: 'unpaid_whatsapp',
        items: verifiedItems,
        subtotal,
      });
    } catch {
      res.status(502).json({ error: 'Unable to verify product pricing against Firestore.' });
    }
  });

  app.post('/api/inquiries', (req: Request, res: Response) => {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const businessName = typeof body.businessName === 'string' ? body.businessName.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const service = typeof body.service === 'string' ? body.service.trim() : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 800) : '';

    if (name.length < 2 || name.length > 100) {
      res.status(400).json({ error: 'Please enter your full name (2 to 100 characters).' });
      return;
    }

    if (businessName.length < 2 || businessName.length > 120) {
      res.status(400).json({ error: 'Please enter your business name.' });
      return;
    }

    const digitsOnly = phone.replace(/\D/g, '');
    if (digitsOnly.length < 10 || digitsOnly.length > 15) {
      res.status(400).json({ error: 'Please enter a valid Nigerian or international phone number.' });
      return;
    }

    if (!ALLOWED_SERVICES.has(service)) {
      res.status(400).json({ error: 'Please select a valid Kasuwanci Link service.' });
      return;
    }

    const randomCode = crypto.randomInt(1000, 10000);
    const referenceId = `KL-${new Date().getFullYear()}-${randomCode}`;
    const submittedAt = new Date().toISOString();

    const record: InquiryRecord = {
      referenceId,
      name,
      businessName,
      phone,
      service,
      notes,
      submittedAt,
    };

    const existing = loadInquiries();
    existing.unshift(record);
    saveInquiries(existing.slice(0, 100));

    res.status(201).json({
      ok: true,
      referenceId,
      submittedAt,
      inquiry: record,
    });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : true,
        ws: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Kasuwanci Link server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

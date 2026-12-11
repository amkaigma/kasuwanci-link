import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import os from 'os';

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
  const PORT = 3000;

  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'kasuwanci-link' });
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

    const randomCode = Math.floor(1000 + Math.random() * 9000);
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kasuwanci Link server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

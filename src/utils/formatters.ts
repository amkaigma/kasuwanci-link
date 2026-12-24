import type { CartItem } from '../types/store';

export const DEFAULT_DEMO_WHATSAPP_PLACEHOLDER = '2348000000000';

export function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function sanitizeWhatsAppNumber(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 11) {
    return `234${digits.slice(1)}`;
  }
  if (digits.startsWith('2340') && digits.length === 14) {
    return `234${digits.slice(4)}`;
  }
  return digits;
}

export function isValidWhatsAppNumber(input: string): boolean {
  const sanitized = sanitizeWhatsAppNumber(input);
  return sanitized.length >= 10 && sanitized.length <= 15;
}

export function buildWhatsAppOrderMessage(params: {
  items: CartItem[];
  subtotal: number;
  customerName?: string;
  deliveryArea?: string;
}): string {
  const { items, subtotal, customerName, deliveryArea } = params;
  const lines: string[] = [
    'Hello, I would like to place an order from the Kasuwanci Link Demo Fashion Store:',
    '',
  ];

  items.forEach((item, index) => {
    const lineTotal = item.price * item.quantity;
    lines.push(
      `${index + 1}. ${item.name} (${item.size}) x ${item.quantity} — ${formatNaira(lineTotal)}`
    );
  });

  lines.push('');
  lines.push(`Order Subtotal: ${formatNaira(subtotal)}`);

  if (customerName && customerName.trim()) {
    lines.push(`Customer Name: ${customerName.trim()}`);
  }
  if (deliveryArea && deliveryArea.trim()) {
    lines.push(`Delivery Location: ${deliveryArea.trim()}`);
  }

  lines.push('');
  lines.push('Please confirm availability and delivery fee. Thank you.');

  return lines.join('\n');
}

export function buildWhatsAppUrl(phoneInput: string, message: string): string {
  const number = sanitizeWhatsAppNumber(phoneInput);
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function safeLoadLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    if (parsed === null || typeof parsed !== typeof fallback) {
      return fallback;
    }
    return parsed;
  } catch {
    return fallback;
  }
}

export function loadValidatedCartItems(key: string): CartItem[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.productId === 'string' &&
        typeof item.name === 'string' &&
        typeof item.size === 'string' &&
        typeof item.price === 'number' &&
        Number.isFinite(item.price) &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
    );
  } catch {
    return [];
  }
}

export function safeSaveLocalStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

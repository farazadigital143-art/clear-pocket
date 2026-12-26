import {
  PAYMENT_SOURCES,
  type Currency,
  type PaymentSource,
  getTodayIso,
} from './ledger';

export interface ParsedCsvTransaction {
  date: string;
  merchant: string;
  category: string;
  amount: number;
  paymentSource: PaymentSource;
  note: string;
}

function normalizeCategory(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return 'Other';
  return cleaned.slice(0, 40);
}

function normalizePaymentSource(raw?: string): PaymentSource {
  if (!raw) return 'Bank';
  const cleaned = raw.trim().toLowerCase();
  const match = PAYMENT_SOURCES.find((p) => p.toLowerCase() === cleaned);
  if (match) return match;
  if (cleaned.includes('card') || cleaned.includes('credit')) return 'Credit Card';
  if (cleaned.includes('cash')) return 'Cash';
  if (cleaned.includes('sav')) return 'Savings';
  if (cleaned.includes('loan') || cleaned.includes('emi')) return 'Loan';
  return 'Bank';
}

export function parseExpenseCsv(csvText: string): ParsedCsvTransaction[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const parsed: ParsedCsvTransaction[] = [];
  for (let i = 0; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (cols.length < 4) continue;
    if (i === 0 && /date/i.test(cols[0]) && /amount/i.test(cols[3])) continue;

    const rawDate = /^\d{4}-\d{2}-\d{2}$/.test(cols[0]) ? cols[0] : getTodayIso();
    const merchant = cols[1].slice(0, 80);
    const category = normalizeCategory(cols[2]);
    const numericAmount = Number(cols[3].replace(/[^0-9.]/g, ''));
    const paymentSource = normalizePaymentSource(cols[4]);
    const note = (cols[5] || 'Imported from CSV').slice(0, 200);

    if (!Number.isFinite(numericAmount) || numericAmount <= 0) continue;

    parsed.push({
      date: rawDate,
      merchant,
      category,
      amount: Math.round(numericAmount * 100) / 100,
      paymentSource,
      note,
    });
  }
  return parsed.slice(0, 50);
}

export function buildSampleCsv(currency: Currency): string {
  const today = getTodayIso();
  if (currency === 'INR') {
    return [
      'date,merchant,category,amount,paymentSource,note',
      `${today},Zepto Groceries,Groceries,1250,Bank,Fresh fruits and milk`,
      `${today},Blue Tokai Coffee,Dining,420,Credit Card,Morning pour-over`,
      `${today},,Transport,260,Cash,Office commute`,
    ].join('\n');
  }
  return [
    'date,merchant,category,amount,paymentSource,note',
    `${today},Waitrose Marina,Groceries,145.00,Credit Card,Weekly fruit box`,
    `${today},Arabica Coffee,Dining,38.00,Cash,Iced Spanish latte`,
    `${today},,Transport,54.50,Bank,Downtown trip`,
  ].join('\n');
}

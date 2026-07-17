import * as functions from "firebase-functions";
import { LineItem, ParsedReceipt } from "../types/receipt";

/**
 * Production receipt parser that handles varied receipt formats.
 * Prioritises UK date formats and GBP currency.
 */
export function parseReceiptText(rawText: string, confidence: number): ParsedReceipt {
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);

  functions.logger.info("Parsing receipt text", {
    lineCount: lines.length,
    textLength: rawText.length,
  });

  const storeName = extractStoreName(lines);
  const storeAddress = extractStoreAddress(lines);
  const storePhone = extractPhoneNumber(rawText);
  const date = extractDate(rawText);
  const time = extractTime(rawText);
  const total = extractTotal(lines);
  const subtotal = extractSubtotal(lines);
  const tax = extractTax(lines);
  const paymentMethod = extractPaymentMethod(rawText);
  const lineItems = extractLineItems(lines);
  const currency = detectCurrency(rawText);

  const parsed: ParsedReceipt = {
    storeName,
    storeAddress,
    storePhone,
    date,
    time,
    lineItems,
    subtotal,
    tax,
    total,
    paymentMethod,
    currency,
    rawText,
    confidence,
  };

  functions.logger.info("Receipt parsing complete", {
    storeName: parsed.storeName,
    date: parsed.date,
    total: parsed.total,
    itemCount: parsed.lineItems.length,
  });

  return parsed;
}

/**
 * Store name is typically the first non-empty, non-numeric line.
 * Often in all caps, longer than 2 characters.
 */
function extractStoreName(lines: string[]): string | null {
  for (const line of lines.slice(0, 5)) {
    const cleaned = line.replace(/[^a-zA-Z\s&']/g, "").trim();
    if (cleaned.length >= 3 && !/^\d+$/.test(line)) {
      // Skip lines that look like addresses or phone numbers
      if (/^\d+\s/.test(line) || /\d{5,}/.test(line)) continue;
      if (/tel|phone|fax/i.test(line)) continue;
      return cleaned;
    }
  }
  return null;
}

function extractStoreAddress(lines: string[]): string | null {
  // Look for address patterns in first 8 lines
  // UK postcodes: XX## #XX pattern
  const postcodeRegex = /[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}/i;
  for (let i = 0; i < Math.min(lines.length, 8); i++) {
    if (postcodeRegex.test(lines[i])) {
      // Collect preceding lines that look like address parts
      const addressParts: string[] = [];
      for (let j = Math.max(1, i - 2); j <= i; j++) {
        addressParts.push(lines[j]);
      }
      return addressParts.join(", ");
    }
  }
  return null;
}

function extractPhoneNumber(text: string): string | null {
  // UK phone patterns: 0#### ######, +44 #### ######
  const patterns = [
    /(?:tel|phone|ph)[:\s]*([+\d\s()-]{10,})/i,
    /((?:\+44|0)\s?\d{3,4}\s?\d{3}\s?\d{3,4})/,
    /((?:\+44|0)\d{10,11})/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1].trim();
  }
  return null;
}

/**
 * Date extraction with UK format priority (DD/MM/YYYY).
 * Handles: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD MMM YYYY, etc.
 */
function extractDate(text: string): string | null {
  const datePatterns: { regex: RegExp; format: string }[] = [
    // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY (UK format priority)
    {
      regex: /(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})/,
      format: "dmy",
    },
    // DD/MM/YY
    {
      regex: /(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2})(?!\d)/,
      format: "dmy-short",
    },
    // DD Mon YYYY or DD Month YYYY
    {
      regex: /(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{4})/i,
      format: "dMy",
    },
    // Mon DD, YYYY
    {
      regex: /(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2}),?\s+(\d{4})/i,
      format: "Mdy",
    },
    // YYYY-MM-DD (ISO)
    {
      regex: /(\d{4})-(\d{2})-(\d{2})/,
      format: "ymd",
    },
  ];

  for (const { regex, format } of datePatterns) {
    const match = text.match(regex);
    if (!match) continue;

    let day: string, month: string, year: string;

    switch (format) {
      case "dmy":
        [, day, month, year] = match;
        break;
      case "dmy-short":
        [, day, month] = match;
        year = parseInt(match[3]) > 50 ? `19${match[3]}` : `20${match[3]}`;
        break;
      case "dMy":
        [, day] = match;
        month = monthNameToNumber(match[2]);
        year = match[3];
        break;
      case "Mdy":
        month = monthNameToNumber(match[1]);
        day = match[2];
        year = match[3];
        break;
      case "ymd":
        [, year, month, day] = match;
        break;
      default:
        continue;
    }

    const d = parseInt(day);
    const m = parseInt(month);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }
  }

  return null;
}

function monthNameToNumber(name: string): string {
  const months: Record<string, string> = {
    jan: "01", january: "01",
    feb: "02", february: "02",
    mar: "03", march: "03",
    apr: "04", april: "04",
    may: "05",
    jun: "06", june: "06",
    jul: "07", july: "07",
    aug: "08", august: "08",
    sep: "09", september: "09",
    oct: "10", october: "10",
    nov: "11", november: "11",
    dec: "12", december: "12",
  };
  return months[name.toLowerCase()] || "01";
}

function extractTime(text: string): string | null {
  // 24h: 14:30, 14:30:22
  const match24 = text.match(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b/);
  if (match24) {
    const parts = match24[1].split(":");
    const h = parseInt(parts[0]);
    if (h >= 0 && h <= 23) return match24[1];
  }

  // 12h: 2:30 PM, 2:30PM
  const match12 = text.match(/\b(\d{1,2}:\d{2})\s*(AM|PM)\b/i);
  if (match12) {
    let h = parseInt(match12[1].split(":")[0]);
    const m = match12[1].split(":")[1];
    const period = match12[2].toUpperCase();
    if (period === "PM" && h !== 12) h += 12;
    if (period === "AM" && h === 12) h = 0;
    return `${h.toString().padStart(2, "0")}:${m}`;
  }

  return null;
}

/**
 * Total extraction handles many receipt label variations.
 */
function extractTotal(lines: string[]): number | null {
  const totalPatterns = [
    /\b(?:TOTAL|AMOUNT\s*DUE|GRAND\s*TOTAL|BALANCE\s*DUE|TOTAL\s*DUE|TOTAL\s*AMOUNT|NET\s*TOTAL|AMOUNT\s*PAYABLE|TO\s*PAY)\b[:\s]*[£$€]?\s*(\d+[.,]\d{2})/i,
    /[£$€]\s*(\d+[.,]\d{2})\s*(?:TOTAL|AMOUNT\s*DUE|GRAND\s*TOTAL)/i,
  ];

  // Search from bottom up — total is usually near the end
  for (let i = lines.length - 1; i >= 0; i--) {
    for (const pattern of totalPatterns) {
      const match = lines[i].match(pattern);
      if (match) {
        const value = parseFloat(match[1].replace(",", "."));
        if (value > 0 && value < 100000) return value;
      }
    }
  }

  // Fallback: find the largest monetary value near keywords
  const moneyRegex = /[£$€]\s*(\d+[.,]\d{2})/g;
  let maxValue = 0;
  for (const line of lines.slice(-10)) {
    let match;
    while ((match = moneyRegex.exec(line)) !== null) {
      const val = parseFloat(match[1].replace(",", "."));
      if (val > maxValue) maxValue = val;
    }
  }

  return maxValue > 0 ? maxValue : null;
}

function extractSubtotal(lines: string[]): number | null {
  const patterns = [
    /\b(?:SUBTOTAL|SUB\s*TOTAL|SUB-TOTAL|NET\s*AMOUNT)\b[:\s]*[£$€]?\s*(\d+[.,]\d{2})/i,
  ];

  for (const line of lines) {
    for (const pattern of patterns) {
      const match = line.match(pattern);
      if (match) {
        return parseFloat(match[1].replace(",", "."));
      }
    }
  }
  return null;
}

function extractTax(lines: string[]): number | null {
  const patterns = [
    /\b(?:VAT|TAX|GST|HST|SALES\s*TAX)\b[:\s]*[£$€]?\s*(\d+[.,]\d{2})/i,
  ];

  for (const line of lines) {
    for (const pattern of patterns) {
      const match = line.match(pattern);
      if (match) {
        return parseFloat(match[1].replace(",", "."));
      }
    }
  }
  return null;
}

function extractPaymentMethod(text: string): string | null {
  const methods: { pattern: RegExp; name: string }[] = [
    { pattern: /\b(?:VISA)\b/i, name: "Visa" },
    { pattern: /\b(?:MASTERCARD|MASTER\s*CARD|MC)\b/i, name: "Mastercard" },
    { pattern: /\b(?:AMEX|AMERICAN\s*EXPRESS)\b/i, name: "American Express" },
    { pattern: /\b(?:DEBIT\s*CARD|DEBIT)\b/i, name: "Debit Card" },
    { pattern: /\b(?:CREDIT\s*CARD|CREDIT)\b/i, name: "Credit Card" },
    { pattern: /\b(?:CONTACTLESS)\b/i, name: "Contactless" },
    { pattern: /\b(?:APPLE\s*PAY)\b/i, name: "Apple Pay" },
    { pattern: /\b(?:GOOGLE\s*PAY)\b/i, name: "Google Pay" },
    { pattern: /\b(?:CASH)\b/i, name: "Cash" },
  ];

  for (const { pattern, name } of methods) {
    if (pattern.test(text)) return name;
  }
  return null;
}

/**
 * Line item extraction using multiple heuristic strategies:
 * 1. Pattern: "ITEM NAME    QTY x PRICE    TOTAL"
 * 2. Pattern: "ITEM NAME    PRICE"
 * 3. Pattern: "QTY ITEM NAME PRICE"
 */
function extractLineItems(lines: string[]): LineItem[] {
  const items: LineItem[] = [];
  const skipPatterns = /\b(SUBTOTAL|SUB\s*TOTAL|TOTAL|TAX|VAT|CHANGE|CASH|VISA|MASTERCARD|DEBIT|CREDIT|BALANCE|AMOUNT|DISCOUNT|SAVINGS|LOYALTY|POINTS|CARD|PAYMENT|TENDER|THANK|RECEIPT|REFUND|RETURN)\b/i;

  for (const line of lines) {
    if (skipPatterns.test(line)) continue;

    let item: LineItem | null = null;

    // Pattern 1: "Item Name  2 x £1.50  £3.00" or "Item Name  2 @ 1.50  3.00"
    const qtyPriceMatch = line.match(
      /^(.+?)\s+(\d+)\s*[x@]\s*[£$€]?\s*(\d+[.,]\d{2})\s+[£$€]?\s*(\d+[.,]\d{2})$/i
    );
    if (qtyPriceMatch) {
      item = {
        name: qtyPriceMatch[1].trim(),
        quantity: parseInt(qtyPriceMatch[2]),
        unitPrice: parseFloat(qtyPriceMatch[3].replace(",", ".")),
        totalPrice: parseFloat(qtyPriceMatch[4].replace(",", ".")),
      };
    }

    // Pattern 2: "Item Name  £3.00" (single price, qty=1)
    if (!item) {
      const singlePriceMatch = line.match(
        /^(.{3,}?)\s{2,}[£$€]?\s*(\d+[.,]\d{2})$/
      );
      if (singlePriceMatch) {
        const name = singlePriceMatch[1].trim();
        // Skip if name looks like a header or metadata
        if (name.length >= 2 && !/^\d+$/.test(name) && !skipPatterns.test(name)) {
          const price = parseFloat(singlePriceMatch[2].replace(",", "."));
          item = {
            name,
            quantity: 1,
            unitPrice: price,
            totalPrice: price,
          };
        }
      }
    }

    // Pattern 3: "2  Item Name  3.00"
    if (!item) {
      const leadingQtyMatch = line.match(
        /^(\d+)\s+(.{3,}?)\s+[£$€]?\s*(\d+[.,]\d{2})$/
      );
      if (leadingQtyMatch) {
        const qty = parseInt(leadingQtyMatch[1]);
        if (qty >= 1 && qty <= 99) {
          const totalPrice = parseFloat(leadingQtyMatch[3].replace(",", "."));
          item = {
            name: leadingQtyMatch[2].trim(),
            quantity: qty,
            unitPrice: totalPrice / qty,
            totalPrice,
          };
        }
      }
    }

    if (item && item.totalPrice > 0 && item.totalPrice < 10000) {
      items.push(item);
    }
  }

  return items;
}

function detectCurrency(text: string): string {
  if (/£/.test(text)) return "GBP";
  if (/€/.test(text)) return "EUR";
  if (/\$/.test(text)) return "USD";
  return "GBP"; // UK default
}

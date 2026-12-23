import { join } from 'node:path';
import { buffer } from 'node:stream/consumers';
import { setImmediate } from 'node:timers/promises';
import PDFDocument from 'pdfkit';
import { type ExportOrder, reportCounts, reportDate, reportRow } from './order-report';

const ink = '#163C3A';
const muted = '#4F6664';
const green = '#006B5D';
const font = join(__dirname, 'fonts', 'Vazirmatn-Bold.ttf');
const amount = new Intl.NumberFormat('en-US');
const features: ('liga' | 'kern')[] = ['liga', 'kern'];
const widths = [30, 180, 95, 38, 89, 103];
const headings = [
  'ردیف',
  'نام کالا و زمان ثبت',
  'وضعیت و تماس',
  'تعداد',
  'قیمت واحد',
  'جمع به ریال',
];

// Fontkit shapes one script per run. Keep Latin model names and digit groups intact
// while laying out the surrounding Persian text from the right edge.
function runs(value: string) {
  const tokens =
    value.match(/[a-zA-Z0-9۰-۹٠-٩]+(?:[ /.,+:-][a-zA-Z0-9۰-۹٠-٩]+)*|[^a-zA-Z0-9۰-۹٠-٩]+/gu) ?? [];
  if (!/\p{Script=Arabic}/u.test(value)) return [value];
  return tokens
    .reverse()
    .map((token) => token.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15)));
}

function wrap(doc: PDFKit.PDFDocument, title: string, width: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (doc.widthOfString(next, { features }) <= width) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (doc.widthOfString(line + ch, { features }) > width) {
        lines.push(line);
        line = '';
      }
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function ordersPdf(orders: ExportOrder[]) {
  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    autoFirstPage: false,
    font,
    lang: 'fa-IR',
    info: { Title: 'گزارش درخواست‌های سفارش', Author: 'دکان‌لینک' },
  });
  const result = buffer(doc);
  const counts = reportCounts(orders);
  const now = reportDate(new Date());
  let page = 0;
  let y = 0;
  const right = 565;
  const text = (
    value: string,
    end: number,
    top: number,
    width: number,
    size: number,
    color = ink,
    center = false,
  ) => {
    doc.fontSize(size).fillColor(color);
    const parts = runs(value);
    const measure = () =>
      parts.reduce((sum, part) => sum + doc.widthOfString(part, { features }), 0);
    const actual = measure();
    if (actual > width) doc.fontSize((size * width) / actual);
    const length = measure();
    let x = end - length - (center ? (width - length) / 2 : 0);
    for (const part of parts) {
      doc.text(part, x, top, { lineBreak: false, features });
      x += doc.widthOfString(part, { features });
    }
  };

  function nextPage() {
    doc.addPage();
    page++;
    doc.roundedRect(30, 26, 535, 58, 9).fill(ink);
    text('گزارش درخواست‌های سفارش', 548, 37, 310, 18, '#FFFFFF');
    text('دکان‌لینک', 153, 34, 123, 15, '#A6F3DA', true);
    text(now.date + '   ' + now.time, 153, 57, 123, 10, '#FFFFFF', true);
    const summary: [string, number][] = [
      ['همه درخواست‌ها', orders.length],
      ['در انتظار', counts.pending],
      ['تأیید شده', counts.confirmed],
      ['رد شده', counts.rejected],
    ];
    summary.forEach(([label, count], i) => {
      const end = right - i * 135;
      doc.roundedRect(end - 130, 93, 130, 32, 5).fill('#ECF5F2');
      text(label, end - 9, 100, 79, 10, muted);
      text(String(count), end - 93, 97, 32, 14, green, true);
    });
    y = 137;
    doc.rect(30, y, 535, 27).fill(green);
    let end = right;
    headings.forEach((value, i) => {
      text(value, end - 4, y + 5, widths[i] - 8, 10, '#FFFFFF', i !== 1);
      end -= widths[i];
    });
    y += 27;
    doc.rect(30, 792, 535, 0.8).fill('#CFDFD9');
    text(
      'مبالغ به ریال و زمان‌ها به وقت تهران است. ثبت درخواست به معنی پرداخت نیست.',
      right,
      799,
      425,
      9,
      muted,
    );
    text('صفحه', 92, 799, 36, 9, muted);
    text(String(page), 55, 799, 24, 9, green, true);
  }

  try {
    nextPage();
    if (orders.length === 0)
      text('هنوز درخواستی ثبت نشده است.', right, y + 21, 535, 12, muted, true);
    for (const [index, order] of orders.entries()) {
      const row = reportRow(order);
      doc.fontSize(11);
      const lines = wrap(doc, row.title, widths[1] - 12);
      const height = 33 + Math.max(lines.length, 1) * 17;
      if (y + height > 782) {
        await setImmediate();
        nextPage();
      }
      if (index % 2) doc.rect(30, y, 535, height).fill('#F1F7F5');
      const middle = y + height / 2;
      text(String(index + 1), right - 3, middle - 8, 24, 10, muted, true);
      lines.forEach((line, i) => text(line, 529, y + 6 + 17 * i, widths[1] - 12, 11));
      text(row.date + '    ' + row.time, 529, y + height - 23, widths[1] - 12, 10, muted);
      const statusColor = { pending: '#885C1F', confirmed: green, rejected: '#9B382E' }[
        order.status
      ];
      text(row.status, 350, middle - 19, 85, 10, statusColor, true);
      text(row.phone, 350, middle, 85, 11, ink, true);
      text(String(row.quantity), 256, middle - 9, 30, 11, ink, true);
      text(amount.format(row.unit), 218, middle - 8, 81, 10, ink, true);
      text(amount.format(row.total), 129, middle - 9, 95, 11, green, true);
      y += height;
      doc.rect(30, y - 0.5, 535, 0.5).fill('#DCE7E3');
    }
    doc.end();
  } catch (error) {
    doc.destroy(error instanceof Error ? error : new Error('Report rendering failed'));
  }
  return result;
}

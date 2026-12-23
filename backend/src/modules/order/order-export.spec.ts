import { strFromU8, unzipSync } from 'fflate';
import { type ExportOrder, reportRow } from './order-report';
import { ordersWorkbook } from './order-workbook';
import { ordersPdf } from './order-pdf';

const example: ExportOrder = {
  id: 'example',
  quantity: 3,
  productTitle: '=1+2 & <item> "کاسه" _x0041_',
  contactPhone: '+989000000001',
  priceAmount: 125000,
  priceCurrency: 'IRR',
  status: 'confirmed',
  createdAt: new Date('2026-03-20T21:15:00Z'),
};

describe('Merchant reports', () => {
  it('uses the Tehran calendar, local phone text and exact integer arithmetic', () => {
    expect(reportRow(example)).toMatchObject({
      date: '1405/01/01',
      time: '00:45',
      phone: '09000000001',
      status: 'تأیید شده',
      total: 375000n,
    });
    expect(reportRow({ ...example, quantity: 99, priceAmount: 999999999999999 }).total).toBe(
      98999999999999901n,
    );
  });

  it('creates a right-to-left filtered spreadsheet without evaluating imported titles', () => {
    const workbook = unzipSync(
      ordersWorkbook([example, { ...example, quantity: 99, priceAmount: 999999999999999 }]),
    );
    const sheet = strFromU8(workbook['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('rightToLeft="1"');
    expect(sheet).toContain('state="frozen"');
    expect(sheet).toContain('<autoFilter ref="A3:J5"');
    expect(sheet).toContain('=1+2 &amp; &lt;item&gt;');
    expect(sheet).toContain('_x005F_x0041_');
    expect(sheet).toContain('09000000001</t>');
    expect(sheet).toContain('<v>125000</v>');
    expect(sheet).toContain('<f>E4*F4</f><v>375000</v>');
    expect(sheet).toContain('98999999999999901</t>');
    expect(sheet).not.toContain('<f>=');
    expect(Object.keys(workbook).some((name) => /macro|externalLinks|vba/i.test(name))).toBe(false);
  });

  it('creates printable embedded-font PDFs for empty and multi-page reports with long titles', async () => {
    const empty = (await ordersPdf([])).toString('latin1');
    expect(empty).toMatch(/^%PDF-/);
    expect(empty.match(/\/Type \/Page\b/g)).toHaveLength(1);
    const many = Array.from({ length: 22 }, () => ({
      ...example,
      productTitle: 'لیوان دوجداره Blue 12 ' + 'ک'.repeat(150),
    }));
    const pdf = (await ordersPdf(many)).toString('latin1');
    expect(pdf).toContain('/FontFile2');
    expect(pdf.match(/\/Type \/Page\b/g)?.length).toBeGreaterThan(1);
    expect(pdf.trim()).toMatch(/%%EOF$/);
  });
});

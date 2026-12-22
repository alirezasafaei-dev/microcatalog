import { strToU8, zipSync } from 'fflate';
import { type ExportOrder, reportCounts, reportDate, reportRow } from './order-report';

const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const types = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const headers = [
  'ردیف',
  'تاریخ شمسی',
  'ساعت تهران',
  'نام کالا',
  'تعداد',
  'فی (ریال)',
  'جمع (ریال)',
  'تماس خریدار',
  'وضعیت',
  'شناسه درخواست',
];

function text(ref: string, value: string, style: number) {
  // Excel also interprets _xHHHH_ escapes. Keep all user values literal, even if they start with "=".
  const safe = value
    .replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${safe}</t></is></c>`;
}

function numberCell(ref: string, value: number, style: number) {
  return `<c r="${ref}" s="${style}"><v>${value}</v></c>`;
}

function dataRow(order: ExportOrder, index: number) {
  const row = reportRow(order);
  const n = index + 4;
  const style = n % 2 === 0 ? 4 : 8;
  // Excel rounds numbers after 15 significant digits. Preserve exceptional totals as text.
  const total =
    row.total > 999999999999999n
      ? text('G' + n, String(row.total), style + 3)
      : `<c r="G${n}" s="${style + 2}"><f>E${n}*F${n}</f><v>${row.total}</v></c>`;
  const cells = [
    numberCell('A' + n, index + 1, style),
    text('B' + n, row.date, style + 3),
    text('C' + n, row.time, style + 3),
    text('D' + n, row.title, style + 1),
    numberCell('E' + n, row.quantity, style),
    numberCell('F' + n, row.unit, style + 2),
    total,
    text('H' + n, row.phone, style + 3),
    text('I' + n, row.status, style),
    text('J' + n, row.id, style + 3),
  ];
  return `<row r="${n}" ht="${Math.max(28, 19 * Math.ceil(row.title.length / 30))}" customHeight="1">${cells.join('')}</row>`;
}

function sheet(orders: ExportOrder[]) {
  const columns = [10, 18, 16, 44, 11, 25, 28, 20, 18, 46].map(
    (width, index) =>
      `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
  );
  const labels = headers.map((header, i) => text(String.fromCharCode(65 + i) + '3', header, 3));
  const counts = reportCounts(orders);
  const { date, time } = reportDate(new Date());
  const title = `درخواست‌های سفارش  |  دکان‌لینک    •    ${date}   ${time}`;
  const detail = `همه  ${orders.length}      در انتظار  ${counts.pending}      تأیید شده  ${counts.confirmed}      رد شده  ${counts.rejected}      •      مبالغ به ریال‌اند و نشان‌دهندهٔ پرداخت نیستند.`;
  return `<worksheet xmlns="${main}">
    <sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
    <dimension ref="A1:J${orders.length + 3}"/>
    <sheetViews><sheetView workbookViewId="0" rightToLeft="1" showGridLines="0">
      <pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/>
    </sheetView></sheetViews>
    <cols>${columns.join('')}</cols>
    <sheetData>
      <row r="1" ht="36" customHeight="1">${text('A1', title, 1)}</row>
      <row r="2" ht="28" customHeight="1">${text('A2', detail, 2)}</row>
      <row r="3" ht="28" customHeight="1">${labels.join('')}</row>
      ${orders.map(dataRow).join('')}
    </sheetData>
    <autoFilter ref="A3:J${orders.length + 3}"/>
    <mergeCells count="2"><mergeCell ref="A1:J1"/><mergeCell ref="A2:J2"/></mergeCells>
    <pageMargins left="0.3" right="0.3" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>
    <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
  </worksheet>`;
}

function styles() {
  const fonts = [
    ['183937', 11],
    ['FFFFFF', 15],
    ['FFFFFF', 11],
  ].map(
    ([color, size], i) =>
      `<font>${i ? '<b/>' : ''}<sz val="${size}"/><color rgb="FF${color}"/><name val="Tahoma"/></font>`,
  );
  const fills = ['103F3B', 'DFF2EB', '146459', 'F1F7F5'].map(
    (color) =>
      `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`,
  );
  const format = (font: number, fill: number, num = 0, right = false) =>
    `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyFont="1" applyFill="1" applyNumberFormat="1" applyAlignment="1">
      <alignment horizontal="${right ? 'right' : 'center'}" vertical="center" readingOrder="${num === 49 ? 1 : 2}" wrapText="${right ? 1 : 0}"/></xf>`;
  const cells = [format(0, 0), format(1, 2, 0, true), format(0, 3, 0, true), format(2, 4)];
  for (const fill of [0, 5])
    cells.push(format(0, fill), format(0, fill, 0, true), format(0, fill, 3), format(0, fill, 49));
  return `<styleSheet xmlns="${main}">
    <fonts count="3">${fonts.join('')}</fonts>
    <fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fills.join('')}</fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="${cells.length}">${cells.join('')}</cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`;
}

export function ordersWorkbook(orders: ExportOrder[]) {
  const relationships = 'http://schemas.openxmlformats.org/package/2006/relationships';
  return Buffer.from(
    zipSync(
      {
        '[Content_Types].xml':
          strToU8(`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${types}.sheet.main+xml"/>
      <Override PartName="/xl/styles.xml" ContentType="${types}.styles+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${types}.worksheet+xml"/>
    </Types>`),
        '_rels/.rels': strToU8(`<Relationships xmlns="${relationships}">
      <Relationship Id="rId1" Type="${office}/officeDocument" Target="xl/workbook.xml"/>
    </Relationships>`),
        'xl/workbook.xml': strToU8(`<workbook xmlns="${main}" xmlns:r="${office}">
      <sheets><sheet name="سفارش‌ها" sheetId="1" r:id="rId1"/></sheets>
      <definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'سفارش‌ها'!$1:$3</definedName></definedNames>
    </workbook>`),
        'xl/_rels/workbook.xml.rels': strToU8(`<Relationships xmlns="${relationships}">
      <Relationship Id="rId1" Type="${office}/worksheet" Target="worksheets/sheet1.xml"/>
      <Relationship Id="rId2" Type="${office}/styles" Target="styles.xml"/>
    </Relationships>`),
        'xl/styles.xml': strToU8(styles()),
        'xl/worksheets/sheet1.xml': strToU8(sheet(orders)),
      },
      { level: 4 },
    ),
  );
}

import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';

export async function sendExcelExport(res, { sheetName = 'Report', filename = 'export.xlsx', columns, rows }) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(sheetName);
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width || 20 }));
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  await wb.xlsx.write(res);
  res.end();
}

export function sendPdfExport(res, { title = 'Techvant Construction ERP Report', filename = 'report.pdf', columns, rows }) {
  const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'landscape' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  doc.pipe(res);

  doc.fontSize(16).fillColor('#141D2B').text('Techvant Infra Pvt. Ltd. — Construction ERP');
  doc.fontSize(12).fillColor('#1D4ED8').text(title);
  doc.moveDown(0.5);
  doc.fontSize(9).fillColor('#475569').text(`Generated at: ${new Date().toISOString()}`);
  doc.moveDown(1);

  const headers = columns.map((c) => c.header).join('  |  ');
  doc.fontSize(9).fillColor('#0F172A').text(headers);
  doc.moveTo(36, doc.y + 2).lineTo(800, doc.y + 2).stroke('#CBD5E1');
  doc.moveDown(0.5);

  rows.forEach((row) => {
    const line = columns.map((c) => String(row[c.key] ?? '-')).join('  |  ');
    doc.fontSize(8.5).fillColor('#1E293B').text(line);
    doc.moveDown(0.25);
  });

  doc.end();
}

export async function generateQrDataUrl(text) {
  return QRCode.toDataURL(String(text), { width: 256, margin: 1 });
}

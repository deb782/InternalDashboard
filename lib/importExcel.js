import * as XLSX from 'xlsx';
import { withTransaction } from '@/lib/db';

const MAX_ROWS_PER_SHEET = 5000;

function sheetToRows(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  return rows.slice(0, MAX_ROWS_PER_SHEET);
}

function str(v) { return (v === undefined || v === null) ? '' : String(v).trim(); }
function num(v) {
  if (v === undefined || v === null || v === '') return 0;
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

// Excel may give dates as JS Date objects (when cellDates is set) or as strings.
function parseDate(v) {
  if (!v) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const d = new Date(v);
  if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

export async function importWorkbookBuffer(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });

  const projectRows = sheetToRows(workbook, 'Projects');
  const unitRows = sheetToRows(workbook, 'Units');
  const stockRows = sheetToRows(workbook, 'StockItems');

  const summary = {
    projectsCreated: 0, projectsExisting: 0,
    unitsCreated: 0, unitsSkipped: 0,
    stockItemsCreated: 0, stockItemsSkipped: 0,
    errors: [],
  };

  await withTransaction(async (client) => {
    // Build a name -> id map seeded with everything already in the DB.
    const { rows: existingProjects } = await client.query('SELECT id, name FROM projects');
    const projectMap = new Map(existingProjects.map((p) => [p.name.toLowerCase(), p.id]));

    for (const [i, row] of projectRows.entries()) {
      const name = str(row['Name'] || row['Project Name']);
      const location = str(row['Location']);
      if (!name) {
        summary.errors.push({ sheet: 'Projects', row: i + 2, message: 'Missing project name.' });
        continue;
      }
      const key = name.toLowerCase();
      if (projectMap.has(key)) {
        summary.projectsExisting++;
        continue;
      }
      const { rows } = await client.query(
        'INSERT INTO projects (name, location) VALUES ($1, $2) RETURNING id',
        [name, location || null]
      );
      projectMap.set(key, rows[0].id);
      summary.projectsCreated++;
    }

    // Units also implicitly reference a project by name; auto-create the
    // project if it wasn't listed on the Projects sheet.
    for (const [i, row] of unitRows.entries()) {
      const projectName = str(row['Project Name'] || row['Project']);
      const unitNo = str(row['Unit No'] || row['Unit Number']);
      const type = str(row['Type']);
      const sizeSqft = num(row['Size (sqft)'] || row['Size']);
      const saleValue = num(row['Sale Value'] || row['Rate'] || row['Sale Value (Rate)']);
      const status = str(row['Status']) || 'Available';
      const buyer = str(row['Buyer']);
      const saleDate = parseDate(row['Sale Date']);
      const received = num(row['Received']);

      if (!projectName || !unitNo || !type) {
        summary.errors.push({ sheet: 'Units', row: i + 2, message: 'Missing project name, unit no, or type.' });
        continue;
      }
      const key = projectName.toLowerCase();
      let projectId = projectMap.get(key);
      if (!projectId) {
        const { rows } = await client.query(
          'INSERT INTO projects (name) VALUES ($1) RETURNING id',
          [projectName]
        );
        projectId = rows[0].id;
        projectMap.set(key, projectId);
        summary.projectsCreated++;
      }

      const existing = await client.query(
        'SELECT id FROM units WHERE project_id = $1 AND unit_no = $2',
        [projectId, unitNo]
      );
      if (existing.rows.length > 0) {
        summary.unitsSkipped++;
        continue;
      }

      const isSold = status.toLowerCase() === 'sold';
      await client.query(
        `INSERT INTO units (project_id, unit_no, type, size_sqft, sale_value, status, buyer, sale_date, received)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          projectId, unitNo, type, sizeSqft, saleValue,
          isSold ? 'Sold' : 'Available',
          isSold ? (buyer || 'Unnamed Buyer') : null,
          isSold ? (saleDate || new Date().toISOString().slice(0, 10)) : null,
          isSold ? Math.min(received, saleValue) : 0,
        ]
      );
      summary.unitsCreated++;
    }

    for (const [i, row] of stockRows.entries()) {
      const projectName = str(row['Project Name'] || row['Project']);
      const name = str(row['Item Name'] || row['Name']);
      const uom = str(row['UOM'] || row['Unit of Measure']);
      const opening = num(row['Opening Stock'] || row['Opening']);

      if (!projectName || !name || !uom) {
        summary.errors.push({ sheet: 'StockItems', row: i + 2, message: 'Missing project name, item name, or UOM.' });
        continue;
      }
      const key = projectName.toLowerCase();
      let projectId = projectMap.get(key);
      if (!projectId) {
        const { rows } = await client.query('INSERT INTO projects (name) VALUES ($1) RETURNING id', [projectName]);
        projectId = rows[0].id;
        projectMap.set(key, projectId);
        summary.projectsCreated++;
      }

      const existing = await client.query(
        'SELECT id FROM stock_items WHERE project_id = $1 AND name = $2',
        [projectId, name]
      );
      if (existing.rows.length > 0) {
        summary.stockItemsSkipped++;
        continue;
      }

      await client.query(
        'INSERT INTO stock_items (project_id, name, uom, opening) VALUES ($1, $2, $3, $4)',
        [projectId, name, uom, opening]
      );
      summary.stockItemsCreated++;
    }
  });

  return summary;
}

export function buildTemplateWorkbook() {
  const workbook = XLSX.utils.book_new();

  const projectsSheet = XLSX.utils.json_to_sheet([
    { Name: 'Green Valley Residency – Phase 1', Location: 'Pune' },
    { Name: 'Sunrise Business Towers', Location: 'Nagpur' },
  ]);
  XLSX.utils.book_append_sheet(workbook, projectsSheet, 'Projects');

  const unitsSheet = XLSX.utils.json_to_sheet([
    {
      'Project Name': 'Green Valley Residency – Phase 1', 'Unit No': 'A101', Type: '2BHK',
      'Size (sqft)': 950, 'Sale Value': 5500000, Status: 'Available', Buyer: '', 'Sale Date': '', Received: 0,
    },
    {
      'Project Name': 'Green Valley Residency – Phase 1', 'Unit No': 'A102', Type: '2BHK',
      'Size (sqft)': 950, 'Sale Value': 5500000, Status: 'Sold', Buyer: 'Rohan Mehta', 'Sale Date': '2026-01-15', Received: 3000000,
    },
  ]);
  XLSX.utils.book_append_sheet(workbook, unitsSheet, 'Units');

  const stockSheet = XLSX.utils.json_to_sheet([
    { 'Project Name': 'Green Valley Residency – Phase 1', 'Item Name': 'Cement', UOM: 'Bags', 'Opening Stock': 500 },
  ]);
  XLSX.utils.book_append_sheet(workbook, stockSheet, 'StockItems');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

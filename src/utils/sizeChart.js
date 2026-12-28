// Pure helpers for the size-chart matrix editor.
//
// Matrix state shape:
//   columns: [{ key, id?, client_key?, label, unit, is_active }]
//   rows:    [{ key, id?, client_key?, size_label, age_range, is_active }]
//   cells:   { "<rowKey>|<colKey>": { id?, value } }  (value: string)
//
// Persisted items carry a database `id`; new items carry a
// request-scoped `client_key` (never persisted anywhere). The payload
// builder below is the single place that translates editor state into
// the Phase 2 nested-write contract, so components never serialize
// arbitrary state.

let clientKeyCounter = 0;

export function makeClientKey(prefix = "new") {
  clientKeyCounter += 1;
  const random =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${clientKeyCounter}_${random}`;
}

export function cellKey(rowKey, colKey) {
  return `${rowKey}|${colKey}`;
}

// Convert a GET chart response into editor state.
export function chartToMatrixState(chart) {
  const columns = (chart.columns || []).map((column) => ({
    key: `id:${column.id}`,
    id: column.id,
    label: column.label || "",
    unit: column.unit || "cm",
    is_active: column.is_active !== false,
  }));
  const rows = (chart.rows || []).map((row) => ({
    key: `id:${row.id}`,
    id: row.id,
    size_label: row.size_label || "",
    age_range: row.age_range || "",
    is_active: row.is_active !== false,
  }));
  const colKeyById = new Map(columns.map((c) => [c.id, c.key]));
  const rowKeyById = new Map(rows.map((r) => [r.id, r.key]));
  const cells = {};
  for (const cell of chart.cells || []) {
    const rowKey = rowKeyById.get(cell.row);
    const colKey = colKeyById.get(cell.column);
    if (!rowKey || !colKey) continue;
    cells[cellKey(rowKey, colKey)] = {
      id: cell.id,
      value: cell.value === null || cell.value === undefined ? "" : String(cell.value),
    };
  }
  return { columns, rows, cells };
}

function rowPayload(row) {
  const base = {
    size_label: row.size_label.trim(),
    age_range: row.age_range || "",
    is_active: row.is_active !== false,
  };
  return row.id ? { id: row.id, ...base } : { client_key: row.client_key, ...base };
}

function columnPayload(column) {
  const base = {
    label: column.label.trim(),
    unit: column.unit || "cm",
    is_active: column.is_active !== false,
  };
  return column.id
    ? { id: column.id, ...base }
    : { client_key: column.client_key, ...base };
}

function rowReference(row) {
  return row.id ? { row: row.id } : { row_key: row.client_key };
}

function columnReference(column) {
  return column.id ? { column: column.id } : { column_key: column.client_key };
}

// Build the POST/PATCH payload. All three collections are always
// supplied intentionally: for PATCH that means complete desired
// membership/ordering (backend semantics), never accidental omission.
// Array order is the submitted order; the backend assigns sequential
// display_order values from it. Cells never carry a `chart` field.
export function buildSizeChartPayload({ chart, columns, rows, cells }) {
  const cellPayloads = [];
  for (const row of rows) {
    for (const column of columns) {
      const entry = cells[cellKey(row.key, column.key)];
      if (!entry) continue;
      const value =
        entry.value === "" || entry.value === null || entry.value === undefined
          ? null
          : String(entry.value).trim() === ""
            ? null
            : String(entry.value).trim();
      cellPayloads.push({
        ...(entry.id ? { id: entry.id } : {}),
        ...rowReference(row),
        ...columnReference(column),
        value,
        is_active: true,
      });
    }
  }
  return {
    name: chart.name.trim(),
    slug: chart.slug.trim(),
    description: chart.description || "",
    is_active: chart.is_active !== false,
    columns: columns.map(columnPayload),
    rows: rows.map(rowPayload),
    cells: cellPayloads,
  };
}

// Client-side sanity checks mirroring backend uniqueness rules.
// Returns a list of human-readable problems (empty when valid).
export function validateMatrix(columns, rows) {
  const problems = [];
  const seenLabels = new Set();
  columns.forEach((column, index) => {
    const label = (column.label || "").trim();
    if (!label) problems.push(`Column ${index + 1} needs a label.`);
    else if (seenLabels.has(label.toLowerCase()))
      problems.push(`Duplicate column label "${label}".`);
    seenLabels.add(label.toLowerCase());
  });
  const seenSizes = new Set();
  rows.forEach((row, index) => {
    const label = (row.size_label || "").trim();
    if (!label) problems.push(`Row ${index + 1} needs a size label.`);
    else if (seenSizes.has(label.toLowerCase()))
      problems.push(`Duplicate row size label "${label}".`);
    seenSizes.add(label.toLowerCase());
  });
  return problems;
}

// Flatten nested API error bodies into displayable field messages:
// { name: [...], cells: [...] } -> ["name: msg", ...]
export function flattenApiErrors(data) {
  if (!data || typeof data !== "object") return [];
  const messages = [];
  const walk = (value, prefix) => {
    if (Array.isArray(value)) {
      value.forEach((item) => walk(item, prefix));
    } else if (value && typeof value === "object") {
      Object.entries(value).forEach(([key, val]) =>
        walk(val, prefix ? `${prefix}.${key}` : key)
      );
    } else if (value !== undefined && value !== null && value !== "") {
      messages.push(prefix ? `${prefix}: ${value}` : String(value));
    }
  };
  walk(data, "");
  return messages;
}

export function getApiErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (typeof data?.detail === "string") return data.detail;
  const messages = flattenApiErrors(data);
  return messages.length ? messages.join(" ") : fallback;
}

// Depth (ancestor count) of a category within a flat list, for
// hierarchical display.
export function categoryDepth(category, byId) {
  let depth = 0;
  let current = category;
  const guard = new Set();
  while (current?.parent && byId.has(current.parent) && !guard.has(current.id)) {
    guard.add(current.id);
    depth += 1;
    current = byId.get(current.parent);
  }
  return depth;
}

// Nearest explicitly assigned chart for a category by walking parents
// (display hint only; resolution itself is server-side).
export function inheritedChartName(category, byId, chartsById) {
  let current = category?.parent ? byId.get(category.parent) : null;
  const guard = new Set();
  while (current && !guard.has(current.id)) {
    guard.add(current.id);
    if (current.size_chart && chartsById.has(current.size_chart)) {
      return chartsById.get(current.size_chart).name;
    }
    current = current.parent ? byId.get(current.parent) : null;
  }
  return null;
}

import test from "node:test";
import assert from "node:assert/strict";

import {
  buildSizeChartPayload,
  categoryDepth,
  chartToMatrixState,
  flattenApiErrors,
  inheritedChartName,
  validateMatrix,
} from "./sizeChart.js";

const chartMeta = {
  name: "Kids Dresses",
  slug: "kids-dresses",
  description: "Standard",
  is_active: true,
};

test("create payload references new rows/columns by client_key only", () => {
  const payload = buildSizeChartPayload({
    chart: chartMeta,
    columns: [
      { key: "new:col1", client_key: "col1", label: "Chest", unit: "cm", is_active: true },
    ],
    rows: [
      { key: "new:row1", client_key: "row1", size_label: "12", age_range: "1-2Y", is_active: true },
    ],
    cells: { "new:row1|new:col1": { value: "20.00" } },
  });

  assert.equal(payload.rows[0].client_key, "row1");
  assert.equal("id" in payload.rows[0], false);
  assert.equal(payload.columns[0].client_key, "col1");
  assert.deepEqual(payload.cells, [
    { row_key: "row1", column_key: "col1", value: "20.00", is_active: true },
  ]);
  assert.equal("chart" in payload.cells[0], false);
  assert.equal("display_order" in payload.rows[0], false);
});

test("edit payload mixes existing IDs and new client keys, preserving cell IDs and order", () => {
  const payload = buildSizeChartPayload({
    chart: chartMeta,
    columns: [
      { key: "id:9", id: 9, label: "Waist", unit: "cm", is_active: true },
      { key: "new:col2", client_key: "col2", label: "Hip", unit: "cm", is_active: true },
    ],
    rows: [
      { key: "id:21", id: 21, size_label: "14", age_range: "2-3Y", is_active: true },
      { key: "new:row2", client_key: "row2", size_label: "16", age_range: "3-4Y", is_active: true },
    ],
    cells: {
      "id:21|id:9": { id: 77, value: "19.5" },
      "new:row2|new:col2": { value: "" },
      "id:21|new:col2": { value: "23" },
    },
  });

  // Submitted order is preserved exactly (backend assigns display_order).
  assert.deepEqual(
    payload.rows.map((row) => row.id || row.client_key),
    [21, "row2"]
  );
  assert.deepEqual(payload.rows[0], {
    id: 21,
    size_label: "14",
    age_range: "2-3Y",
    is_active: true,
  });
  assert.deepEqual(payload.cells, [
    { id: 77, row: 21, column: 9, value: "19.5", is_active: true },
    { row: 21, column_key: "col2", value: "23", is_active: true },
    { row_key: "row2", column_key: "col2", value: null, is_active: true },
  ]);
  for (const cell of payload.cells) {
    assert.equal("chart" in cell, false);
    assert.equal(Boolean(cell.row) !== Boolean(cell.row_key), true);
    assert.equal(Boolean(cell.column) !== Boolean(cell.column_key), true);
  }
});

test("chartToMatrixState round-trips a GET response into editor state", () => {
  const state = chartToMatrixState({
    columns: [{ id: 9, label: "Waist", unit: "cm", is_active: true }],
    rows: [{ id: 21, size_label: "14", age_range: "2-3Y", is_active: true }],
    cells: [{ id: 77, row: 21, column: 9, value: "19.50", is_active: true }],
  });
  assert.equal(state.rows[0].key, "id:21");
  assert.equal(state.columns[0].key, "id:9");
  assert.deepEqual(state.cells["id:21|id:9"], { id: 77, value: "19.50" });

  const payload = buildSizeChartPayload({
    chart: chartMeta,
    ...state,
  });
  assert.equal(payload.cells[0].id, 77);
  assert.equal(payload.cells[0].row, 21);
});

test("validateMatrix flags duplicate and missing labels", () => {
  const problems = validateMatrix(
    [
      { label: "Chest", unit: "cm" },
      { label: "chest", unit: "cm" },
      { label: "", unit: "cm" },
    ],
    [
      { size_label: "12", age_range: "" },
      { size_label: "12", age_range: "" },
    ]
  );
  assert.equal(problems.length, 3);
});

test("flattenApiErrors surfaces nested field errors", () => {
  const messages = flattenApiErrors({
    cells: [{ row_key: ["Unknown or omitted row_key 'x'."] }],
    name: ["This field is required."],
  });
  assert.deepEqual(messages, [
    "cells.row_key: Unknown or omitted row_key 'x'.",
    "name: This field is required.",
  ]);
});

test("category hierarchy helpers compute depth and inherited chart", () => {
  const byId = new Map([
    [1, { id: 1, parent: null, size_chart: 50 }],
    [2, { id: 2, parent: 1, size_chart: null }],
    [3, { id: 3, parent: 2, size_chart: null }],
  ]);
  const chartsById = new Map([[50, { id: 50, name: "Ancestor Chart" }]]);
  assert.equal(categoryDepth(byId.get(3), byId), 2);
  assert.equal(inheritedChartName(byId.get(3), byId, chartsById), "Ancestor Chart");
  assert.equal(inheritedChartName(byId.get(1), byId, chartsById), null);
});

import { useEffect, useMemo, useState } from "react";

import {
  Header,
  Panel,
} from "../components/UI";

import { inventoryApi } from "../services/api";


export default function Inventory() {

  const [inventory, setInventory] = useState([]);

  const [pagination, setPagination] = useState({
    count: 0,
    next: null,
    previous: null,
  });

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const [search, setSearch] = useState("");

  const [stockFilter, setStockFilter] = useState("");

  const [page, setPage] = useState(1);

  const [editingId, setEditingId] = useState(null);

  const [stockValue, setStockValue] = useState("");

  const [saving, setSaving] = useState(false);


  // =========================================================
  // LOAD INVENTORY
  // =========================================================

  const loadInventory = async () => {

    try {

      setLoading(true);
      setError("");

      const response =
        await inventoryApi.list({
          page,
          search,
          stock_filter: stockFilter,
        });

      const data =
        Array.isArray(response.data)
          ? response.data
          : response.data?.results || [];

      setInventory(data);

      setPagination(
        Array.isArray(response.data)
          ? {
              count: data.length,
              next: null,
              previous: null,
            }
          : {
              count: response.data.count || 0,
              next: response.data.next || null,
              previous: response.data.previous || null,
            }
      );

    } catch (err) {

      console.error(
        "INVENTORY LOAD ERROR:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.detail ||
        "Unable to load inventory."
      );

    } finally {

      setLoading(false);

    }
  };


  useEffect(() => {
    loadInventory();
  }, [page, search, stockFilter]);

  // Reset to page 1 when search or stock filter changes.
  useEffect(() => {
    setPage(1);
  }, [search, stockFilter]);


  // =========================================================
  // INVENTORY COUNTS
  // =========================================================
  // NOTE: These counts reflect only the currently loaded page of inventory,
  // not database-wide totals. Use the dashboard stats endpoint for global counts.
  // =========================================================

  const counts = useMemo(() => {

    const total = inventory.length;

    const inStock = inventory.filter(
      (item) =>
        Number(item.stock) > 5
    ).length;

    const lowStock = inventory.filter(
      (item) =>
        Number(item.stock) > 0 &&
        Number(item.stock) <= 5
    ).length;

    const outOfStock = inventory.filter(
      (item) =>
        Number(item.stock) <= 0
    ).length;

    return {
      total,
      inStock,
      lowStock,
      outOfStock,
    };

  }, [inventory]);


  // =========================================================
  // FILTER + SEARCH
  // =========================================================
  // Search and stock filtering are now handled server-side.
  // `inventory` already holds the filtered, paginated page of results.


  // =========================================================
  // START EDIT
  // =========================================================

  const startEditing = (item) => {

    setEditingId(item.id);

    setStockValue(
      String(item.stock ?? 0)
    );

  };


  // =========================================================
  // CANCEL EDIT
  // =========================================================

  const cancelEditing = () => {

    setEditingId(null);

    setStockValue("");

  };


  // =========================================================
  // SAVE STOCK
  // =========================================================

  const saveStock = async (id) => {

    const value =
      Number(stockValue);


    if (
      stockValue === "" ||
      !Number.isInteger(value) ||
      value < 0
    ) {

      setError(
        "Stock must be a whole number greater than or equal to 0."
      );

      return;

    }


    try {

      setSaving(true);
      setError("");

      const response =
        await inventoryApi.update(
          id,
          {
            stock: value,
          }
        );


      // -----------------------------------------------------
      // UPDATE LOCAL STATE
      // -----------------------------------------------------

      setInventory(
        (current) =>
          current.map(
            (item) =>
              item.id === id
                ? response.data
                : item
          )
      );


      cancelEditing();

    } catch (err) {

      console.error(
        "INVENTORY UPDATE ERROR:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.detail ||
        err.response?.data?.stock?.[0] ||
        "Unable to update stock."
      );

    } finally {

      setSaving(false);

    }

  };


  // =========================================================
  // STATUS
  // =========================================================

  const getStatus = (item) => {

    const stock =
      Number(item.stock || 0);


    if (stock <= 0) {

      return {
        label: "Out of Stock",
        className:
          "inventory-status out",
      };

    }


    if (stock <= 5) {

      return {
        label: "Low Stock",
        className:
          "inventory-status low",
      };

    }


    return {
      label: "In Stock",
      className:
        "inventory-status in",
    };

  };


  // =========================================================
  // RENDER
  // =========================================================

  return (
    <>

      <Header
        title="Inventory"
        desc="Monitor and manage product stock levels."
      />


      {/* =====================================================
          STAT CARDS
      ===================================================== */}

      <div className="stats four">

        <div className="mini">

          <div className="inventory-mini-icon">
            📦
          </div>

          <div>

            <small>
              Total SKUs (this page)
            </small>

            <b>
              {counts.total}
            </b>

          </div>

        </div>


        <div className="mini">

          <div className="inventory-mini-icon">
            ✓
          </div>

          <div>

            <small>
              In Stock (this page)
            </small>

            <b>
              {counts.inStock}
            </b>

          </div>

        </div>


        <div className="mini warn">

          <div className="inventory-mini-icon">
            !
          </div>

          <div>

            <small>
              Low Stock (this page)
            </small>

            <b>
              {counts.lowStock}
            </b>

          </div>

        </div>


        <div className="mini danger">

          <div className="inventory-mini-icon">
            ×
          </div>

          <div>

            <small>
              Out of Stock (this page)
            </small>

            <b>
              {counts.outOfStock}
            </b>

          </div>

        </div>

      </div>


      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (

        <div className="inventory-error">
          {error}
        </div>

      )}


      {/* =====================================================
          INVENTORY TABLE
      ===================================================== */}

      <Panel>

        <div className="inventory-toolbar">

          <div>

            <h3>
              Inventory
            </h3>

            <small>
              Manage stock for every product variant.
            </small>

          </div>


          <div className="inventory-controls">

            <input
              type="text"
              placeholder="Search product, SKU..."
              value={search}
              onChange={(event) =>
                setSearch(
                  event.target.value
                )
              }
            />


            <select
              value={stockFilter}
              onChange={(event) =>
                setStockFilter(
                  event.target.value
                )
              }
            >

              <option value="">
                All
              </option>

              <option value="in_stock">
                In Stock
              </option>

              <option value="low_stock">
                Low Stock
              </option>

              <option value="out_of_stock">
                Out of Stock
              </option>

            </select>

          </div>

        </div>


        {loading && (

          <div className="empty-state">
            Loading inventory...
          </div>

        )}


        {!loading &&
          !error &&
          inventory.length === 0 && (

          <div className="empty-state">

            {inventory.length === 0
              ? "No inventory found."
              : "No inventory matches your search."}

          </div>

        )}


        {!loading &&
          inventory.length > 0 && (

          <div className="inventory-table-wrapper">

            <table className="inventory-table">

              <thead>

                <tr>

                  <th>
                    Product
                  </th>

                  <th>
                    SKU
                  </th>

                  <th>
                    Color
                  </th>

                  <th>
                    Size
                  </th>

                  <th>
                    Price
                  </th>

                  <th>
                    Stock
                  </th>

                  <th>
                    Status
                  </th>

                  <th>
                    Action
                  </th>

                </tr>

              </thead>


              <tbody>

                {inventory.map(
                  (item) => {

                    const statusInfo =
                      getStatus(item);

                    const isEditing =
                      editingId ===
                      item.id;


                    return (

                      <tr
                        key={item.id}
                      >

                        {/* PRODUCT */}

                        <td>

                          <div className="inventory-product">

                            <b>
                              {item.product_name ||
                                "—"}
                            </b>

                          </div>

                        </td>


                        {/* SKU */}

                        <td>

                          <span className="inventory-sku">
                            {item.sku ||
                              "—"}
                          </span>

                        </td>


                        {/* COLOR */}

                        <td>
                          {item.color_name ||
                            "—"}
                        </td>


                        {/* SIZE */}

                        <td>
                          {item.size_name ||
                            "—"}
                        </td>


                        {/* PRICE */}

                        <td>

                          ₹
                          {Number(
                            item.selling_price ??
                            item.discount_price ??
                            item.price ??
                            0
                          ).toLocaleString(
                            "en-IN",
                            {
                              minimumFractionDigits: 2,
                            }
                          )}

                        </td>


                        {/* STOCK */}

                        <td>

                          {isEditing ? (

                            <input
                              className="inventory-stock-input"
                              type="number"
                              min="0"
                              step="1"
                              value={
                                stockValue
                              }
                              onChange={(
                                event
                              ) =>
                                setStockValue(
                                  event.target.value
                                )
                              }
                              disabled={
                                saving
                              }
                              autoFocus
                            />

                          ) : (

                            <b
                              className={
                                Number(
                                  item.stock
                                ) <= 5
                                  ? "stock-number low"
                                  : "stock-number"
                              }
                            >
                              {item.stock ?? 0}
                            </b>

                          )}

                        </td>


                        {/* STATUS */}

                        <td>

                          <span
                            className={
                              statusInfo.className
                            }
                          >
                            {statusInfo.label}
                          </span>

                        </td>


                        {/* ACTION */}

                        <td>

                          {isEditing ? (

                            <div className="inventory-actions">

                              <button
                                type="button"
                                className="inventory-save"
                                onClick={() =>
                                  saveStock(
                                    item.id
                                  )
                                }
                                disabled={
                                  saving
                                }
                              >
                                {saving
                                  ? "Saving..."
                                  : "Save"}
                              </button>


                              <button
                                type="button"
                                className="inventory-cancel"
                                onClick={
                                  cancelEditing
                                }
                                disabled={
                                  saving
                                }
                              >
                                Cancel
                              </button>

                            </div>

                          ) : (

                            <button
                              type="button"
                              className="inventory-edit"
                              onClick={() =>
                                startEditing(
                                  item
                                )
                              }
                            >
                              Edit
                            </button>

                          )}

                        </td>

                      </tr>

                    );

                  }
                )}

              </tbody>

            </table>

          </div>

        )}
        {!loading && !error && pagination.count > 0 && (
          <div className="inventory-pagination">
            <span>
              {pagination.count} variant{pagination.count === 1 ? "" : "s"}
            </span>
            <div>
              <button
                type="button"
                className="btn secondary"
                disabled={!pagination.previous || loading}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn secondary"
                disabled={!pagination.next || loading}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}

      </Panel>

    </>
  );
}
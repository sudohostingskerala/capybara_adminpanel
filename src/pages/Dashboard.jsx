import { useEffect, useMemo, useState } from "react";

import {
  Header,
  Panel,
} from "../components/UI";

import {
  productAdminApi,
  categoryApi,
  orderApi,
  inventoryApi,
} from "../services/api";


export default function Dashboard() {

  const [products, setProducts] = useState([]);

  const [categories, setCategories] = useState([]);

  const [orders, setOrders] = useState([]);

  const [inventory, setInventory] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");
  const [orderPeriod, setOrderPeriod] = useState("week");
  const [orderStatus, setOrderStatus] = useState("all");
  const [analyticsYear, setAnalyticsYear] = useState(() => new Date().getFullYear());
  const [chartMonth, setChartMonth] = useState(() => new Date().getMonth() + 1);
  const [reportMonth, setReportMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [couponFilter, setCouponFilter] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState("");


  // =========================================================
  // LOAD DASHBOARD DATA
  // =========================================================

  const loadDashboard = async () => {

    try {

      setLoading(true);

      setError("");


      const [
        productsResponse,
        categoriesResponse,
        ordersResponse,
        inventoryResponse,
      ] = await Promise.all([

        productAdminApi.list(),

        categoryApi.list(),

        orderApi.list(),

        inventoryApi.list(),

      ]);


      // -----------------------------------------------------
      // PRODUCTS
      // -----------------------------------------------------

      const productData =
        Array.isArray(
          productsResponse.data
        )
          ? productsResponse.data
          : productsResponse.data?.results || [];


      // -----------------------------------------------------
      // CATEGORIES
      // -----------------------------------------------------

      const categoryData =
        Array.isArray(
          categoriesResponse.data
        )
          ? categoriesResponse.data
          : categoriesResponse.data?.results || [];


      // -----------------------------------------------------
      // ORDERS
      // -----------------------------------------------------

      const orderData =
        Array.isArray(
          ordersResponse.data
        )
          ? ordersResponse.data
          : ordersResponse.data?.results || [];


      // -----------------------------------------------------
      // INVENTORY
      // -----------------------------------------------------

      const inventoryData =
        Array.isArray(
          inventoryResponse.data
        )
          ? inventoryResponse.data
          : inventoryResponse.data?.results || [];


      setProducts(productData);

      setCategories(categoryData);

      setOrders(orderData);

      setInventory(inventoryData);


    } catch (err) {

      console.error(
        "DASHBOARD LOAD ERROR:",
        err.response?.data || err
      );

      setError(
        err.response?.data?.detail ||
        "Unable to load dashboard data."
      );


    } finally {

      setLoading(false);

    }

  };


  useEffect(() => {

    loadDashboard();

  }, []);

  useEffect(() => {
    let active = true;
    setAnalyticsLoading(true);
    orderApi.analytics({ period: orderPeriod, year: analyticsYear, chart_month: chartMonth, status: orderStatus, month: reportMonth, coupon_code: couponFilter || undefined })
      .then(({ data }) => { if (active) { setAnalytics(data); setAnalyticsError(""); } })
      .catch((err) => { if (active) setAnalyticsError(err.response?.data?.detail || "Unable to load order analytics."); })
      .finally(() => { if (active) setAnalyticsLoading(false); });
    return () => { active = false; };
  }, [orderPeriod, orderStatus, analyticsYear, chartMonth, reportMonth, couponFilter]);


  // =========================================================
  // PAID ORDERS
  // =========================================================

  const paidOrders = useMemo(() => {

    return orders.filter(
      (order) =>
        String(
          order.payment_status || ""
        ).toUpperCase() === "PAID"
    );

  }, [orders]);


  // =========================================================
  // SALES
  // =========================================================

  const totalSales = useMemo(() => {

    return paidOrders.reduce(
      (total, order) => {

        return (
          total +
          Number(
            order.total_amount || 0
          )
        );

      },
      0
    );

  }, [paidOrders]);


  // =========================================================
  // INVENTORY ALERTS
  // =========================================================

  const lowStockItems = useMemo(() => {

    return inventory.filter(
      (item) => {

        const stock =
          Number(
            item.stock || 0
          );

        return (
          stock > 0 &&
          stock <= 5
        );

      }
    );

  }, [inventory]);


  const outOfStockItems = useMemo(() => {

    return inventory.filter(
      (item) =>
        Number(
          item.stock || 0
        ) <= 0
    );

  }, [inventory]);


  // =========================================================
  // RECENT ORDERS
  // =========================================================

  const recentOrders = useMemo(() => {

    return [...orders]

      .sort(
        (a, b) =>
          new Date(
            b.created_at
          ) -
          new Date(
            a.created_at
          )
      )

      .slice(0, 5);

  }, [orders]);


  // =========================================================
  // SALES OVERVIEW
  // =========================================================

  const salesOverview = analytics?.chart || [];
  const orderStatusDescription = {
    all: "orders",
    paid: "paid orders",
    cancelled: "cancelled orders",
    returned: "returned / refunded orders",
  }[orderStatus];


  // =========================================================
  // CHART VALUES
  // =========================================================

  const maxSales = Math.max(
    ...salesOverview.map(
      (item) =>
        item.order_count
    ),
    1
  );


  // =========================================================
  // FORMAT MONEY
  // =========================================================

  const formatMoney = (
    value
  ) => {

    return Number(
      value || 0
    ).toLocaleString(
      "en-IN",
      {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }
    );

  };

  const formatCount = (value) => Number(value || 0).toLocaleString("en-IN");


  // =========================================================
  // FORMAT DATE
  // =========================================================

  const formatDate = (
    value
  ) => {

    if (!value) {
      return "—";
    }

    return new Date(
      value
    ).toLocaleDateString(
      "en-IN",
      {
        day: "2-digit",
        month: "short",
      }
    );

  };


  // =========================================================
  // ORDER STATUS CLASS
  // =========================================================

  const getOrderStatusClass = (
    status
  ) => {

    const normalized =
      String(
        status || ""
      ).toLowerCase();


    if (
      normalized ===
      "delivered"
    ) {

      return "dashboard-status delivered";

    }


    if (
      normalized ===
      "cancelled"
    ) {

      return "dashboard-status cancelled";

    }


    if (
      normalized ===
      "shipped"
    ) {

      return "dashboard-status shipped";

    }


    if (
      normalized ===
      "packed"
    ) {

      return "dashboard-status packed";

    }


    return "dashboard-status pending";

  };


  // =========================================================
  // RENDER
  // =========================================================

  return (
    <>

      <Header
        title="Dashboard"
        desc="Overview of your store performance."
      />


      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (

        <div className="dashboard-error">
          {error}
        </div>

      )}


      {/* =====================================================
          STAT CARDS
      ===================================================== */}

      <div className="stats four">


        {/* ORDERS */}

        <div className="mini">

          <div className="dashboard-stat-icon">
            🛍
          </div>

          <div>

            <small>
              Total Orders
            </small>

            <b>
              {loading
                ? "—"
                : orders.length}
            </b>

          </div>

        </div>


        {/* PRODUCTS */}

        <div className="mini">

          <div className="dashboard-stat-icon">
            📦
          </div>

          <div>

            <small>
              Products
            </small>

            <b>
              {loading
                ? "—"
                : products.length}
            </b>

          </div>

        </div>


        {/* CATEGORIES */}

        <div className="mini">

          <div className="dashboard-stat-icon">
            ◈
          </div>

          <div>

            <small>
              Categories
            </small>

            <b>
              {loading
                ? "—"
                : categories.length}
            </b>

          </div>

        </div>


        {/* SALES */}

        <div className="mini">

          <div className="dashboard-stat-icon">
            ₹
          </div>

          <div>

            <small>
              Paid Sales
            </small>

            <b>
              {loading
                ? "—"
                : formatMoney(
                    totalSales
                  )}
            </b>

          </div>

        </div>

      </div>


      {/* =====================================================
          SALES OVERVIEW
      ===================================================== */}

      <Panel>

        <div className="dashboard-section-header">

          <div>

            <h3>Orders Overview</h3>

            <small>
              {orderPeriod === "week"
                ? `${orderStatusDescription} this week, Monday through Sunday.`
                : orderPeriod === "month"
                  ? `Daily ${orderStatusDescription} for ${new Date(analyticsYear, chartMonth - 1).toLocaleString("en-US", { month: "long" })} ${analyticsYear}.`
                  : `${orderStatusDescription} by month for ${analyticsYear}.`}
            </small>

          </div>

          <div className="dashboard-chart-controls">
            <strong>{formatCount(analytics?.order_count)} {orderStatus === "all" ? "orders" : orderStatus === "paid" ? "paid orders" : orderStatus === "cancelled" ? "cancelled orders" : "returned / refunded orders"}</strong>
            <select aria-label="Order chart period" value={orderPeriod} onChange={(event) => setOrderPeriod(event.target.value)}>
              <option value="week">Weekly</option><option value="month">Monthly</option><option value="year">Yearly</option>
            </select>
            <select aria-label="Order status filter" value={orderStatus} onChange={(event) => setOrderStatus(event.target.value)}>
              <option value="all">All Orders</option><option value="paid">Paid Orders</option><option value="cancelled">Cancelled Orders</option><option value="returned">Returned / Refunded</option>
            </select>
            {orderPeriod !== "week" && <select aria-label="Order chart year" value={analyticsYear} onChange={(event) => setAnalyticsYear(Number(event.target.value))}>
              {Array.from({ length: 11 }, (_, index) => new Date().getFullYear() - index).map((year) => <option key={year} value={year}>{year}</option>)}
            </select>}
            {orderPeriod === "month" && <select aria-label="Order chart month" value={chartMonth} onChange={(event) => setChartMonth(Number(event.target.value))}>
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => <option key={month} value={month}>{new Date(2000, month - 1).toLocaleString("en-US", { month: "long" })}</option>)}
            </select>}
          </div>

        </div>


        <div className="sales-chart">

          {analyticsLoading && <p className="dashboard-chart-message">Updating chart…</p>}
          {!analyticsLoading && analyticsError && <p className="dashboard-chart-message" role="alert">{analyticsError}</p>}
          {!analyticsLoading && !analyticsError && salesOverview.map(
            (
              item,
              index
            ) => {

              const height =
                item.order_count === 0
                  ? 3
                  : Math.max(
                      8,
                      (
                        item.order_count /
                        maxSales
                      ) * 100
                    );


              return (

                <div
                  className="sales-chart-column"
                  key={item.key || index}
                  title={`${item.label}: ${item.order_count} paid orders`}
                >

                  <div className="sales-chart-value">

                    {formatCount(item.order_count)}

                  </div>


                  <div className="sales-chart-bar-wrap">

                    <div
                      className="sales-chart-bar"
                      style={{
                        height:
                          `${height}%`,
                      }}
                    />

                  </div>


                  <small>
                    {item.label}
                  </small>

                </div>

              );

            }
          )}

        </div>

      </Panel>


      <Panel>
        <div className="dashboard-section-header">
          <div><h3>Coupon Sales</h3><small>Paid, non-cancelled orders and product units sold using coupons, grouped by order month.</small></div>
          <div className="dashboard-chart-controls">
            <input aria-label="Coupon report month" type="month" value={reportMonth} onChange={(event) => setReportMonth(event.target.value)} />
            <select aria-label="Filter by coupon code" value={couponFilter} onChange={(event) => setCouponFilter(event.target.value)}>
              <option value="">All coupon codes</option>
              {(analytics?.coupons || []).map((coupon) => <option key={coupon.code} value={coupon.code}>{coupon.name} ({coupon.code})</option>)}
            </select>
          </div>
        </div>
        {analyticsError ? <p role="alert">{analyticsError}</p> : analyticsLoading ? <p>Loading coupon sales…</p> : <>
          <div className="coupon-report-stats">
            <div><small>Paid orders</small><strong>{formatCount(analytics?.coupon_orders)}</strong></div>
            <div><small>Product units sold</small><strong>{formatCount(analytics?.units_sold)}</strong></div>
          </div>
          <div className="coupon-sales-table-wrap"><table className="coupon-sales-table"><thead><tr><th>Product</th><th>Units sold</th><th>Orders</th></tr></thead>
            <tbody>{(analytics?.products || []).map((product) => <tr key={product.product_name}><td>{product.product_name}</td><td>{formatCount(product.units_sold)}</td><td>{formatCount(product.order_count)}</td></tr>)}
              {!analytics?.products?.length && <tr><td colSpan="3">No paid coupon sales for this month and filter.</td></tr>}</tbody>
          </table></div>
        </>}
      </Panel>

      {/* =====================================================
          LOWER GRID
      ===================================================== */}

      <div className="dashboard-grid">


        {/* ===================================================
            RECENT ORDERS
        =================================================== */}

        <Panel>

          <div className="dashboard-section-header">

            <div>

              <h3>
                Recent Orders
              </h3>

              <small>
                Latest orders from your store.
              </small>

            </div>

          </div>


          {loading ? (

            <div className="empty-state">
              Loading orders...
            </div>

          ) : recentOrders.length === 0 ? (

            <div className="empty-state">
              No orders found.
            </div>

          ) : (

            <div className="dashboard-order-list">

              {recentOrders.map(
                (order) => (

                  <div
                    className="dashboard-order"
                    key={order.id}
                  >

                    <div>

                      <b>
                        #{order.order_number}
                      </b>

                      <small>
                        {formatDate(
                          order.created_at
                        )}
                      </small>

                    </div>


                    <div>

                      <strong>
                        {formatMoney(
                          order.total_amount
                        )}
                      </strong>

                      <span
                        className={
                          getOrderStatusClass(
                            order.status
                          )
                        }
                      >
                        {order.status ||
                          "Pending"}
                      </span>

                    </div>

                  </div>

                )
              )}

            </div>

          )}

        </Panel>


        {/* ===================================================
            INVENTORY ALERTS
        =================================================== */}

        <Panel>

          <div className="dashboard-section-header">

            <div>

              <h3>
                Inventory Alerts
              </h3>

              <small>
                Products that need attention.
              </small>

            </div>

          </div>


          {loading ? (

            <div className="empty-state">
              Loading inventory...
            </div>

          ) : (
            lowStockItems.length === 0 &&
            outOfStockItems.length === 0
          ) ? (

            <div className="dashboard-inventory-good">

              <div>
                ✓
              </div>

              <b>
                Inventory looks good
              </b>

              <small>
                No low-stock or out-of-stock variants.
              </small>

            </div>

          ) : (

            <div className="dashboard-alert-list">

              {outOfStockItems
                .slice(0, 4)
                .map(
                  (item) => (

                    <div
                      className="dashboard-alert danger"
                      key={`out-${item.id}`}
                    >

                      <div className="dashboard-alert-icon">
                        ×
                      </div>

                      <div>

                        <b>
                          {item.product_name}
                        </b>

                        <small>
                          {item.color_name}
                          {" • "}
                          {item.size_name}
                        </small>

                      </div>

                      <strong>
                        Out
                      </strong>

                    </div>

                  )
                )}


              {lowStockItems
                .slice(
                  0,
                  Math.max(
                    0,
                    5 -
                    outOfStockItems.length
                  )
                )
                .map(
                  (item) => (

                    <div
                      className="dashboard-alert warning"
                      key={`low-${item.id}`}
                    >

                      <div className="dashboard-alert-icon">
                        !
                      </div>

                      <div>

                        <b>
                          {item.product_name}
                        </b>

                        <small>
                          {item.color_name}
                          {" • "}
                          {item.size_name}
                        </small>

                      </div>

                      <strong>
                        {item.stock}
                      </strong>

                    </div>

                  )
                )}

            </div>

          )}

        </Panel>

      </div>

    </>
  );
}

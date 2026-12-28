import { NavLink, Outlet, useNavigate } from "react-router-dom";

import { useState } from "react";

const links = [
  ["MAIN"],
  ["Dashboard", "/admin", "▦"],

  ["STORE"],
  ["Products", "/admin/products", "▣"],
  ["Colors & Sizes", "/admin/colors-sizes", "◉"],
  ["Categories", "/admin/categories", "◇"],
  ["Size Charts", "/admin/size-charts", "▦"],
  ["Size Chart Assignments", "/admin/size-chart-assignments", "≡"],
  ["Orders", "/admin/orders", "🛒"],
  ["Coupons", "/admin/coupons", "%"],
  ["Invoices", "/admin/invoices", "▧"],
  ["Inventory", "/admin/inventory", "▤"],

  ["CONTENT"],
  ["Banners", "/admin/banners", "▧"],
  ["Trust Text", "/admin/trust-texts", "✓"],
  ["Video Ads", "/admin/video-ads", "▶"],
];

export default function Layout() {
  const [open, setOpen] = useState(false);

  const navigate = useNavigate();

  // =========================================================
  // CURRENT ADMIN
  // =========================================================

  const storedUser = localStorage.getItem("admin_user");

  let adminUser = null;

  try {
    adminUser = storedUser ? JSON.parse(storedUser) : null;
  } catch {
    adminUser = null;
  }

  const adminName =
    adminUser?.first_name ||
    // adminUser?.email ||
    adminUser?.username ||
    "Administrator";

  const adminEmail = adminUser?.email || "Administrator";

  const adminInitial = (adminUser?.first_name || adminUser?.email || "A")
    .charAt(0)
    .toUpperCase();

  // =========================================================
  // LOGOUT
  // =========================================================

  const logout = () => {
    localStorage.removeItem("access_token");

    localStorage.removeItem("refresh_token");

    localStorage.removeItem("admin_user");

    setOpen(false);

    navigate("/admin/login", {
      replace: true,
    });
  };

  return (
    <div className="shell">
      {/* =====================================================
          SIDEBAR
          ===================================================== */}

      <aside className={"side " + (open ? "open" : "")}>
        {/* Brand */}

        <div className="brand">
          <img
            src="capy-logo-landscape.svg"
            alt="Capybara Logo"
            style={{ width: "190px" }}
          />

          {/* <div>
            <strong>
              Capybara
            </strong>

            <small>
              Admin Panel
            </small>
          </div> */}
        </div>

        {/* Logged-in user */}

        <div className="user">
          <i>{adminInitial}</i>

          <div>
            <strong>{adminName}</strong>

            <small>Store Administrator</small>
          </div>
        </div>

        {/* Navigation */}

        <nav>
          {links.map((item, index) =>
            item.length === 1 ? (
              <label key={index}>{item[0]}</label>
            ) : (
              <NavLink
                key={item[0]}
                to={item[1]}
                end={item[0] === "Dashboard"}
                onClick={() => setOpen(false)}
              >
                <span>{item[2]}</span>

                {item[0]}
              </NavLink>
            ),
          )}
        </nav>

        {/* Logout */}

        <button type="button" className="logout" onClick={logout}>
          ↪ Logout
        </button>
      </aside>

      {/* Mobile backdrop: tap outside the sidebar to close it. */}
      {open && (
        <button
          type="button"
          className="mobile-sidebar-overlay"
          aria-label="Close navigation menu"
          onClick={() => setOpen(false)}
        />
      )}

      {/* =====================================================
          MAIN AREA
          ===================================================== */}

      <div className="main">
        {/* Header */}

        <header>
          {/* Mobile menu */}

          <button
            type="button"
            className="hamb"
            aria-label={open ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={open}
            onClick={() => setOpen((value) => !value)}
          >
            ☰
          </button>

          {/* Search */}

          <div className="search">
            ⌕
            <input type="search" placeholder="Search anything..." />
          </div>

          {/* Right side */}

          <div className="right">
            {/* Notification */}

            {/* <span>🔔</span>

            <i>3</i> */}

            {/* Avatar */}

            <div className="avatar">{adminInitial}</div>

            {/* Admin information */}

            <div>
              <strong>
                {adminName}
              </strong>

              {/* <p>{adminEmail}</p> */}
            </div>
          </div>
        </header>

        {/* Page content */}

        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

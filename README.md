# Pharmacy Management & POS System

Full-stack Pharmacy Inventory, POS Billing, Procurement, Compliance, and Analytics platform built with **React 18 + Vite + Tailwind CSS** and **Node.js + Express 5 + MongoDB**.

## Key Features
- **POS Billing**: Barcode scanning, FEFO (First Expiry First Out) nearest-expiry sorting, Generic Salt search, Hold / Park Bill (`F4`), Keyboard Shortcuts (`F2` Search, `F4` Hold, `F8` Checkout), 80mm Thermal Receipt Print, PDF & Email Invoices, Doctor Name & Rx #.
- **Inventory & Procurement**: Batch/Expiry tracking, `Purchase Price` vs `Selling Price` vs `MRP`, `HSN Code`, `Rack Location`, `Schedule (OTC / H / H1 / X)`, Stock Adjustment Audit Log, Printable A4 Barcode Labels, Category Workshop, Purchase Orders, and Suppliers.
- **Sales & Compliance**: Full & Partial Sales Return with automatic stock restoration, GSTR-1-ready GST Tax Summary (CGST/SGST slabs), Schedule H1 / X Drug Register (Print & CSV), Item-wise Profit Margin Analytics, and UTF-8 CSV Exports.
- **Security & Admin**: JWT Auth + RBAC (`admin` / `staff`), per-IP rate limiting, NoSQL injection sanitization, security headers, live Header Alerts Bell, and One-Click JSON Database Backup.

---

## Local Development

### 1. Environment Setup
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```
Update `backend/.env` with your `MONGO_URI` and a strong `JWT_SECRET`. (For local Vite proxy dev, leave `VITE_API_URL` blank or unset in `frontend/.env`.)

### 2. Install & Run
```bash
# Backend
cd backend
npm install
npm run seed   # Optional: populate realistic sample pharmacy data
npm run dev

# Frontend (new terminal)
cd frontend
npm install
npm run dev
```

### 3. Build & Test
```bash
# Backend integration tests (requires backend server running on port 5000)
cd backend && npm test

# Frontend production build
cd frontend && npm run build
```

---

## Production Deployment

### Option A: Vercel / Netlify (Frontend) + Render / Railway (Backend)
1. **Deploy Backend (`backend/`)**:
   - Build command: `npm install --omit=dev`
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Env vars: `MONGO_URI`, `JWT_SECRET`, `CORS_ORIGIN` (your Vercel/Netlify URL), `DEFAULT_ADMIN_EMAIL`, `DEFAULT_ADMIN_PASSWORD`.
2. **Deploy Frontend (`frontend/`)**:
   - Build command: `npm install && npm run build`
   - Output directory: `dist`
   - Env var: `VITE_API_URL=https://<your-backend-domain>/api`
   - SPA routing is pre-configured via `frontend/vercel.json` (Vercel) and `frontend/public/_redirects` (Netlify).
3. Or use the root `render.yaml` Blueprint to deploy both services on Render.

### Option B: Single-Container Docker / VPS
The included `Dockerfile` builds `frontend/dist` and serves both the API and React SPA from Express (`SERVE_FRONTEND=true`) on port `5000`:
```bash
docker build -t pharmacy-pos .
docker run -d -p 5000:5000 \
  -e MONGO_URI="your-mongodb-uri" \
  -e JWT_SECRET="your-strong-secret" \
  -e DEFAULT_ADMIN_PASSWORD="your-admin-password" \
  pharmacy-pos
```

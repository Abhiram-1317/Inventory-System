# Aqua Ledger

![Python](https://img.shields.io/badge/Python-3.14+-3776AB?style=for-the-badge&logo=python&logoColor=white)
![Django](https://img.shields.io/badge/Django-5.2+-092E20?style=for-the-badge&logo=django&logoColor=white)
![DRF](https://img.shields.io/badge/DRF-3.16+-A30000?style=for-the-badge&logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9+-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.0+-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Status](https://img.shields.io/badge/Docs-Advanced-1E88E5?style=for-the-badge)
![UI](https://img.shields.io/badge/UI-Responsive-FF8F00?style=for-the-badge)

Enterprise-style retail inventory and point-of-sale platform with loyalty, coupon lifecycle, purchasing, barcode workflows, and analytics.

## Table of Contents

1. [Product Summary](#product-summary)
2. [Business Capabilities](#business-capabilities)
3. [Architecture](#architecture)
4. [Technology Stack](#technology-stack)
5. [Repository Structure](#repository-structure)
6. [Runtime Requirements](#runtime-requirements)
7. [Environment Configuration](#environment-configuration)
8. [Local Setup Runbook](#local-setup-runbook)
9. [Developer Commands](#developer-commands)
10. [Operational Workflows](#operational-workflows)
11. [API Domains](#api-domains)
12. [Security Model](#security-model)
13. [Quality Gates](#quality-gates)
14. [Deployment Notes](#deployment-notes)
15. [Troubleshooting Guide](#troubleshooting-guide)
16. [Roadmap Suggestions](#roadmap-suggestions)
17. [License](#license)

## Product Summary

Aqua Ledger consolidates store operations into one system and removes fragmentation between stock movement, billing, customer incentives, and managerial reporting.

It is designed for retail teams that need:

- Fast checkout with inventory accuracy.
- Reliable refund and stock reversal behavior.
- Customer retention through points and coupons.
- Purchasing decisions driven by stock signals.
- Responsive UI support on desktop, tablet, and mobile.

## Business Capabilities

- Inventory lifecycle: create, update, monitor stock, low-stock alerts, expiry visibility.
- POS sales: cart flow, multi-payment modes, invoice tracking, return/refund processing.
- Customer loyalty: customer lookup, points ledger, tier handling, manual adjustments.
- Coupon operations: create, schedule, activate/deactivate, validate at checkout, analytics.
- Purchasing: supplier management, PO creation, receiving workflow with batch/expiry metadata.
- Reporting: profit visibility, operational summaries, inventory risk signals.
- Barcode utilities: camera scanning and thermal label print support.

## Architecture

```mermaid
flowchart LR
    UI[React + TypeScript UI] --> STORE[Zustand State Layer]
    STORE --> API[Django REST API]
    API --> DB[(SQLite Local DB)]
    API --> AUTH[JWT Auth + Role Guard]
    API --> RULES[Business Rule Engine]
```

## Technology Stack

Frontend:

- React 19
- TypeScript
- Vite
- Tailwind CSS + PostCSS
- Zustand
- Framer Motion
- Recharts
- JsBarcode and ZXing browser scanner

Backend:

- Django 5
- Django REST Framework
- Simple JWT
- django-cors-headers
- SQLite by default

Tooling:

- ESLint
- TypeScript compiler
- ReportLab + pypdf for documentation artifact generation

## Repository Structure

```text
inventory-app/
  backend/
    config/
    inventory_api/
      management/commands/
      migrations/
      models.py
      views.py
      urls.py
    manage.py
    requirements.txt
  docs/
    generate_project_documentation.py
    Aqua_Ledger_Advanced_Documentation.pdf
  src/
    components/
    hooks/
    lib/
    pages/
    stores/
    types.ts
  package.json
```

## Runtime Requirements

- Node.js 18+
- npm 9+
- Python 3.11+ (project currently validated on 3.14 local environment)
- Modern browser with camera permission for scanner feature

## Environment Configuration

Frontend file: `.env`

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

Backend file: `backend/.env`

```env
DJANGO_DEBUG=true
DJANGO_SECRET_KEY=change-this-secret
DATABASE_URL=sqlite:///db.sqlite3
CORS_ALLOWED_ORIGINS=http://localhost:5173
ALLOWED_HOSTS=localhost,127.0.0.1
SEED_ADMIN_EMAIL=admin@shop.local
SEED_ADMIN_PASSWORD=admin123
```

Notes:

- Local CORS handling includes localhost and loopback patterns for Vite fallback ports.
- Default development database lives at `backend/db.sqlite3`.

## Local Setup Runbook

1. Install frontend dependencies.

```powershell
cd d:\Inventory\inventory-app
npm install
```

2. Create and prepare backend virtual environment.

```powershell
cd d:\Inventory\inventory-app\backend
python -m venv ..\..\.venv
..\..\.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py seed_admin
```

3. Configure frontend environment.

```powershell
cd d:\Inventory\inventory-app
copy .env.example .env
```

4. Start backend service.

```powershell
cd d:\Inventory\inventory-app\backend
d:\Inventory\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000
```

5. Start frontend service.

```powershell
cd d:\Inventory\inventory-app
npm run dev -- --host
```

6. Open application.

- Frontend: http://localhost:5173
- Backend health: http://localhost:8000/api/health

## Developer Commands

Frontend:

```powershell
cd d:\Inventory\inventory-app
npm run dev -- --host
npm run build
npm run lint
```

Backend:

```powershell
cd d:\Inventory\inventory-app\backend
d:\Inventory\.venv\Scripts\python.exe manage.py check
d:\Inventory\.venv\Scripts\python.exe manage.py migrate
d:\Inventory\.venv\Scripts\python.exe manage.py runserver
```

Documentation artifact:

```powershell
cd d:\Inventory\inventory-app
d:\Inventory\.venv\Scripts\python.exe docs/generate_project_documentation.py
```

## Operational Workflows

1. Sell items via POS.
2. Apply coupon validation and loyalty earn/redeem in the same transaction.
3. Generate invoice and support refund with inventory rollback.
4. Monitor low-stock alerts and reorder suggestions.
5. Raise purchase order and process receiving.
6. Review profitability and inventory signals from report screens.

## API Domains

Base prefix: `/api`

- Health: `/health`
- Authentication: `/auth/register`, `/auth/login`, `/auth/me`
- Products: `/products`
- Customers and loyalty: `/customers`, `/customers/{id}/history`, `/customers/{id}/points-adjust`
- Coupons: `/coupons`, `/coupons/validate`, `/coupons/analytics`, `/coupons/{id}/redemptions`
- Sales and refunds: `/sales`, `/sales/by-invoice/{invoice_number}`, `/sales/{id}/refund`
- Purchasing and suppliers: `/suppliers`, `/reorders/suggestions`, `/purchases`, `/purchases/{id}/receive`
- Alerts and reports: `/alerts/low-stock`, `/alerts/expiry`, `/reports/profit`

## Security Model

- JWT-protected API access.
- Role-aware operation restrictions for admin, manager, and cashier responsibilities.
- Server-side validation before any inventory or sales mutation.
- Transactional integrity in high-impact workflows such as checkout, points updates, and refunds.

Recommended hardening for non-development environments:

- Set a strong `DJANGO_SECRET_KEY`.
- Set `DJANGO_DEBUG=false`.
- Use managed production database and backup policy.
- Enforce HTTPS for scanner permissions and token transport.

## Quality Gates

- Frontend build must pass.
- Backend `manage.py check` must pass.
- Health endpoint must return status `ok`.
- Documentation generator should produce stable artifact output.

Suggested pre-release sequence:

1. `npm run build`
2. `python manage.py check`
3. Smoke-test login, POS checkout, refund, coupon validation, purchase receive, report rendering

## Deployment Notes

This repository is currently optimized for local and staged environments. For production, use:

- WSGI/ASGI hosting for Django behind reverse proxy.
- Dedicated relational database.
- Static asset hosting/CDN strategy.
- Centralized logging and error monitoring.
- Secret management via environment vault.

## Troubleshooting Guide

Issue: `manage.py` command fails from project root.

- Cause: wrong working directory.
- Action: run Django commands from `backend` folder.

Issue: frontend starts on a different port.

- Cause: port 5173 already occupied.
- Action: use the Vite-assigned fallback port or free 5173.

Issue: CORS errors during local development.

- Cause: frontend URL mismatch with backend allow-list.
- Action: align frontend URL and `CORS_ALLOWED_ORIGINS` in `backend/.env`.

Issue: camera scanner not opening in browser.

- Cause: permission or insecure context.
- Action: grant camera permission and use HTTPS for deployed environment.

## Roadmap Suggestions

- Add automated test suites for API and critical UI workflows.
- Add role-specific dashboards with richer operational KPIs.
- Add asynchronous background jobs for heavy reporting workloads.
- Add CI pipeline with lint, build, and migration safety checks.
- Add audit trail and event sourcing for compliance-heavy domains.

## License

Internal project distribution unless a formal license is added.

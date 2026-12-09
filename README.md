
<div align="center">

# SMARTSTOCK

### AI-Powered Retail Operating System

**Smarter Inventory. Faster Billing. Better Business Decisions.**

An intelligent, multi-shop retail management platform designed to simplify inventory, billing, customer credit, financial reporting and business intelligence.

![React](https://img.shields.io/badge/React-Frontend-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-Backend-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Python](https://img.shields.io/badge/Python-AI_Engine-3776AB?style=for-the-badge&logo=python&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-ORM-2D3748?style=for-the-badge&logo=prisma)
![Vite](https://img.shields.io/badge/Vite-Build_Tool-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Status](https://img.shields.io/badge/Status-Pre_Production-10B981?style=for-the-badge)

</div>

---

## 📌 Table of Contents

- Project Overview
- Problem Statement
- Proposed Solution
- Key Features
- Application Modules
- AI Intelligence Engine
- Technology Stack
- System Architecture
- Project Structure
- Database Architecture
- API Documentation
- Installation and Setup
- Security
- Business Logic
- UI/UX Design
- Deployment
- Testing
- Future Scope
- Project Status

---

## 🚀 Project Overview

SmartStock is an AI-powered retail operating system built for small and medium-sized businesses.

The platform combines inventory management, point-of-sale billing, customer credit management, supplier records, financial analytics, intelligent stock monitoring and automated business reminders into a unified digital workspace.

Unlike traditional inventory systems, SmartStock is designed to help shop owners understand their business data and make more informed operational decisions.

### Target Users

- Grocery stores
- Kirana shops
- Clothing stores
- Electronics retailers
- General stores
- Wholesale businesses
- Small retail chains
- Independent shop owners

---

## ❗ Problem Statement

Many small retailers continue to manage their businesses through handwritten registers, spreadsheets and disconnected applications.

This creates several challenges:

- Inaccurate inventory records
- Unexpected stock shortages
- Overstocking and unnecessary purchases
- Manual billing errors
- Difficulty tracking customer credit
- Limited financial visibility
- Missed product expiry dates
- Lack of demand forecasting
- Difficulty managing multiple shops
- Inadequate business analytics

Traditional billing applications often focus on recording transactions rather than helping retailers understand and improve their operations.

---

## 💡 Proposed Solution

SmartStock provides a centralized retail management platform that connects daily business activities with intelligent analytics.

The system enables retailers to:

- Monitor inventory quantities
- Generate sales invoices
- Track outstanding customer payments
- Manage multiple shops
- Identify low-stock products
- Monitor product expiry dates
- Analyze sales performance
- Process product returns
- Record refunds
- Receive data-driven restocking recommendations
- Organize important business reminders

SmartStock transforms recorded business data into actionable insights.

---

## ✨ Key Features

### 1. Multi-Shop Management

- Create and manage multiple shops
- Switch between business workspaces
- Shop-specific inventory
- Shop-specific customers and suppliers
- Independent transaction records
- Account and shop-level data isolation

### 2. Inventory Management

- Product creation and editing
- SKU management
- Barcode support
- Product categories
- Opening stock
- Stock adjustments
- Reorder thresholds
- Product expiry tracking
- Custom product attributes
- Purchase and stock movement history

### 3. Universal Point of Sale

- Product search
- Barcode-based product selection
- Shopping cart
- Quantity management
- Automatic tax calculations
- Stock availability validation
- Cash payment recording
- UPI payment recording
- Credit sales
- Mixed payment recording

### 4. Billing and Invoices

- Automatic sales invoice creation
- Invoice history
- Printable sales receipts
- Customer-linked invoices
- Payment status tracking
- Tax-inclusive invoice totals

### 5. Digital Khata

- Customer credit management
- Outstanding payment tracking
- Unpaid invoice monitoring
- Partial payment collection
- Customer balance summaries
- Payment history
- Duplicate request protection

### 6. Returns and Refunds

- Original invoice selection
- Full and partial product returns
- Returnable quantity validation
- Server-calculated refund preview
- Cash and UPI refund recording
- Optional inventory restoration
- Return transaction history
- Refund-adjusted sales reporting
- Duplicate refund request protection

Refunds are manually recorded. SmartStock does not automatically transfer money through payment gateways.

The current return workflow supports fully paid invoices.

### 7. Business Dashboard

- Gross sales
- Net sales after refunds
- Recorded customer payments
- Outstanding customer balances
- Inventory valuation
- Recorded expenses
- Refund totals
- Recent invoices
- Recent refunds
- Business quick actions

### 8. Advanced Analytics

- Interactive sales charts
- Gross sales analysis
- Net sales analysis
- Refund analytics
- Invoice count
- Top-selling products
- Payment method distribution
- Inventory category analysis
- Stock health visualization
- Configurable reporting periods

Supported analytics periods:

- Last 7 days
- Last 14 days
- Last 30 days
- Last 90 days

### 9. Smart Calendar

- Business event management
- Manual reminders
- Low-stock reminders
- Out-of-stock reminders
- Product expiry monitoring
- Upcoming business events

### 10. Intelligent Notifications

- In-app notifications
- Low-stock alerts
- Out-of-stock alerts
- Expiry alerts
- Calendar reminders
- Browser notification support
- Web Push infrastructure

Background delivery depends on browser permissions, active push subscriptions and backend availability.

---

## 📱 Application Modules

| Module | Purpose |
|--------|---------|
| Dashboard | Central business overview |
| Inventory | Stock and product management |
| Products | Product catalogue |
| Universal POS | Retail checkout |
| Billing | Sales invoice management |
| Purchases | Stock replenishment |
| Customers | Customer directory |
| Suppliers | Supplier directory |
| Khata | Customer credit management |
| Transactions | Combined transaction history |
| Expenses | Business expense records |
| Returns | Product returns and refunds |
| Analytics | Advanced business reporting |
| Smart Calendar | Events and reminders |
| Notifications | Business alerts |
| AI Insights | Data-driven recommendations |
| Shops | Multi-shop management |
| Settings | Workspace preferences |

All 18 application modules are registered in the frontend router.

Production readiness and complete runtime verification are tracked separately.

---

## 🤖 AI Intelligence Engine

SmartStock includes an intelligence layer designed to convert business records into useful operational recommendations.

### Demand Forecasting

The forecasting workflow analyzes historical sales data to estimate future product demand.

The objective is to help retailers understand which products may require replenishment.

Forecast availability depends on sufficient and reliable historical sales records.

### Intelligent Restocking

The recommendation system considers available business information such as:

- Current stock quantity
- Historical sales
- Product reorder thresholds
- Product demand
- Inventory availability
- Forecast results when available

The generated recommendations assist retailers in making replenishment decisions.

### Stock Risk Detection

The intelligence system identifies inventory conditions including:

- Low stock
- Out-of-stock products
- Potential stock shortages
- Expiring products
- Insufficient historical sales data

### AI Copilot

The integrated Copilot provides quick business insights within the application workspace.

It assists users with:

- Understanding stock alerts
- Identifying inventory risks
- Reviewing actionable recommendations
- Navigating business management modules

The current Copilot focuses on contextual business insights. Open-ended conversational AI is a potential future enhancement.

### AI Processing Workflow

```mermaid
flowchart TD
    A[Business Data] --> B[Sales History]
    A --> C[Inventory Records]
    A --> D[Product Information]

    B --> E[Intelligence Processing]
    C --> E
    D --> E

    E --> F[Demand Analysis]
    E --> G[Stock Risk Detection]
    E --> H[Restocking Recommendations]

    F --> I[AI Insights Dashboard]
    G --> I
    H --> I
```

### AI Limitations

- Forecast accuracy depends on historical data quality.
- New products may not have sufficient sales history.
- Recommendations are decision-support tools, not guarantees.
- Current forecasting should be validated for the effect of product returns.
- End-to-end connectivity with the Python forecasting service requires production verification.

---

## 🛠 Technology Stack

### Frontend

| Technology | Purpose |
|------------|---------|
| React | Component-based frontend |
| Vite | Development and production builds |
| JavaScript | Application logic |
| React Router | Application routing |
| CSS | Responsive styling |
| Lucide React | Interface icons |
| React Three Fiber | Interactive 3D visualization |
| Drei | Three.js utilities |
| Three.js | 3D graphics |
| SVG | Interactive business charts |
| Service Workers | Browser notification support |

### Backend

| Technology | Purpose |
|------------|---------|
| Node.js | Backend runtime |
| Express.js | REST API development |
| Prisma ORM | Database access |
| Zod | Request validation |
| JSON Web Token | Authentication |
| Bcrypt | Password hashing |
| Helmet | HTTP security headers |
| CORS | Cross-origin access control |
| Express Rate Limit | API request limiting |
| Web Push | Push notification infrastructure |

### Database

| Technology | Purpose |
|------------|---------|
| PostgreSQL | Relational database |
| Prisma | Database schema and queries |
| Neon | Cloud PostgreSQL deployment target |

### AI and Analytics

| Technology | Purpose |
|------------|---------|
| Python | Forecasting service |
| Historical sales analysis | Demand intelligence |
| Statistical processing | Business recommendations |
| Rule-based intelligence | Inventory risk detection |

### Development Tools

- Visual Studio Code
- Git
- GitHub
- npm
- Python virtual environments
- Postman
- Browser developer tools

---

## 🏗 System Architecture

SmartStock follows a modular client-server architecture.

```mermaid
flowchart TB

    U[Retailer / Shop Owner]

    U --> F[React Frontend]

    F --> A[Express REST API]

    A --> AUTH[JWT Authentication]
    A --> SHOP[Shop Authorization]
    A --> V[Request Validation]

    AUTH --> B[Business Services]
    SHOP --> B
    V --> B

    B --> INV[Inventory]
    B --> POS[POS and Billing]
    B --> K[Khata]
    B --> R[Returns and Refunds]
    B --> N[Notifications]
    B --> AN[Analytics]

    INV --> ORM[Prisma ORM]
    POS --> ORM
    K --> ORM
    R --> ORM
    AN --> ORM

    ORM --> DB[(PostgreSQL)]

    B --> AI[AI Intelligence Layer]
    AI -. Forecasting Integration .-> PY[Python Service]

    N --> PUSH[Web Push]
    PUSH --> SW[Browser Service Worker]
```

### Architecture Layers

#### Presentation Layer

Responsible for the user interface, navigation, forms, dashboards, charts and responsive experience.

#### API Layer

Handles incoming requests, authentication, shop authorization, validation and communication with business services.

#### Business Logic Layer

Processes inventory operations, sales, refunds, customer payments, notifications and business analytics.

#### Intelligence Layer

Analyzes business data and produces stock-related insights and forecasting recommendations.

#### Data Layer

Manages structured business records through Prisma ORM and PostgreSQL.

---

## 📂 Project Structure

The following tree highlights the principal application files and modules.

```text
SmartStock/
│
├── frontend/
│   ├── public/
│   │   ├── icons/
│   │   └── sw.js
│   │
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Public.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── Inventory.jsx
│   │   │   ├── Products.jsx
│   │   │   ├── POS.jsx
│   │   │   ├── Business.jsx
│   │   │   ├── Ledger.jsx
│   │   │   ├── Calendar.jsx
│   │   │   ├── Notifications.jsx
│   │   │   ├── Assistant.jsx
│   │   │   └── Returns.jsx
│   │   │
│   │   ├── App.jsx
│   │   ├── components.jsx
│   │   ├── services.jsx
│   │   ├── domain.js
│   │   ├── Scene3D.jsx
│   │   └── main.jsx
│   │
│   ├── index.html
│   └── package.json
│
├── backend/
│   ├── server.js
│   ├── auth.js
│   ├── routes.js
│   ├── services.js
│   ├── returns.js
│   ├── push.js
│   ├── pushRoutes.js
│   └── package.json
│
├── database/
│   └── Prisma schema and migrations
│
├── AI forecasting service
│
├── .gitignore
└── README.md
```

This is a high-level structure rather than an exhaustive repository listing.

---

## 🗄 Database Architecture

SmartStock uses a relational database design to maintain organized and consistent business records.

### Core Database Models

| Model | Responsibility |
|-------|----------------|
| User | Account and authentication information |
| Shop | Individual business workspace |
| Product | Product and inventory data |
| Sale | Sales invoices |
| Movement | Inventory movement history |
| Record | Business records and financial events |
| PushSubscription | Browser push subscriptions |

### Record Types

The Record model supports multiple business record categories:

- Customer
- Supplier
- Expense
- Reminder
- Purchase
- Payment
- Return

### Entity Relationship Overview

```mermaid
erDiagram

    USER ||--o{ SHOP : owns

    SHOP ||--o{ PRODUCT : contains

    SHOP ||--o{ SALE : records

    SHOP ||--o{ MOVEMENT : tracks

    SHOP ||--o{ RECORD : stores

    SHOP ||--o{ PUSH_SUBSCRIPTION : manages
```

### Data Isolation

Business records are associated with their respective shops.

Protected API requests validate that the authenticated user owns the requested shop before accessing its business information.

---

## 🔌 REST API Documentation

### Base API Path

```text
/api
```

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /auth/register | Create an account |
| POST | /auth/login | Authenticate user |

Protected endpoints require a JWT bearer token.

```http
Authorization: Bearer YOUR_ACCESS_TOKEN
```

### Shop Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /shops | Retrieve user shops |
| POST | /shops | Create a new shop |

### Shop-Specific Endpoints

All endpoints below use the following prefix:

```text
/api/shops/:shopId
```

### Inventory

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /products | Retrieve products |
| POST | /products | Create product |
| PATCH | /products/:id | Update product |
| DELETE | /products/:id | Archive eligible product |
| POST | /stock/adjust | Adjust stock |
| POST | /purchases | Record purchase |
| GET | /movements | Retrieve stock movements |

### Sales and Billing

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /sales | Retrieve recent invoices |
| POST | /sales | Create sales invoice |

### Business Records

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /records/:kind | Retrieve business records |
| POST | /records/:kind | Create permitted business record |

Purchases, payments and returns use their dedicated transactional endpoints.

### Khata

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /khata | Retrieve customer credit balances |
| POST | /sales/:id/payments | Record customer payment |

### Returns and Refunds

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /returns | Retrieve recent refund history |
| GET | /sales/:saleId/returnable | Retrieve eligible return quantities |
| POST | /sales/:saleId/return-preview | Calculate refund preview |
| POST | /sales/:saleId/returns | Record product return |

### Dashboard and Analytics

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /dashboard | Retrieve business overview |
| GET | /transactions | Retrieve recent transactions |
| GET | /alerts | Retrieve stock alerts |
| GET | /ai/insights | Retrieve business intelligence |

### Push Notifications

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /push/config | Retrieve push configuration |
| POST | /push/subscribe | Register push subscription |
| POST | /push/unsubscribe | Remove push subscription |
| POST | /push/test | Request test push notification |

### Health Check

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/health | Backend and database health |

---

## ⚙️ Installation and Setup

### Prerequisites

Ensure the following are installed:

- Node.js compatible with the project
- npm
- Git
- Python for the forecasting service
- PostgreSQL database or compatible cloud database

### 1. Clone Repository

```bash
git clone https://github.com/shivanik8797/SmartStock.git

cd SmartStock
```

Check out the appropriate development branch if the latest changes have not yet been merged into the default branch.

### 2. Install Frontend Dependencies

```bash
cd frontend

npm install
```

### 3. Install Backend Dependencies

Open a separate terminal.

```bash
cd backend

npm install
```

### 4. Configure Environment Variables

Create local environment configuration using the project's existing configuration files.

Example backend configuration:

```env
PORT=5000

DATABASE_URL=your_postgresql_connection_string

JWT_SECRET=your_secure_random_secret
```

Configure additional variables required by the current implementation for:

- Allowed frontend origin
- AI forecasting service URL
- VAPID public key
- VAPID private key
- VAPID contact information

Use the exact variable names defined in the backend source code.

Never commit actual environment secrets to GitHub.

### Frontend Environment

```env
VITE_API_URL=/api
```

For production, configure the API base URL according to the deployed backend and frontend routing configuration.

### 5. Prepare Database

For a new installation:

- Configure PostgreSQL connectivity.
- Locate the existing Prisma schema.
- Generate the Prisma client.
- Apply the existing database migrations using the project's configured Prisma commands.

Do not reset an existing database merely to start the application.

### 6. Start Backend

From the backend directory, run the development or start script defined in its package.json.

```bash
npm run dev
```

### 7. Start Frontend

From the frontend directory:

```bash
npm run dev
```

Open the local URL reported by Vite.

### 8. Start AI Forecasting Service

Configure the Python environment and install the dependencies specified by the forecasting service.

Start the service using its existing entry point and configure the backend to communicate with it.

### 9. Production Build

From the frontend directory:

```bash
npm run build
```

Preview the generated production build using the configured preview script when available.

---

## 🔐 Security

SmartStock implements multiple application-level security mechanisms.

### Authentication

- JWT-based authentication
- Password hashing
- Protected application routes
- Session restoration
- Authenticated API requests

### Authorization

- Shop ownership verification
- Shop-level data isolation
- Protected business operations
- Server-side resource access validation

### API Protection

- Zod input validation
- Helmet security headers
- CORS configuration
- API rate limiting
- Structured error handling

### Financial Integrity

- Integer-based monetary values
- Transactional inventory updates
- Insufficient stock validation
- Customer payment validation
- Refund eligibility validation
- Duplicate request protection
- Atomic business operations

### Production Security Requirements

Before public production use:

- Rotate any previously exposed credentials.
- Configure HTTPS.
- Restrict allowed frontend origins.
- Verify concurrent financial operations.
- Complete refund preview amount protection.
- Configure database backups.
- Review dependency vulnerabilities.
- Verify push notification subscriptions and delivery.

---

## 💰 Business Logic

### Monetary Representation

Monetary values are stored and processed in integer paise.

```text
₹1 = 100 paise

₹250.50 = 25050 paise
```

This reduces floating-point rounding issues in financial calculations.

### Sales Calculation

```text
Subtotal = Unit Price × Quantity

Tax Amount = Calculated Tax

Invoice Total = Subtotal + Tax Amount
```

### Customer Credit

```text
Outstanding Amount = Invoice Total - Recorded Payments
```

### Inventory Valuation

```text
Inventory Value = Stock Quantity × Recorded Unit Cost
```

Total inventory value is calculated by aggregating the value of active products.

### Net Sales

```text
Net Sales = Gross Invoice Value - Recorded Refunds
```

### Net Collected Amount

```text
Net Collected = Recorded Invoice Payments - Recorded Refunds
```

### Return Workflow

```mermaid
flowchart TD

    A[Select Original Invoice]

    A --> B{Invoice Fully Paid?}

    B -->|No| C[Reject Return]

    B -->|Yes| D[Select Return Quantities]

    D --> E[Validate Remaining Quantities]

    E --> F[Calculate Refund Preview]

    F --> G[Select Refund Method]

    G --> H[Choose Stock Restoration]

    H --> I[Record Validated Return]

    I --> J[Update Inventory if Required]

    I --> K[Create Refund Record]

    K --> L[Reconcile Financial Reports]
```

### Financial Reporting Notes

- Customer credit collections are not counted as additional sales revenue.
- Refunds are recognized on their recorded date in period analytics.
- Sales figures may include tax.
- Net sales should not be interpreted as net profit.
- Historical cost reversal requires additional reconciliation.
- Transaction history and sales history use bounded record retrieval.

---

## 🎨 UI/UX Design

SmartStock follows the Dark Intelligence design philosophy with an Emerald Intelligence visual identity.

### Design System

| Element | Configuration |
|---------|---------------|
| Visual Theme | Emerald Intelligence |
| Dashboard | Hybrid business dashboard |
| Landing Page | Interactive 3D experience |
| Navigation | Collapsible sidebar |
| Authentication | Split-screen layout |
| Inventory | Hybrid management interface |
| POS | Universal billing workspace |
| AI Interface | Integrated insights and Copilot |
| Typography | Space Grotesk and Inter |
| Themes | Dark and light |
| Animations | Balanced premium motion |
| Mobile Design | Adaptive responsive layout |

### Design Principles

- Clear business information hierarchy
- Accessible interface controls
- Minimal operational friction
- Consistent visual language
- Responsive layouts
- Interactive business visualization
- Theme-aware components

---

## ☁️ Deployment Architecture

The proposed deployment architecture uses separate services for the frontend, backend, database and AI forecasting engine.

```mermaid
flowchart LR

    U[User Browser] --> V[Vercel Frontend]

    V --> R[Render Node.js Backend]

    R --> N[(Neon PostgreSQL)]

    R -. Forecast Requests .-> P[Python Hosting Service]
```

| Component | Proposed Platform |
|-----------|-------------------|
| Frontend | Vercel |
| Backend | Render |
| Database | Neon PostgreSQL |
| Python AI Service | Compatible Python hosting |
| Version Control | GitHub |

### Deployment Considerations

- Free hosting availability and quotas may change.
- Free backend instances may experience cold starts.
- Background notification delivery depends on backend uptime.
- Production environment variables must be configured securely.
- AI service connectivity must be verified after deployment.

---

## 🧪 Testing

The application is designed to be tested across the following categories.

### Authentication Testing

- Account registration
- Login and logout
- Invalid credential handling
- Protected route access
- Session restoration

### Inventory Testing

- Product creation
- Product editing
- Stock adjustments
- Purchase recording
- Stock availability validation
- Inventory persistence

### Sales Testing

- Product selection
- Cart calculations
- Tax calculations
- Invoice generation
- Credit sales
- Stock deduction

### Khata Testing

- Outstanding balance calculation
- Partial payment collection
- Full payment collection
- Duplicate request handling

### Returns Testing

- Partial return
- Full return
- Excess return prevention
- Refund calculations
- Stock restoration
- Refund history
- Financial reconciliation
- Concurrent refund requests

### AI Testing

- Historical data analysis
- Insufficient data handling
- Restocking recommendations
- Shop-specific intelligence
- Python service connectivity

### Notification Testing

- In-app alerts
- Browser notifications
- Service worker activation
- Push subscription registration
- Background notification delivery

### Production Testing

- Frontend production compilation
- Backend availability
- Database connectivity
- Responsive layouts
- Security configuration
- Cross-account data isolation

---

## 📈 Business Model and Future Scope

SmartStock can evolve into a subscription-based retail management platform.

### Potential Revenue Streams

- Premium monthly subscriptions
- Advanced AI forecasting plans
- Multi-shop business subscriptions
- Premium business analytics
- Enterprise integrations
- Customized retail solutions

### Future Enhancements

- Conversational AI business assistant
- Advanced demand forecasting
- Automated purchase order suggestions
- Supplier performance analytics
- Complete historical profit reconciliation
- GST-specific reporting
- Automated invoice sharing
- WhatsApp notification integration
- Payment gateway integration
- Employee and role-based access
- Inventory transfer between shops
- Offline-first billing
- Native mobile application
- Automated database backups
- Multi-language support
- Expense forecasting
- Business growth recommendations

---

## 🎯 Project Objectives

SmartStock aims to:

- Reduce manual business management effort.
- Improve inventory visibility.
- Simplify billing and customer credit tracking.
- Reduce avoidable stock shortages.
- Provide actionable business intelligence.
- Support small businesses in their digital transformation.
- Make intelligent retail management more accessible.

---

## 📊 Project Status

| Component | Status |
|-----------|--------|
| Frontend Architecture | Implemented |
| Authentication | Implemented |
| Multi-Shop Management | Implemented |
| Inventory Management | Implemented |
| Universal POS | Implemented |
| Billing | Implemented |
| Digital Khata | Implemented |
| Transaction History | Implemented |
| Dashboard and Analytics | Implemented |
| Smart Calendar | Implemented |
| Returns and Refunds | Implemented |
| AI Insights | Integrated |
| In-App Notifications | Implemented |
| Background Web Push | Verification Required |
| Python Forecasting Service | Integration Verification Required |
| Production Security Review | Pending |
| Final Deployment | Pending |

Implementation status represents development progress and does not constitute a complete production security or runtime certification.

---

## 🤝 Contributing

Contributions, suggestions and improvements are welcome.

Recommended contribution workflow:

1. Fork the repository.
2. Create a feature branch.
3. Implement and test the changes.
4. Commit with a descriptive message.
5. Submit a pull request.

Avoid committing sensitive environment variables, database credentials or private keys.

---

<div align="center">

# SMARTSTOCK

### Intelligent Retail. Simplified.

**Built to help businesses manage smarter, operate faster and grow with better decisions.**

React • Node.js • PostgreSQL • Python • Artificial Intelligence

⭐ Star the repository if you find this project useful.

</div>

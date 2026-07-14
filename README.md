# NestMatch | AI-Powered Room Renting Platform

NestMatch is a premium, AI-powered room-renting and tenant-matching platform. It calculates compatibility scores between tenants and room listings using the Google Gemini API with a robust, rule-based fallback system. The platform features real-time WebSocket chat for accepted applications and automated email alerts via Nodemailer.

---

## 📂 Project Structure

```
/
├── backend/
│   ├── src/
│   │   ├── config/        # DB client, Nodemailer setup, Gemini configuration
│   │   ├── middleware/    # Auth, JWT verification, Role-based route controls
│   │   ├── routes/        # Auth, Profiles, Listings, Interests, Messages, Admin API
│   │   ├── services/      # Compatibility matching, Email Notifications, WebSockets
│   │   ├── utils/         # Fallback rules engine
│   │   └── server.js      # Express server entry point
│   ├── prisma/
│   │   └── schema.prisma  # SQLite database schema definition
│   ├── uploads/           # Listing image uploads (served statically)
│   ├── .env.example       # Example environment variables for backend
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── assets/        # Frontend visual assets
│   │   ├── App.jsx        # Single-page client dashboard, routes & chat UI
│   │   ├── index.css      # Tailored styling & design themes
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
├── README.md              # Project documentation & setup instructions
└── SYSTEM_DESIGN.md      # Comprehensive system architecture & write-up
```

---

## 🚀 Quick Start Guide

### Prerequisites
- **Node.js**: v18 or higher
- **npm**: v9 or higher

### 1. Backend Setup
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd backend
   ```
2. Install the required Node packages:
   ```bash
   npm install
   ```
3. Set up the local environment file:
   ```bash
   cp .env.example .env
   ```
   *(Note: A pre-configured `.env` is already created for you in the local workspace).*
4. Initialize the SQLite database and create schemas:
   ```bash
   npx prisma db push
   ```
5. Seed the database with mock accounts, listings, and tenant profiles:
   ```bash
   node src/prisma/seed.js
   ```
6. Spin up the backend API and WebSocket server in development mode (runs on `http://localhost:3001`):
   ```bash
   npm run dev
   ```

### 2. Frontend Setup
1. Open a second terminal and navigate to the frontend folder:
   ```bash
   cd frontend
   ```
2. Install the frontend dependencies:
   ```bash
   npm install
   ```
3. Run the Vite development server (runs on `http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to `http://localhost:5173`.

---

## 🔑 Demo Seeded Credentials
Use these pre-configured user credentials to log in and test different user flows:

| Role | Email | Password | Details / Intent |
| :--- | :--- | :--- | :--- |
| **Tenant 1** | `tenant1@test.com` | `password123` | Preferred: *Downtown*, Budget: *$600 - $1100* |
| **Tenant 2** | `tenant2@test.com` | `password123` | Preferred: *West Suburbs*, Budget: *$400 - $750* |
| **Owner 1** | `owner1@test.com` | `password123` | Has 2 listings: *Downtown Core* ($950), *North Suburbs* ($550) |
| **Owner 2** | `owner2@test.com` | `password123` | Has 2 listings: *West Suburbs* ($700), *Downtown Highrise* ($1400) |
| **Admin** | `admin@test.com` | `password123` | Access to metrics, listings table, and user lists |

---

## 🔑 Environment Variables Configuration (`.env`)

Create a `.env` file in the `/backend` folder matching the variables below:

```env
# Express Server Config
PORT=3001
JWT_SECRET=your_jwt_secret_key_make_it_long_and_complex

# Google Gemini API Config
# Obtain a key from Google AI Studio. If missing, rule-based fallback scoring is used.
GEMINI_API_KEY=your_google_gemini_api_key_here

# Nodemailer SMTP Email Config (Optional)
# If omitted, Nodemailer generates a temporary Ethereal account and logs email links to the console.
SMTP_HOST=smtp.mailtrap.io
SMTP_PORT=2525
SMTP_USER=your_smtp_username
SMTP_PASS=your_smtp_password
SMTP_FROM="NestMatch Room Rentals" <noreply@nestmatch.com>
```

For frontend production build (Vite), configure these env variables on your hosting provider or in a `.env.production` file:
```env
VITE_API_BASE=https://your-backend-url.onrender.com/api
VITE_WS_BASE=wss://your-backend-url.onrender.com
```

---

## 📊 Database Schema (Prisma / SQLite)

The platform models relationships dynamically via SQLite:
- **User**: Authentication credentials and basic info. Stores one role out of `TENANT`, `OWNER`, or `ADMIN`.
- **TenantProfile**: Linked one-to-one with Tenant Users, containing preferences (`preferredLocation`, `minBudget`, `maxBudget`, `moveInDate`).
- **RoomListing**: Owned by Owner Users. Contains room characteristics (furnishing status, type, rent rate) and occupancy status (`isFilled`).
- **CompatibilityScore**: Caches matched pairs of `TenantProfile` and `RoomListing`. Flagged if resolved by the fallback engine (`isFallback`).
- **Interest**: Junction table tracking applications from Tenants to Listings (`PENDING`, `ACCEPTED`, `DECLINED`).
- **Message**: Persisted socket logs, tracking `senderId` and `receiverId` relative to `listingId`.

---

## 🤖 LLM Prompt and Mock I/O

NestMatch queries `gemini-1.5-flash` with JSON enforcement.

### 📝 System Prompt Template
```
Given this room listing: location: "{location}", rent: {rent}, room type: "{roomType}", furnishing status: "{furnishingStatus}" and this tenant profile: preferred location: "{preferredLocation}", budget range: {minBudget} to {maxBudget}, compute a compatibility score from 0 to 100 based on budget and location match. Return JSON: { "score": number, "explanation": string }
```

### 📤 Example Input Sent to Gemini
```json
{
  "room_listing": {
    "location": "Downtown Core Center",
    "rent": 950,
    "roomType": "SINGLE",
    "furnishingStatus": "FURNISHED"
  },
  "tenant_profile": {
    "preferredLocation": "Downtown",
    "minBudget": 600,
    "maxBudget": 1100
  }
}
```

### 📥 Example Output Received from Gemini
```json
{
  "score": 95,
  "explanation": "The room is located exactly in your preferred location (Downtown). The rent ($950) falls comfortably within your specified budget range of $600 to $1100. This is a very strong match!"
}
```

---

## 📬 API Routing Documentation

### 🔒 Authentication (`/api/auth`)
- **POST** `/register`: Create User. Returns token.
  * *Request Body*: `{ "email": "user@test.com", "password": "pwd", "name": "Name", "role": "TENANT" }`
- **POST** `/login`: Login. Returns token.
  * *Request Body*: `{ "email": "user@test.com", "password": "pwd" }`
- **GET** `/me`: Fetch authenticated User profile details.

### 👤 Tenant Profiles (`/api/profiles`)
- **GET** `/tenant`: Retrieve current tenant preference profile.
- **POST** `/tenant`: Create or update tenant preference profile. (Clears score caches).
  * *Request Body*: `{ "preferredLocation": "Downtown", "minBudget": 500, "maxBudget": 1000, "moveInDate": "2026-08-01" }`

### 🏠 Listings (`/api/listings`)
- **GET** `/`: List rooms. Sorted by compatibility score for tenants, owner listings for owners.
- **GET** `/:id`: Retrieve specific room listing.
- **POST** `/`: Create listing (Accepts multipart image upload).
- **PATCH** `/:id/filled`: Toggle vacant/filled status.
- **DELETE** `/:id`: Permanently delete room listing.

### 🤝 Interest Requests (`/api/interests`)
- **POST** `/:listingId`: Express interest (Triggers owner alert email if compatibility $\ge 80$).
- **GET** `/`: List sent requests (Tenants) or received requests (Owners).
- **PATCH** `/:interestId`: Accept or decline interest (Triggers tenant update email).
  * *Request Body*: `{ "status": "ACCEPTED" }`

### 💬 Messages (`/api/messages`)
- **GET** `/:listingId/:tenantId`: Retrieve message history for active thread.

---

## 🌐 Production Deployment Guide

### 1. Backend Deployment (Render or Railway)
Because SQLite uses local file storage, the server disk will reset on every redeployment unless a persistent disk volume is attached. For production, PostgreSQL or MySQL is recommended (requires modifying the provider in `prisma/schema.prisma`).

**To deploy SQLite on Render with a Persistent Disk:**
1. Create a Web Service on Render linked to your repository.
2. In the Render Dashboard, add a **Disk** under the service Settings:
   - **Mount Path**: `/data`
   - **Size**: 1 GiB
3. Change the database URL environment variable or update your database connection path in `schema.prisma` to use `/data/dev.db` (e.g. `url = "file:/data/dev.db"`).
4. Set the **Build Command**:
   ```bash
   npm install && npx prisma generate
   ```
5. Set the **Start Command**:
   ```bash
   npx prisma db push && npm start
   ```
6. Add env variables: `PORT`, `JWT_SECRET`, `GEMINI_API_KEY`, `SMTP_HOST`, etc.

---

### 2. Frontend Deployment (Vercel or Netlify)
1. Create a project on Vercel linked to your repository.
2. Select **Vite** as the framework preset.
3. Configure the root directory to `frontend`.
4. In Environment Variables, define:
   - `VITE_API_BASE` = `https://your-backend.onrender.com/api`
   - `VITE_WS_BASE` = `wss://your-backend.onrender.com`
5. Click **Deploy**. Vercel will build the frontend from `frontend/src` into static assets (`dist`) and host them securely.

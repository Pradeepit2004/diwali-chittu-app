# Diwali Chittu Management Application

A mobile-friendly, bilingual (**English & தமிழ்**) web application to manage a weekly Diwali Chittu fund, member loans with simple monthly interest, live reports, and 1-tap WhatsApp payment reminders.

## Tech Stack
- **Frontend:** React 19, Vite 7, Tailwind CSS 4, React Router (`frontend/`)
- **Backend:** Java 17, Spring Boot 3.4, Spring Security (BCrypt + Stateless JWT), Spring Data JPA (`backend/`)
- **Database:** MySQL 8 (`database/`)

## Key Features
- **Admin Authentication:** Secure single-admin login with BCrypt password hashing and JWT tokens.
- **Members & Multi-Chittu Support:** Add, edit, search, and soft deactivate/reactivate members with E.164 phone numbers, English/Tamil names, preferred language (`EN`/`TA`), and multiple chittus per member (`1–20`).
- **Weekly Payments:** Record single or multi-week payments (separate row per member per week, no duplicates, edit-only audit trail) with Cash, UPI, or Bank modes.
- **Dynamic Chittu Settings:** Configure weekly amount, duration (weeks / months / years), maximum active chittus, and start date — target amount updates automatically.
- **Member Loans & Interest (வட்டி):** Give loans to active members with monthly simple interest, 2-date close-date interest calculation, strict interest cap, non-negative Cash in Hand enforcement, and 1-tap Settle & Close.
- **Reports & Printing:** Week-wise collection breakdown, unpaid member lists, and member-wise dues with print support.
- **1-Tap WhatsApp Reminders:** Pre-filled English/Tamil payment and loan reminders via `wa.me` using your own WhatsApp, logged in `notification_logs`.

## Setup

### 1. Database (MySQL 8)
Run `database/schema.sql` in MySQL Workbench to create the `diwali_chittu` database and all tables.

### 2. Backend (Spring Boot)
1. Copy `backend/src/main/resources/application.properties.example` to `backend/src/main/resources/application.properties`.
2. Fill in your MySQL password, a strong `app.jwt.secret`, and your desired `app.admin.password`.
3. Import `backend/` as an Existing Maven Project in Eclipse (Java 17) and run `ChittuApplication`.

### 3. Frontend (Development Mode)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (or your LAN IP on mobile when both devices are on the same Wi-Fi).

### 4. Daily Production Mode (Single Server on Port 8080 + Android Home Screen + Backups)
```powershell
# 1. Build React into Spring Boot and package the single runnable JAR
.\scripts\build-production.ps1

# 2. (Once, in Admin PowerShell) Allow Android phone access on local Wi-Fi
.\scripts\allow-phone-firewall.ps1

# 3. Start the single server (serves both UI and API on port 8080)
.\scripts\start-chittu.ps1

# 4. Take a weekly UTF-8 MySQL backup (saved in backups/)
.\scripts\backup-database.ps1
```
On Android Chrome, open `http://<your-pc-ip>:8080`, tap **⋮ → Add to Home screen**, and launch **Diwali Chittu** like a native app.

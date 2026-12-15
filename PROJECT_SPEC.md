# Diwali Chittu Management Application

Stack: React + Vite (frontend), Java Spring Boot (backend), MySQL (database)
IDEs: Eclipse (backend), VS Code (frontend)

Requirements:
- 30 members initially (the app must allow adding more later)
- Each member pays Rs.250 every week for 52 weeks
- Total expected collection: Rs.3,90,000
- English and Tamil language support
- Mobile-friendly Android interface
- Only the administrator can add or modify payments
- Admin login with secure authentication (BCrypt + JWT)

UI design:
- Attractive, modern Diwali theme: deep maroon/purple with gold and orange accents, light cream background, rounded cards, soft shadows
- Clean dashboard with progress bar (collected vs Rs.3,90,000), cards for totals, and colored status badges (Paid / Pending)
- Large touch-friendly buttons, bottom navigation on mobile
- Same design for English and Tamil (Tamil-friendly font like Noto Sans Tamil)
- Use Tailwind CSS in React

Member Loans & Interest (வட்டி):
- Only ACTIVE Chittu members can receive money on interest (admin only)
- Monthly simple interest (% per month, e.g., 2% = Rs.2 per Rs.100/month)
- Flexible repayments: admin can record interest payments and partial or full principal repayments separately
- Loan closes automatically once full principal is repaid (no hard delete of loan or repayment records)
- Dashboard shows Loans & Interest alongside Chittu totals: Active Loaned Out (outstanding principal), Total Interest Earned, and Available Cash in Hand (Chittu Collected + Interest Earned - Active Loaned Out)
- Full English and Tamil support

WhatsApp notification (DEFERRED: client does not need it now; add in a future stage if requested.
The notification_logs table and members.phone_number / preferred_language stay in the database for that.):
- Every Sunday at 9:00 AM (IST) the system sends one WhatsApp message to each active member with: name, current week number, weekly amount Rs.250, total paid so far, and pending amount
- Message language follows the member's preferred language (English/Tamil)
- Each member has a phone number (with country code) and a preferred language
- Every sent message is logged in the database with status (sent/failed)
- Admin can see the log and resend failed messages
- Scheduling uses Spring @Scheduled with timezone Asia/Kolkata

Default decisions (until I change them):
- One admin account
- Members do not log in
- Weeks are numbered 1 to 52
- One payment record per member per week (no duplicates)
- Late or multiple-week payments are recorded as separate weekly records

Development rules:
- Guide me step by step, one stage at a time
- Never skip installation or configuration steps
- Give complete working code, not partial snippets
- Mention the exact file name and folder for every code block
- Explain how to run and test every module
- Fix errors before moving to the next module
- Use proper database relationships and secure authentication
- Never generate the whole project at once
- Wait for my confirmation before the next stage

Progress:
- Stage 0: Installation and configuration — Completed
- Stage 1: Architecture and database design — Completed
- Stage 2: Spring Boot project setup and MySQL connection — Completed
- Database Update 002: `members` (`phone_number`, `preferred_language`) & `notification_logs` — Completed
- Stage 3: Admin authentication (BCrypt + JWT) — Completed
- Stage 4: Members module (backend) — Completed
- Stage 5: Payments module (backend) — Completed
- Stage 6: Reports API (backend, read-only `/api/reports`) — Completed
- WhatsApp notifications — Deferred by client (future, optional)
- Stage 7: Frontend setup (Vite + React + Tailwind, Diwali theme, Tamil font) — Completed
- Stage 8: Language support, API client, login, protected routes, mobile layout — Completed
- Stage 9: Dashboard (summary cards, progress bar, this week's Paid/Pending list) — Completed
- Stage 10: Members screens (list, search, add, edit, details, deactivate/reactivate) — Completed
- Stage 11: Payments screens (by-week Paid/Pending list, record multi-week payments, edit, history) — Completed
- Stage 12: Reports screens (week-wise report, pending members per week, member-wise dues, print) — Completed
- Stage 13: Member Loans & Interest — Database migration (`member_loans`, `loan_repayments`) — Completed
- Stage 14: Member Loans & Interest — Backend API (`/api/loans`, repayments, summary) — Completed
- Stage 15: Member Loans & Interest — Frontend screens & Dashboard integration (EN/TA) — Completed
- Enhancements (Loans & Settings): Up-to-date & 2-date close-date interest calculator, strict interest cap, non-negative Cash in Hand guard, Settle & Close flow, dynamic target via Chittu Settings (`/api/settings`, `SettingsPage`, `migration_004`, `migration_005`) — Completed
- WhatsApp Reminders (Option 1): 1-Tap WhatsApp click-to-chat (`wa.me`) using existing WhatsApp in member's preferred EN/TA language + `notification_logs` history (`/api/reminders`, `RemindersPage`, integrated in Dashboard, Week Pending, and Loans) — Completed
- Multi-Chittu Support per Member: `chittu_count` (1–20 per member, `migration_006`) — auto-multiplies weekly payment, dynamic target (`activeChittus × weeklyAmount × totalWeeks`), pending calculations, capacity limit, and combined WhatsApp reminder — Completed
- Stage 16: Final polish, single-server production build (Spring Boot serving React + SPA fallback on port 8080), Android PWA manifest & icons, Windows firewall helper, and UTF-8 MySQL backup/restore scripts — Completed

Remaining roadmap:
- All stages (0–16) completed! Optional future enhancement: automated cloud WhatsApp Business API scheduler if the client requests it later.

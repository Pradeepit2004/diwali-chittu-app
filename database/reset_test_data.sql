-- ============================================================================
-- Diwali Chittu Management Application - Reset All Example / Test Data
-- Folder: database/
-- File:   database/reset_test_data.sql
--
-- Purpose:
--   Clears ALL test members, weekly payments, loans, loan repayments, and
--   WhatsApp reminder logs, and resets IDs back to 1 (first real member = CH-001).
--
-- KEEPS untouched:
--   * `admins`          (your admin login account)
--   * `chittu_settings` (your scheme settings; edit anytime in the Settings screen)
--
-- WARNING: Permanently deletes all records in the 5 data tables below.
-- Run ONCE in MySQL Workbench before entering your real live Chittu data.
-- ============================================================================

USE diwali_chittu;

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE loan_repayments;
TRUNCATE TABLE member_loans;
TRUNCATE TABLE notification_logs;
TRUNCATE TABLE payments;
TRUNCATE TABLE members;

SET FOREIGN_KEY_CHECKS = 1;

-- Verification: all 5 data tables should show 0; admins and chittu_settings stay intact
SELECT 'members' AS table_name, COUNT(*) AS row_count FROM members
UNION ALL SELECT 'payments', COUNT(*) FROM payments
UNION ALL SELECT 'member_loans', COUNT(*) FROM member_loans
UNION ALL SELECT 'loan_repayments', COUNT(*) FROM loan_repayments
UNION ALL SELECT 'notification_logs', COUNT(*) FROM notification_logs
UNION ALL SELECT 'admins (kept)', COUNT(*) FROM admins
UNION ALL SELECT 'chittu_settings (kept)', COUNT(*) FROM chittu_settings;

-- ============================================================================
-- Diwali Chittu Management Application - Incremental Migration 007
-- Folder: database/
-- File:   database/migration_007_non_member_loans.sql
--
-- Purpose:
--   Allow lending money on interest to non-chittu (outside) borrowers too:
--   1. Make `member_loans.member_id` nullable (NULL = outside borrower).
--   2. Add `borrower_name`, `borrower_name_ta`, `borrower_phone`, and
--      `borrower_language` to `member_loans`.
--
-- Note: Spring Boot also applies these columns automatically on startup
-- via SchemaMigrationRunner.java (so Render + TiDB Cloud upgrades automatically).
-- ============================================================================

USE diwali_chittu;

ALTER TABLE member_loans
    MODIFY COLUMN member_id BIGINT NULL,
    ADD COLUMN borrower_name VARCHAR(100) NULL AFTER member_id,
    ADD COLUMN borrower_name_ta VARCHAR(100) NULL AFTER borrower_name,
    ADD COLUMN borrower_phone VARCHAR(20) NULL AFTER borrower_name_ta,
    ADD COLUMN borrower_language VARCHAR(2) NULL AFTER borrower_phone;

DESCRIBE member_loans;

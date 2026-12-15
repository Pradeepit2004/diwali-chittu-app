-- ============================================================================
-- Diwali Chittu Management Application - Incremental Migration 004
-- Folder: database/
-- File:   database/migration_004_loan_duration.sql
--
-- Purpose:
--   Add `duration_months` (how many months the member took the loan for) to
--   `member_loans` without dropping any existing data.
--
-- Run this ONCE against your existing `diwali_chittu` database.
-- ============================================================================

USE diwali_chittu;

ALTER TABLE member_loans
    ADD COLUMN duration_months INT NOT NULL DEFAULT 1 AFTER monthly_interest_rate;

ALTER TABLE member_loans
    ADD CONSTRAINT chk_member_loans_duration CHECK (duration_months BETWEEN 1 AND 60);

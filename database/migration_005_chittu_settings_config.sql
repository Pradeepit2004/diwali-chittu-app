-- ============================================================================
-- Diwali Chittu Management Application - Incremental Migration 005
-- Folder: database/
-- File:   database/migration_005_chittu_settings_config.sql
--
-- Purpose:
--   1. Add duration_value, duration_unit (WEEKS/MONTHS/YEARS), and
--      max_active_members to `chittu_settings` (preserves existing data).
--   2. Widen `payments.chk_payments_week_number` from 1..52 to 1..104 so
--      schemes longer than 1 year (up to 2 years / 104 weeks) are supported.
--
-- Run ONCE against your existing `diwali_chittu` database.
-- ============================================================================

USE diwali_chittu;

ALTER TABLE chittu_settings
    ADD COLUMN duration_value INT NOT NULL DEFAULT 52 AFTER total_weeks,
    ADD COLUMN duration_unit VARCHAR(10) NOT NULL DEFAULT 'WEEKS' AFTER duration_value,
    ADD COLUMN max_active_members INT NOT NULL DEFAULT 30 AFTER duration_unit;

ALTER TABLE chittu_settings
    ADD CONSTRAINT chk_chittu_duration_value CHECK (duration_value >= 1),
    ADD CONSTRAINT chk_chittu_duration_unit CHECK (duration_unit IN ('WEEKS', 'MONTHS', 'YEARS')),
    ADD CONSTRAINT chk_chittu_max_active_members CHECK (max_active_members BETWEEN 1 AND 1000);

-- Keep start_date aligned with your active scheme start (only if untouched)
UPDATE chittu_settings
SET duration_value = total_weeks,
    duration_unit = 'WEEKS'
WHERE id = 1;

-- Widen week_number check on payments to match chittu_settings max (1..104 weeks)
ALTER TABLE payments
    DROP CHECK chk_payments_week_number,
    ADD CONSTRAINT chk_payments_week_number CHECK (week_number BETWEEN 1 AND 104);

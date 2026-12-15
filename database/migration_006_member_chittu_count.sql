-- ============================================================================
-- Diwali Chittu Management Application - Incremental Migration 006
-- Folder: database/
-- File:   database/migration_006_member_chittu_count.sql
--
-- Purpose:
--   Add `chittu_count` (1 to 20, default 1) to `members` so one member can
--   hold 2, 3, or more chittus under a single phone number & single account
--   (e.g. 2 chittus = Rs.500/week, 3 chittus = Rs.750/week).
--
-- Safe to run on your existing `diwali_chittu` database (preserves all data).
-- Run ONCE in MySQL Workbench.
-- ============================================================================

USE diwali_chittu;

ALTER TABLE members
    ADD COLUMN chittu_count INT NOT NULL DEFAULT 1 AFTER preferred_language;

ALTER TABLE members
    ADD CONSTRAINT chk_members_chittu_count CHECK (chittu_count BETWEEN 1 AND 20);

-- Verification
DESCRIBE members;
SELECT id, member_code, full_name, chittu_count, status FROM members;

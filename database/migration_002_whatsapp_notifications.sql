-- ============================================================================
-- Diwali Chittu Management Application - Incremental Migration 002
-- Folder: database/
-- File:   database/migration_002_whatsapp_notifications.sql
--
-- Purpose:
--   1. Update existing `members` table WITHOUT dropping existing data:
--      - Rename `phone` -> `phone_number` (UNIQUE, E.164 country code format)
--      - Add `preferred_language` ('EN' or 'TA', default 'EN')
--   2. Create `notification_logs` table for Sunday WhatsApp reminders & resends.
--
-- Note: Run this script ONCE against your existing `diwali_chittu` database.
-- ============================================================================

SET NAMES utf8mb4;

USE diwali_chittu;

-- ----------------------------------------------------------------------------
-- 1. Alter `members` table (preserves all existing rows)
-- ----------------------------------------------------------------------------
ALTER TABLE members
    DROP INDEX idx_members_phone,
    CHANGE COLUMN phone phone_number VARCHAR(20) NOT NULL;

ALTER TABLE members
    ADD COLUMN preferred_language VARCHAR(2) NOT NULL DEFAULT 'EN' AFTER phone_number;

ALTER TABLE members
    ADD CONSTRAINT uk_members_phone_number UNIQUE (phone_number),
    ADD CONSTRAINT chk_members_phone_number CHECK (phone_number REGEXP '^[+][1-9][0-9]{7,14}$'),
    ADD CONSTRAINT chk_members_preferred_language CHECK (preferred_language IN ('EN', 'TA'));

-- ----------------------------------------------------------------------------
-- 2. Create `notification_logs` table
--    Note: (member_id, week_number) is indexed (NOT UNIQUE) so failed messages
--    can be resent and every send attempt remains logged for audit visibility.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification_logs (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    member_id     BIGINT       NOT NULL,
    week_number   INT          NOT NULL,
    message       TEXT         NOT NULL,
    status        VARCHAR(10)  NOT NULL,
    sent_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    error_message VARCHAR(500) NULL,

    CONSTRAINT pk_notification_logs PRIMARY KEY (id),
    CONSTRAINT chk_notification_logs_week_number CHECK (week_number BETWEEN 1 AND 52),
    CONSTRAINT chk_notification_logs_status CHECK (status IN ('SENT', 'FAILED')),
    CONSTRAINT fk_notification_logs_member FOREIGN KEY (member_id)
        REFERENCES members (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    INDEX idx_notification_logs_member_week (member_id, week_number),
    INDEX idx_notification_logs_status (status),
    INDEX idx_notification_logs_sent_at (sent_at)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

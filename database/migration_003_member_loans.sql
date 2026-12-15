-- ============================================================================
-- Diwali Chittu Management Application - Incremental Migration 003
-- Folder: database/
-- File:   database/migration_003_member_loans.sql
--
-- Purpose:
--   Add Member Loans & Interest (வட்டி) tables WITHOUT touching existing data:
--     1. `member_loans`    - loans given to ACTIVE Chittu members (% per month)
--     2. `loan_repayments` - flexible INTEREST and PRINCIPAL repayment records
--
-- Safe to run against your existing `diwali_chittu` database.
-- ============================================================================

SET NAMES utf8mb4;

USE diwali_chittu;

-- ----------------------------------------------------------------------------
-- 1. member_loans
-- Each row is one loan disbursed to an active Chittu member.
-- monthly_interest_rate is a percentage per month (e.g. 2.00 = 2% / month).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS member_loans (
    id                    BIGINT         NOT NULL AUTO_INCREMENT,
    member_id             BIGINT         NOT NULL,
    principal_amount      DECIMAL(12, 2) NOT NULL,
    monthly_interest_rate DECIMAL(5, 2)  NOT NULL,
    loan_date             DATE           NOT NULL,
    payment_mode          VARCHAR(20)    NOT NULL DEFAULT 'CASH',
    status                VARCHAR(20)    NOT NULL DEFAULT 'ACTIVE',
    closed_date           DATE           NULL,
    notes                 VARCHAR(255)   NULL,
    recorded_by           BIGINT         NOT NULL,
    updated_by            BIGINT         NULL,
    created_at            DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_member_loans PRIMARY KEY (id),
    CONSTRAINT chk_member_loans_principal CHECK (principal_amount > 0),
    CONSTRAINT chk_member_loans_rate CHECK (monthly_interest_rate > 0 AND monthly_interest_rate <= 100),
    CONSTRAINT chk_member_loans_mode CHECK (payment_mode IN ('CASH', 'UPI', 'BANK_TRANSFER')),
    CONSTRAINT chk_member_loans_status CHECK (status IN ('ACTIVE', 'CLOSED')),
    CONSTRAINT fk_member_loans_member FOREIGN KEY (member_id)
        REFERENCES members (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_member_loans_recorded_by FOREIGN KEY (recorded_by)
        REFERENCES admins (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_member_loans_updated_by FOREIGN KEY (updated_by)
        REFERENCES admins (id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    INDEX idx_member_loans_member_id (member_id),
    INDEX idx_member_loans_status (status),
    INDEX idx_member_loans_loan_date (loan_date)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. loan_repayments
-- Flexible repayment ledger: each row is either an INTEREST payment or a
-- partial/full PRINCIPAL repayment for a loan.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS loan_repayments (
    id             BIGINT         NOT NULL AUTO_INCREMENT,
    loan_id        BIGINT         NOT NULL,
    repayment_type VARCHAR(20)    NOT NULL,
    amount         DECIMAL(12, 2) NOT NULL,
    payment_date   DATE           NOT NULL,
    payment_mode   VARCHAR(20)    NOT NULL DEFAULT 'CASH',
    notes          VARCHAR(255)   NULL,
    recorded_by    BIGINT         NOT NULL,
    created_at     DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_loan_repayments PRIMARY KEY (id),
    CONSTRAINT chk_loan_repayments_type CHECK (repayment_type IN ('INTEREST', 'PRINCIPAL')),
    CONSTRAINT chk_loan_repayments_amount CHECK (amount > 0),
    CONSTRAINT chk_loan_repayments_mode CHECK (payment_mode IN ('CASH', 'UPI', 'BANK_TRANSFER')),
    CONSTRAINT fk_loan_repayments_loan FOREIGN KEY (loan_id)
        REFERENCES member_loans (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_loan_repayments_recorded_by FOREIGN KEY (recorded_by)
        REFERENCES admins (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,

    INDEX idx_loan_repayments_loan_id (loan_id),
    INDEX idx_loan_repayments_type (repayment_type),
    INDEX idx_loan_repayments_payment_date (payment_date)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

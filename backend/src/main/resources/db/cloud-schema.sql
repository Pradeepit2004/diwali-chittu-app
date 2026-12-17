-- ============================================================================
-- Diwali Chittu - Cloud Auto-Init Schema (MySQL 8 / Aiven / Railway compatible)
-- Executed automatically on startup in the `prod` profile via spring.sql.init.
-- Uses CREATE TABLE IF NOT EXISTS and INSERT IGNORE so existing data is NEVER lost.
-- ============================================================================

CREATE TABLE IF NOT EXISTS admins (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    username      VARCHAR(50)  NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name     VARCHAR(100) NOT NULL,
    role          VARCHAR(20)  NOT NULL DEFAULT 'ADMIN',
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_admins PRIMARY KEY (id),
    CONSTRAINT uk_admins_username UNIQUE (username),
    CONSTRAINT chk_admins_role CHECK (role IN ('ADMIN'))
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chittu_settings (
    id                 BIGINT         NOT NULL AUTO_INCREMENT,
    scheme_name_en     VARCHAR(120)   NOT NULL,
    scheme_name_ta     VARCHAR(120)   NOT NULL,
    weekly_amount      DECIMAL(10, 2) NOT NULL DEFAULT 250.00,
    total_weeks        INT            NOT NULL DEFAULT 52,
    duration_value     INT            NOT NULL DEFAULT 52,
    duration_unit      VARCHAR(10)    NOT NULL DEFAULT 'WEEKS',
    max_active_members INT            NOT NULL DEFAULT 30,
    start_date         DATE           NOT NULL,
    is_active          BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_chittu_settings PRIMARY KEY (id),
    CONSTRAINT chk_chittu_weekly_amount CHECK (weekly_amount > 0),
    CONSTRAINT chk_chittu_total_weeks CHECK (total_weeks BETWEEN 1 AND 104),
    CONSTRAINT chk_chittu_duration_value CHECK (duration_value >= 1),
    CONSTRAINT chk_chittu_duration_unit CHECK (duration_unit IN ('WEEKS', 'MONTHS', 'YEARS')),
    CONSTRAINT chk_chittu_max_active_members CHECK (max_active_members BETWEEN 1 AND 1000)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS members (
    id                 BIGINT       NOT NULL AUTO_INCREMENT,
    member_code        VARCHAR(20)  NOT NULL,
    full_name          VARCHAR(100) NOT NULL,
    full_name_ta       VARCHAR(100) NULL,
    phone_number       VARCHAR(20)  NOT NULL,
    preferred_language VARCHAR(2)   NOT NULL DEFAULT 'EN',
    chittu_count       INT          NOT NULL DEFAULT 1,
    address            VARCHAR(255) NULL,
    join_date          DATE         NOT NULL,
    status             VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_by         BIGINT       NULL,
    created_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_members PRIMARY KEY (id),
    CONSTRAINT uk_members_member_code UNIQUE (member_code),
    CONSTRAINT uk_members_phone_number UNIQUE (phone_number),
    CONSTRAINT chk_members_phone_number CHECK (phone_number REGEXP '^[+][1-9][0-9]{7,14}$'),
    CONSTRAINT chk_members_preferred_language CHECK (preferred_language IN ('EN', 'TA')),
    CONSTRAINT chk_members_chittu_count CHECK (chittu_count BETWEEN 1 AND 20),
    CONSTRAINT chk_members_status CHECK (status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT fk_members_created_by FOREIGN KEY (created_by)
        REFERENCES admins (id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    INDEX idx_members_status (status),
    INDEX idx_members_full_name (full_name)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payments (
    id           BIGINT         NOT NULL AUTO_INCREMENT,
    member_id    BIGINT         NOT NULL,
    week_number  INT            NOT NULL,
    amount       DECIMAL(10, 2) NOT NULL DEFAULT 250.00,
    payment_date DATE           NOT NULL,
    payment_mode VARCHAR(20)    NOT NULL DEFAULT 'CASH',
    notes        VARCHAR(255)   NULL,
    recorded_by  BIGINT         NOT NULL,
    updated_by   BIGINT         NULL,
    created_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME       NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT pk_payments PRIMARY KEY (id),
    CONSTRAINT uk_payments_member_week UNIQUE (member_id, week_number),
    CONSTRAINT chk_payments_week_number CHECK (week_number BETWEEN 1 AND 104),
    CONSTRAINT chk_payments_amount CHECK (amount > 0),
    CONSTRAINT chk_payments_mode CHECK (payment_mode IN ('CASH', 'UPI', 'BANK_TRANSFER')),
    CONSTRAINT fk_payments_member FOREIGN KEY (member_id)
        REFERENCES members (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_payments_recorded_by FOREIGN KEY (recorded_by)
        REFERENCES admins (id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE,
    CONSTRAINT fk_payments_updated_by FOREIGN KEY (updated_by)
        REFERENCES admins (id)
        ON DELETE SET NULL
        ON UPDATE CASCADE,

    INDEX idx_payments_week_number (week_number),
    INDEX idx_payments_payment_date (payment_date)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notification_logs (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    member_id     BIGINT       NOT NULL,
    week_number   INT          NOT NULL,
    message       TEXT         NOT NULL,
    status        VARCHAR(10)  NOT NULL,
    sent_at       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    error_message VARCHAR(500) NULL,

    CONSTRAINT pk_notification_logs PRIMARY KEY (id),
    CONSTRAINT chk_notification_logs_week_number CHECK (week_number BETWEEN 1 AND 104),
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

CREATE TABLE IF NOT EXISTS member_loans (
    id                    BIGINT         NOT NULL AUTO_INCREMENT,
    member_id             BIGINT         NULL,
    borrower_name         VARCHAR(100)   NULL,
    borrower_name_ta      VARCHAR(100)   NULL,
    borrower_phone        VARCHAR(20)    NULL,
    borrower_language     VARCHAR(2)     NULL,
    principal_amount      DECIMAL(12, 2) NOT NULL,
    monthly_interest_rate DECIMAL(5, 2)  NOT NULL,
    duration_months       INT            NOT NULL DEFAULT 1,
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
    CONSTRAINT chk_member_loans_duration CHECK (duration_months BETWEEN 1 AND 60),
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

INSERT IGNORE INTO chittu_settings (
    id, scheme_name_en, scheme_name_ta, weekly_amount, total_weeks,
    duration_value, duration_unit, max_active_members, start_date, is_active
) VALUES (
    1, 'Diwali Chittu', 'தீபாவளி சிட்டு', 250.00, 52,
    52, 'WEEKS', 30, CURRENT_DATE, TRUE
);

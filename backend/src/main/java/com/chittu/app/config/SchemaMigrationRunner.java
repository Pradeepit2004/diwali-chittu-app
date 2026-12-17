package com.chittu.app.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

// Applies safe, idempotent schema upgrades on startup (works on local MySQL 8 and TiDB Cloud)
@Component
@Order(1)
public class SchemaMigrationRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(SchemaMigrationRunner.class);

    private final JdbcTemplate jdbcTemplate;

    public SchemaMigrationRunner(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        ensureNonMemberLoanColumns();
    }

    private void ensureNonMemberLoanColumns() {
        if (!tableExists("member_loans")) {
            return;
        }

        // 1. Allow NULL member_id for outside (non-chittu) borrowers
        String nullable = jdbcTemplate.queryForObject(
                """
                SELECT IS_NULLABLE
                FROM information_schema.columns
                WHERE table_schema = DATABASE()
                  AND table_name = 'member_loans'
                  AND column_name = 'member_id'
                """,
                String.class);
        if ("NO".equalsIgnoreCase(nullable)) {
            jdbcTemplate.execute("ALTER TABLE member_loans MODIFY COLUMN member_id BIGINT NULL");
            log.info("Schema upgrade applied: member_loans.member_id is now nullable (supports outside borrowers).");
        }

        // 2. Add outside borrower columns if missing
        addColumnIfMissing("member_loans", "borrower_name",
                "ALTER TABLE member_loans ADD COLUMN borrower_name VARCHAR(100) NULL AFTER member_id");
        addColumnIfMissing("member_loans", "borrower_name_ta",
                "ALTER TABLE member_loans ADD COLUMN borrower_name_ta VARCHAR(100) NULL AFTER borrower_name");
        addColumnIfMissing("member_loans", "borrower_phone",
                "ALTER TABLE member_loans ADD COLUMN borrower_phone VARCHAR(20) NULL AFTER borrower_name_ta");
        addColumnIfMissing("member_loans", "borrower_language",
                "ALTER TABLE member_loans ADD COLUMN borrower_language VARCHAR(2) NULL AFTER borrower_phone");
    }

    private boolean tableExists(String tableName) {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM information_schema.tables
                WHERE table_schema = DATABASE()
                  AND table_name = ?
                """,
                Integer.class,
                tableName);
        return count != null && count > 0;
    }

    private void addColumnIfMissing(String tableName, String columnName, String alterSql) {
        Integer count = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM information_schema.columns
                WHERE table_schema = DATABASE()
                  AND table_name = ?
                  AND column_name = ?
                """,
                Integer.class,
                tableName,
                columnName);
        if (count == null || count == 0) {
            jdbcTemplate.execute(alterSql);
            log.info("Schema upgrade applied: added {}.{}", tableName, columnName);
        }
    }
}

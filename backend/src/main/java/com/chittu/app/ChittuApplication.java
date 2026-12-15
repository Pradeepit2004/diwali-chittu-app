package com.chittu.app;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.jdbc.core.JdbcTemplate;

@SpringBootApplication
public class ChittuApplication {

    private static final Logger log = LoggerFactory.getLogger(ChittuApplication.class);

    public static void main(String[] args) {
        SpringApplication.run(ChittuApplication.class, args);
    }

    @Bean
    CommandLineRunner verifyDatabaseConnection(JdbcTemplate jdbcTemplate) {
        return args -> {
            Map<String, Object> dbInfo = jdbcTemplate.queryForMap(
                    "SELECT DATABASE() AS db_name, VERSION() AS mysql_version");
            List<String> tables = jdbcTemplate.queryForList("SHOW TABLES", String.class);
            Integer settingsCount = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM chittu_settings", Integer.class);

            log.info("====================================================");
            log.info("MySQL Connection Verified!");
            log.info("Database        : {}", dbInfo.get("db_name"));
            log.info("MySQL Version   : {}", dbInfo.get("mysql_version"));
            log.info("Tables Found    : {}", tables);
            log.info("chittu_settings : {} row(s)", settingsCount);
            log.info("====================================================");
        };
    }
}

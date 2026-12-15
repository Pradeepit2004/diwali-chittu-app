package com.chittu.app.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import com.chittu.app.entity.Admin;
import com.chittu.app.repository.AdminRepository;

@Component
public class DataInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(DataInitializer.class);

    private final AdminRepository adminRepository;
    private final PasswordEncoder passwordEncoder;
    private final String adminUsername;
    private final String adminPassword;
    private final String adminFullName;

    public DataInitializer(
            AdminRepository adminRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.admin.username}") String adminUsername,
            @Value("${app.admin.password}") String adminPassword,
            @Value("${app.admin.full-name}") String adminFullName) {
        this.adminRepository = adminRepository;
        this.passwordEncoder = passwordEncoder;
        this.adminUsername = adminUsername;
        this.adminPassword = adminPassword;
        this.adminFullName = adminFullName;
    }

    @Override
    public void run(String... args) {
        long existingAdmins = adminRepository.count();
        if (existingAdmins > 0) {
            log.info("Admin account already exists ({} record(s)); skipping default admin seed.", existingAdmins);
            return;
        }

        if (adminUsername == null || adminUsername.isBlank()
                || adminPassword == null || adminPassword.isBlank()) {
            throw new IllegalStateException(
                    "Default admin username and password must be configured in application.properties.");
        }

        String bcryptHash = passwordEncoder.encode(adminPassword);
        Admin admin = new Admin(adminUsername.trim(), bcryptHash, adminFullName.trim());
        adminRepository.save(admin);

        log.info("Default admin account seeded: username='{}' (password stored as BCrypt hash).",
                admin.getUsername());
    }
}

package com.chittu.app.service;

import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.chittu.app.dto.AdminProfileResponse;
import com.chittu.app.dto.LoginRequest;
import com.chittu.app.dto.LoginResponse;
import com.chittu.app.entity.Admin;
import com.chittu.app.repository.AdminRepository;
import com.chittu.app.security.JwtService;

@Service
public class AuthService {

    private final AuthenticationManager authenticationManager;
    private final AdminRepository adminRepository;
    private final JwtService jwtService;

    public AuthService(
            AuthenticationManager authenticationManager,
            AdminRepository adminRepository,
            JwtService jwtService) {
        this.authenticationManager = authenticationManager;
        this.adminRepository = adminRepository;
        this.jwtService = jwtService;
    }

    public LoginResponse login(LoginRequest request) {
        String username = request.getUsername().trim();

        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(username, request.getPassword()));

        Admin admin = adminRepository.findByUsername(username)
                .orElseThrow(() -> new BadCredentialsException("Invalid username or password"));

        String token = jwtService.generateToken(admin);
        return new LoginResponse(token, "Bearer", jwtService.getExpirationMs(), toProfile(admin));
    }

    public AdminProfileResponse getCurrentAdmin(String username) {
        Admin admin = adminRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Admin not found: " + username));
        return toProfile(admin);
    }

    private AdminProfileResponse toProfile(Admin admin) {
        return new AdminProfileResponse(
                admin.getId(),
                admin.getUsername(),
                admin.getFullName(),
                admin.getRole(),
                admin.isActive());
    }
}

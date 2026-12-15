package com.chittu.app.dto;

public class LoginResponse {

    private String token;
    private String tokenType;
    private long expiresInMs;
    private AdminProfileResponse admin;

    public LoginResponse(String token, String tokenType, long expiresInMs, AdminProfileResponse admin) {
        this.token = token;
        this.tokenType = tokenType;
        this.expiresInMs = expiresInMs;
        this.admin = admin;
    }

    public String getToken() {
        return token;
    }

    public String getTokenType() {
        return tokenType;
    }

    public long getExpiresInMs() {
        return expiresInMs;
    }

    public AdminProfileResponse getAdmin() {
        return admin;
    }
}

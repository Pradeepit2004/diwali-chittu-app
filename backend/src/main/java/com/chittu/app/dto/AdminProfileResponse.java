package com.chittu.app.dto;

public class AdminProfileResponse {

    private Long id;
    private String username;
    private String fullName;
    private String role;
    private boolean active;

    public AdminProfileResponse(Long id, String username, String fullName, String role, boolean active) {
        this.id = id;
        this.username = username;
        this.fullName = fullName;
        this.role = role;
        this.active = active;
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getFullName() {
        return fullName;
    }

    public String getRole() {
        return role;
    }

    public boolean isActive() {
        return active;
    }
}

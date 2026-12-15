package com.chittu.app.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;

// Outgoing JSON representation of a Diwali Chittu member
public class MemberResponse {

    private Long id;
    private String memberCode;
    private String name;
    private String tamilName;
    private String phoneNumber;
    private String preferredLanguage;
    private int chittuCount;
    private String address;
    private LocalDate joinDate;
    private boolean active;
    private String status;
    private String createdBy;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public MemberResponse(
            Long id,
            String memberCode,
            String name,
            String tamilName,
            String phoneNumber,
            String preferredLanguage,
            int chittuCount,
            String address,
            LocalDate joinDate,
            boolean active,
            String status,
            String createdBy,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
        this.id = id;
        this.memberCode = memberCode;
        this.name = name;
        this.tamilName = tamilName;
        this.phoneNumber = phoneNumber;
        this.preferredLanguage = preferredLanguage;
        this.chittuCount = chittuCount;
        this.address = address;
        this.joinDate = joinDate;
        this.active = active;
        this.status = status;
        this.createdBy = createdBy;
        this.createdAt = createdAt;
        this.updatedAt = updatedAt;
    }

    public Long getId() {
        return id;
    }

    public String getMemberCode() {
        return memberCode;
    }

    public String getName() {
        return name;
    }

    public String getTamilName() {
        return tamilName;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public String getPreferredLanguage() {
        return preferredLanguage;
    }

    public int getChittuCount() {
        return chittuCount;
    }

    public String getAddress() {
        return address;
    }

    public LocalDate getJoinDate() {
        return joinDate;
    }

    public boolean isActive() {
        return active;
    }

    public String getStatus() {
        return status;
    }

    public String getCreatedBy() {
        return createdBy;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}

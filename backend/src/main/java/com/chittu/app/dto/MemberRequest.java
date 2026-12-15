package com.chittu.app.dto;

import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonAlias;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// Request payload for adding or editing a Diwali Chittu member
public class MemberRequest {

    @JsonAlias("member_code")
    @Size(max = 20, message = "Member code must be at most 20 characters")
    @Pattern(
            regexp = "^$|^[A-Za-z0-9_-]{2,20}$",
            message = "Member code must be 2-20 characters using letters, digits, '-' or '_'")
    private String memberCode;

    @JsonAlias({"fullName", "full_name"})
    @NotBlank(message = "Member name is required")
    @Size(min = 2, max = 100, message = "Member name must be between 2 and 100 characters")
    private String name;

    @JsonAlias({"fullNameTa", "full_name_ta", "tamil_name"})
    @Size(max = 100, message = "Tamil name must be at most 100 characters")
    private String tamilName;

    @JsonAlias("phone_number")
    @NotBlank(message = "Phone number is required")
    @Size(max = 20, message = "Phone number must be at most 20 characters")
    @Pattern(
            regexp = "^\\+[1-9]\\d{7,14}$",
            message = "Phone number must include country code (for example, +919876543210)")
    private String phoneNumber;

    @JsonAlias("preferred_language")
    @NotBlank(message = "Preferred language is required")
    @Pattern(
            regexp = "^(?i)(EN|TA)$",
            message = "Preferred language must be EN or TA")
    private String preferredLanguage;

    @JsonAlias("chittu_count")
    @Min(value = 1, message = "Chittu count must be between 1 and 20")
    @Max(value = 20, message = "Chittu count must be between 1 and 20")
    private Integer chittuCount = 1;

    @Size(max = 255, message = "Address must be at most 255 characters")
    private String address;

    @JsonAlias("join_date")
    private LocalDate joinDate;

    public MemberRequest() {
    }

    public String getMemberCode() {
        return memberCode;
    }

    public void setMemberCode(String memberCode) {
        this.memberCode = memberCode;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getTamilName() {
        return tamilName;
    }

    public void setTamilName(String tamilName) {
        this.tamilName = tamilName;
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
    }

    public String getPreferredLanguage() {
        return preferredLanguage;
    }

    public void setPreferredLanguage(String preferredLanguage) {
        this.preferredLanguage = preferredLanguage;
    }

    public Integer getChittuCount() {
        return chittuCount;
    }

    public void setChittuCount(Integer chittuCount) {
        this.chittuCount = chittuCount;
    }

    public String getAddress() {
        return address;
    }

    public void setAddress(String address) {
        this.address = address;
    }

    public LocalDate getJoinDate() {
        return joinDate;
    }

    public void setJoinDate(LocalDate joinDate) {
        this.joinDate = joinDate;
    }
}

package com.chittu.app.entity;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;

// Matches chk_loan_repayments_type in MySQL loan_repayments table
public enum RepaymentType {
    INTEREST,
    PRINCIPAL;

    @JsonCreator
    public static RepaymentType fromValue(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        return switch (value) {
            case "INTEREST" -> INTEREST;
            case "PRINCIPAL" -> PRINCIPAL;
            default -> throw new IllegalArgumentException("Repayment type must be INTEREST or PRINCIPAL");
        };
    }
}

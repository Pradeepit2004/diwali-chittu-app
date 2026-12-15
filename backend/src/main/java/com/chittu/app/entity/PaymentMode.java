package com.chittu.app.entity;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;

// Matches chk_payments_mode in MySQL (CASH, UPI, BANK_TRANSFER).
// The API also accepts "BANK" and stores it as BANK_TRANSFER.
public enum PaymentMode {
    CASH,
    UPI,
    BANK_TRANSFER;

    // Lenient JSON parsing: case-insensitive, "BANK" alias, blank -> null (service defaults to CASH)
    @JsonCreator
    public static PaymentMode fromValue(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        return switch (value) {
            case "CASH" -> CASH;
            case "UPI" -> UPI;
            case "BANK", "BANK_TRANSFER" -> BANK_TRANSFER;
            default -> throw new IllegalArgumentException("Payment mode must be CASH, UPI or BANK");
        };
    }
}

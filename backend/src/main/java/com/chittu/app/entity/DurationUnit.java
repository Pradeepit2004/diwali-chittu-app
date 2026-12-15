package com.chittu.app.entity;

import java.util.Locale;

import com.fasterxml.jackson.annotation.JsonCreator;

// Matches chk_chittu_duration_unit in MySQL chittu_settings table
public enum DurationUnit {
    WEEKS,
    MONTHS,
    YEARS;

    @JsonCreator
    public static DurationUnit fromValue(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.trim().toUpperCase(Locale.ROOT);
        return switch (value) {
            case "WEEK", "WEEKS" -> WEEKS;
            case "MONTH", "MONTHS" -> MONTHS;
            case "YEAR", "YEARS" -> YEARS;
            default -> throw new IllegalArgumentException("Duration unit must be WEEKS, MONTHS, or YEARS");
        };
    }

    // Converts a user-friendly duration (e.g. 6 months, 1 year, 52 weeks) into total Chittu weeks
    public int toTotalWeeks(int durationValue) {
        return switch (this) {
            case WEEKS -> durationValue;
            case MONTHS -> (int) Math.round(durationValue * 52.0 / 12.0);
            case YEARS -> durationValue * 52;
        };
    }
}

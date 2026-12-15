package com.chittu.app.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.chittu.app.entity.DurationUnit;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// Request & response shapes for /api/settings (Chittu scheme configuration)
public final class SettingsDtos {

    private SettingsDtos() {
    }

    public record UpdateSettingsRequest(
            @NotBlank(message = "English scheme name is required")
            @Size(max = 120, message = "Scheme name must be at most 120 characters")
            String schemeNameEn,

            @NotBlank(message = "Tamil scheme name is required")
            @Size(max = 120, message = "Tamil scheme name must be at most 120 characters")
            String schemeNameTa,

            @NotNull(message = "Weekly amount is required")
            @DecimalMin(value = "0.00", inclusive = false, message = "Weekly amount must be greater than 0")
            @Digits(integer = 8, fraction = 2, message = "Weekly amount can have at most 8 digits and 2 decimals")
            BigDecimal weeklyAmount,

            @NotNull(message = "Duration is required")
            @Min(value = 1, message = "Duration must be at least 1")
            @Max(value = 104, message = "Duration cannot exceed 104 weeks (2 years)")
            Integer durationValue,

            @NotNull(message = "Duration unit is required (WEEKS, MONTHS, or YEARS)")
            DurationUnit durationUnit,

            @NotNull(message = "Maximum active members is required")
            @Min(value = 1, message = "Maximum active members must be at least 1")
            @Max(value = 1000, message = "Maximum active members cannot exceed 1000")
            Integer maxActiveMembers,

            @NotNull(message = "Start date is required")
            LocalDate startDate) {
    }

    public record SettingsResponse(
            Long id,
            String schemeNameEn,
            String schemeNameTa,
            BigDecimal weeklyAmount,
            Integer totalWeeks,
            Integer durationValue,
            String durationUnit,
            Integer maxActiveMembers,
            LocalDate startDate,
            long activeMembers,
            long activeChittus,
            int maxPaidWeek,
            BigDecimal targetAmount,
            BigDecimal fullCapacityTargetAmount) {
    }
}

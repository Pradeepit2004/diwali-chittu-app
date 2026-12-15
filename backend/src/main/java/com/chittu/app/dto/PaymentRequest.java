package com.chittu.app.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.chittu.app.entity.PaymentMode;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

// Incoming JSON for adding or editing a weekly payment.
// amount defaults to 250, paymentDate to today, paymentMode to CASH (handled in PaymentService).
public record PaymentRequest(

        @NotNull(message = "Member id is required")
        @Positive(message = "Member id must be a positive number")
        Long memberId,

        @NotNull(message = "Week number is required")
        @Min(value = 1, message = "Week number must be at least 1")
        @Max(value = 104, message = "Week number cannot exceed 104")
        Integer weekNumber,

        @DecimalMin(value = "0.00", inclusive = false, message = "Amount must be greater than 0")
        @Digits(integer = 8, fraction = 2, message = "Amount can have at most 8 digits and 2 decimal places")
        BigDecimal amount,

        @PastOrPresent(message = "Payment date cannot be in the future")
        LocalDate paymentDate,

        // Accepts CASH, UPI, BANK or BANK_TRANSFER (see PaymentMode.fromValue)
        PaymentMode paymentMode,

        @Size(max = 255, message = "Notes must be at most 255 characters")
        String notes) {
}

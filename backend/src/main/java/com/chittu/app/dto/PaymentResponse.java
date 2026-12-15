package com.chittu.app.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import com.chittu.app.entity.Member;
import com.chittu.app.entity.Payment;

// Outgoing JSON for a weekly payment (never exposes admin password data)
public record PaymentResponse(
        Long id,
        Long memberId,
        String memberCode,
        String memberName,
        Integer weekNumber,
        BigDecimal amount,
        LocalDate paymentDate,
        String paymentMode,
        String notes,
        String recordedBy,
        String updatedBy,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {

    // Builds the response from an entity; call inside a transaction so lazy links load
    public static PaymentResponse from(Payment p) {
        Member m = p.getMember();
        return new PaymentResponse(
                p.getId(),
                m.getId(),
                m.getMemberCode(),
                m.getFullName(),
                p.getWeekNumber(),
                p.getAmount(),
                p.getPaymentDate(),
                p.getPaymentMode() != null ? p.getPaymentMode().name() : null,
                p.getNotes(),
                p.getRecordedBy() != null ? p.getRecordedBy().getUsername() : null,
                p.getUpdatedBy() != null ? p.getUpdatedBy().getUsername() : null,
                p.getCreatedAt(),
                p.getUpdatedAt());
    }
}

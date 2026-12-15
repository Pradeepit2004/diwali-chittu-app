package com.chittu.app.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

// Request and response shapes for 1-tap WhatsApp reminders (/api/reminders)
public final class ReminderDtos {

    private ReminderDtos() {
    }

    // One active member row ready for 1-tap WhatsApp sending
    public record MemberReminderRow(
            Long memberId,
            String memberCode,
            String name,
            String tamilName,
            String phoneNumber,
            String preferredLanguage,
            int chittuCount,
            int weekNumber,
            boolean paidThisWeek,
            BigDecimal weeklyAmount,
            BigDecimal totalPaid,
            int pendingWeeksCount,
            BigDecimal pendingAmount,
            String message,
            String whatsappUrl,
            boolean reminded,
            LocalDateTime lastSentAt) {
    }

    // GET /api/reminders?week=
    public record WeekRemindersResponse(
            int weekNumber,
            int totalWeeks,
            BigDecimal weeklyAmount,
            int totalActiveMembers,
            int pendingPaymentCount,
            int remindedCount,
            List<MemberReminderRow> members) {
    }

    // POST /api/reminders/log (logged when admin taps Send on WhatsApp)
    public record LogReminderRequest(
            @NotNull(message = "Member id is required")
            @Positive(message = "Member id must be a positive number")
            Long memberId,

            @NotNull(message = "Week number is required")
            @Min(value = 1, message = "Week number must be at least 1")
            @Max(value = 104, message = "Week number cannot exceed 104")
            Integer weekNumber,

            @NotBlank(message = "Message text is required")
            @Size(max = 2000, message = "Message text is too long")
            String message) {
    }

    // GET /api/reminders/logs?week=
    public record NotificationLogResponse(
            Long id,
            Long memberId,
            String memberCode,
            String memberName,
            String memberTamilName,
            String phoneNumber,
            int weekNumber,
            String message,
            String status,
            LocalDateTime sentAt,
            String errorMessage) {
    }
}

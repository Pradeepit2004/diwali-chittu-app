package com.chittu.app.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// All response shapes for /api/reports, kept together in one file
public final class ReportDtos {

    private ReportDtos() {
    }

    // GET /api/reports/summary (targetAmount = activeChittus x weeklyAmount x totalWeeks)
    public record SummaryReport(
            BigDecimal targetAmount,
            BigDecimal totalCollected,
            BigDecimal remainingAmount,
            BigDecimal percentCollected,
            long paymentCount,
            long activeMembers,
            long activeChittus,
            int currentWeek,
            int totalWeeks,
            BigDecimal weeklyAmount,
            LocalDate startDate,
            BigDecimal expectedUpToCurrentWeek,
            BigDecimal collectedUpToCurrentWeek,
            BigDecimal pendingUpToCurrentWeek,
            int durationValue,
            String durationUnit,
            int maxActiveMembers,
            String schemeNameEn,
            String schemeNameTa) {
    }

    // One member row in GET /api/reports/members
    public record MemberReport(
            Long id,
            String memberCode,
            String name,
            String tamilName,
            String phoneNumber,
            String status,
            int chittuCount,
            BigDecimal memberWeeklyAmount,
            int weeksPaid,
            BigDecimal totalPaid,
            List<Integer> paidWeeks,
            List<Integer> partialWeeks,
            List<Integer> pendingWeeks,
            int pendingCount,
            BigDecimal pendingAmount,
            boolean upToDate) {
    }

    // GET /api/reports/members
    public record MembersReport(
            int upToWeek,
            BigDecimal weeklyAmount,
            int memberCount,
            List<MemberReport> members) {
    }

    // One week row in GET /api/reports/weeks
    public record WeekReport(
            int weekNumber,
            boolean due,
            long paidCount,
            BigDecimal totalCollected,
            BigDecimal expectedAmount,
            long pendingCount) {
    }

    // GET /api/reports/weeks
    public record WeeksReport(
            int currentWeek,
            long activeMembers,
            long activeChittus,
            BigDecimal weeklyAmount,
            List<WeekReport> weeks) {
    }

    // One unpaid or partially-paid member in GET /api/reports/weeks/{week}/pending
    public record PendingMember(
            Long id,
            String memberCode,
            String name,
            String tamilName,
            String phoneNumber,
            String preferredLanguage,
            int chittuCount,
            BigDecimal memberWeeklyAmount,
            Long paymentId,
            BigDecimal paidAmount,
            BigDecimal pendingAmount) {
    }

    // GET /api/reports/weeks/{week}/pending
    public record WeekPendingReport(
            int weekNumber,
            boolean due,
            BigDecimal weeklyAmount,
            long activeMembers,
            long paidCount,
            int pendingCount,
            BigDecimal pendingAmount,
            List<PendingMember> members) {
    }
}

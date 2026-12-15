package com.chittu.app.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.chittu.app.dto.ReportDtos.MemberReport;
import com.chittu.app.dto.ReportDtos.MembersReport;
import com.chittu.app.dto.ReportDtos.PendingMember;
import com.chittu.app.dto.ReportDtos.SummaryReport;
import com.chittu.app.dto.ReportDtos.WeekPendingReport;
import com.chittu.app.dto.ReportDtos.WeekReport;
import com.chittu.app.dto.ReportDtos.WeeksReport;
import com.chittu.app.entity.ChittuSetting;
import com.chittu.app.entity.MemberStatus;
import com.chittu.app.repository.ReportRepository;
import com.chittu.app.repository.ReportRepository.MemberView;
import com.chittu.app.repository.ReportRepository.PaidWeekView;

// Builds read-only collection reports using live ChittuSettings (dynamic target = activeMembers x weeklyAmount x totalWeeks)
@Service
@Transactional(readOnly = true)
public class ReportService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");

    private final ReportRepository reportRepository;
    private final ChittuSettingsService settingsService;

    public ReportService(ReportRepository reportRepository, ChittuSettingsService settingsService) {
        this.reportRepository = reportRepository;
        this.settingsService = settingsService;
    }

    // Week 1 starts on settings.startDate; 0 means the scheme has not started yet
    public int currentWeek() {
        return currentWeek(settingsService.getActiveSettings());
    }

    private int currentWeek(ChittuSetting s) {
        LocalDate today = LocalDate.now(IST);
        if (today.isBefore(s.getStartDate())) {
            return 0;
        }
        long days = ChronoUnit.DAYS.between(s.getStartDate(), today);
        return (int) Math.min(s.getTotalWeeks(), days / 7 + 1);
    }

    public SummaryReport summary() {
        ChittuSetting s = settingsService.getActiveSettings();
        BigDecimal weeklyAmount = money(s.getWeeklyAmount());
        int totalWeeks = s.getTotalWeeks();
        int week = currentWeek(s);

        long activeMembers = reportRepository.countMembersByStatus(MemberStatus.ACTIVE);
        long activeChittus = reportRepository.sumChittuCountByStatus(MemberStatus.ACTIVE);
        BigDecimal totalCollected = money(reportRepository.sumAllAmounts());
        long paymentCount = reportRepository.countAllPayments();

        // Dynamic target = total active chittus x weekly amount x total weeks
        BigDecimal targetAmount = weeklyAmount
                .multiply(BigDecimal.valueOf(activeChittus))
                .multiply(BigDecimal.valueOf(totalWeeks))
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal remaining = atLeastZero(targetAmount.subtract(totalCollected));
        BigDecimal percent = targetAmount.signum() == 0
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : totalCollected.multiply(BigDecimal.valueOf(100))
                        .divide(targetAmount, 2, RoundingMode.HALF_UP);

        BigDecimal expectedSoFar = weeklyAmount
                .multiply(BigDecimal.valueOf(activeChittus))
                .multiply(BigDecimal.valueOf(week));
        BigDecimal collectedSoFar = week == 0
                ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                : money(reportRepository.sumAmountsUpToWeek(week, MemberStatus.ACTIVE));
        BigDecimal pendingSoFar = atLeastZero(expectedSoFar.subtract(collectedSoFar));

        return new SummaryReport(
                targetAmount,
                totalCollected,
                remaining,
                percent,
                paymentCount,
                activeMembers,
                activeChittus,
                week,
                totalWeeks,
                weeklyAmount,
                s.getStartDate(),
                expectedSoFar,
                collectedSoFar,
                pendingSoFar,
                s.getDurationValue(),
                s.getDurationUnit().name(),
                s.getMaxActiveMembers(),
                s.getSchemeNameEn(),
                s.getSchemeNameTa());
    }

    public MembersReport memberReports(boolean activeOnly, Integer upToWeek) {
        ChittuSetting s = settingsService.getActiveSettings();
        BigDecimal weeklyAmount = money(s.getWeeklyAmount());
        int totalWeeks = s.getTotalWeeks();
        int limit = upToWeek == null ? currentWeek(s) : validateWeek(upToWeek, totalWeeks, "upToWeek");

        List<MemberView> members = reportRepository.findMembersForReport(activeOnly ? MemberStatus.ACTIVE : null);
        Map<Long, List<PaidWeekView>> paidByMember = reportRepository.findAllPaidWeeks().stream()
                .collect(Collectors.groupingBy(PaidWeekView::getMemberId));

        List<MemberReport> rows = new ArrayList<>();
        for (MemberView m : members) {
            List<PaidWeekView> payments = paidByMember.getOrDefault(m.getId(), List.of());

            Set<Integer> paidWeeks = new TreeSet<>();
            BigDecimal totalPaid = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            for (PaidWeekView p : payments) {
                paidWeeks.add(p.getWeekNumber());
                totalPaid = totalPaid.add(p.getAmount());
            }

            List<Integer> pendingWeeks = IntStream.rangeClosed(1, limit)
                    .filter(w -> !paidWeeks.contains(w))
                    .boxed()
                    .toList();

            int chittuCount = safeChittuCount(m.getChittuCount());
            BigDecimal memberWeekly = weeklyAmount.multiply(BigDecimal.valueOf(chittuCount))
                    .setScale(2, RoundingMode.HALF_UP);

            rows.add(new MemberReport(
                    m.getId(),
                    m.getMemberCode(),
                    m.getName(),
                    m.getTamilName(),
                    m.getPhoneNumber(),
                    m.getStatus().name(),
                    chittuCount,
                    memberWeekly,
                    paidWeeks.size(),
                    totalPaid,
                    List.copyOf(paidWeeks),
                    pendingWeeks,
                    pendingWeeks.size(),
                    memberWeekly.multiply(BigDecimal.valueOf(pendingWeeks.size())),
                    pendingWeeks.isEmpty()));
        }

        return new MembersReport(limit, weeklyAmount, rows.size(), rows);
    }

    public WeeksReport weekReports() {
        ChittuSetting s = settingsService.getActiveSettings();
        BigDecimal weeklyAmount = money(s.getWeeklyAmount());
        int totalWeeks = s.getTotalWeeks();
        int week = currentWeek(s);

        long activeMembers = reportRepository.countMembersByStatus(MemberStatus.ACTIVE);
        long activeChittus = reportRepository.sumChittuCountByStatus(MemberStatus.ACTIVE);
        List<PaidWeekView> payments = reportRepository.findAllPaidWeeks();
        BigDecimal expectedPerWeek = weeklyAmount.multiply(BigDecimal.valueOf(activeChittus));

        List<WeekReport> rows = new ArrayList<>();
        for (int w = 1; w <= totalWeeks; w++) {
            final int weekNo = w;
            long paidCount = 0;
            BigDecimal collected = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            Set<Long> activePayers = new HashSet<>();

            for (PaidWeekView p : payments) {
                if (p.getWeekNumber() == weekNo) {
                    paidCount++;
                    collected = collected.add(p.getAmount());
                    if (p.getMemberStatus() == MemberStatus.ACTIVE) {
                        activePayers.add(p.getMemberId());
                    }
                }
            }

            long pending = Math.max(0, activeMembers - activePayers.size());
            rows.add(new WeekReport(weekNo, weekNo <= week, paidCount, collected, expectedPerWeek, pending));
        }

        return new WeeksReport(week, activeMembers, activeChittus, weeklyAmount, rows);
    }

    public WeekPendingReport pendingForWeek(int week) {
        ChittuSetting s = settingsService.getActiveSettings();
        BigDecimal weeklyAmount = money(s.getWeeklyAmount());
        validateWeek(week, s.getTotalWeeks(), "Week number");

        Set<Long> paidIds = new HashSet<>(reportRepository.findMemberIdsPaidForWeek(week));
        List<MemberView> activeMembers = reportRepository.findMembersForReport(MemberStatus.ACTIVE);

        List<PendingMember> pending = activeMembers.stream()
                .filter(m -> !paidIds.contains(m.getId()))
                .map(m -> {
                    int count = safeChittuCount(m.getChittuCount());
                    BigDecimal memberWeekly = weeklyAmount.multiply(BigDecimal.valueOf(count))
                            .setScale(2, RoundingMode.HALF_UP);
                    return new PendingMember(
                            m.getId(),
                            m.getMemberCode(),
                            m.getName(),
                            m.getTamilName(),
                            m.getPhoneNumber(),
                            m.getPreferredLanguage().name(),
                            count,
                            memberWeekly);
                })
                .toList();

        BigDecimal pendingTotal = pending.stream()
                .map(PendingMember::memberWeeklyAmount)
                .reduce(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), BigDecimal::add);

        long activePaid = activeMembers.size() - pending.size();
        return new WeekPendingReport(
                week,
                week <= currentWeek(s),
                weeklyAmount,
                activeMembers.size(),
                activePaid,
                pending.size(),
                pendingTotal,
                pending);
    }

    private static int safeChittuCount(Integer raw) {
        return raw != null && raw >= 1 ? raw : 1;
    }

    private int validateWeek(int week, int totalWeeks, String label) {
        if (week < 1 || week > totalWeeks) {
            throw new IllegalArgumentException(label + " must be between 1 and " + totalWeeks);
        }
        return week;
    }

    private static BigDecimal money(Number value) {
        if (value == null) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return new BigDecimal(value.toString()).setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal atLeastZero(BigDecimal value) {
        return value.signum() < 0 ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP) : value;
    }
}

package com.chittu.app.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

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
        BigDecimal pendingSoFar = memberReports(true, null).members().stream()
                .map(MemberReport::pendingAmount)
                .reduce(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP), BigDecimal::add);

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

            int chittuCount = safeChittuCount(m.getChittuCount());
            BigDecimal memberWeekly = weeklyAmount.multiply(BigDecimal.valueOf(chittuCount))
                    .setScale(2, RoundingMode.HALF_UP);

            Map<Integer, BigDecimal> paidAmountByWeek = new HashMap<>();
            BigDecimal totalPaid = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            for (PaidWeekView p : payments) {
                BigDecimal amt = money(p.getAmount());
                paidAmountByWeek.merge(p.getWeekNumber(), amt, BigDecimal::add);
                totalPaid = totalPaid.add(amt);
            }

            Set<Integer> fullyPaidWeeks = new TreeSet<>();
            Set<Integer> partialWeeks = new TreeSet<>();
            for (Map.Entry<Integer, BigDecimal> entry : paidAmountByWeek.entrySet()) {
                if (entry.getValue().compareTo(memberWeekly) >= 0) {
                    fullyPaidWeeks.add(entry.getKey());
                } else if (entry.getValue().signum() > 0) {
                    partialWeeks.add(entry.getKey());
                }
            }

            // Pending = any unpaid/partial week in 1..limit PLUS any partial week recorded beyond limit
            Set<Integer> pendingWeeksSet = new TreeSet<>();
            for (int w = 1; w <= limit; w++) {
                if (!fullyPaidWeeks.contains(w)) {
                    pendingWeeksSet.add(w);
                }
            }
            pendingWeeksSet.addAll(partialWeeks);

            BigDecimal pendingAmount = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            for (int w : pendingWeeksSet) {
                BigDecimal paidForW = paidAmountByWeek.getOrDefault(w, BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                pendingAmount = pendingAmount.add(atLeastZero(memberWeekly.subtract(paidForW)));
            }

            List<Integer> pendingWeeks = List.copyOf(pendingWeeksSet);

            rows.add(new MemberReport(
                    m.getId(),
                    m.getMemberCode(),
                    m.getName(),
                    m.getTamilName(),
                    m.getPhoneNumber(),
                    m.getStatus().name(),
                    chittuCount,
                    memberWeekly,
                    fullyPaidWeeks.size(),
                    totalPaid,
                    List.copyOf(fullyPaidWeeks),
                    List.copyOf(partialWeeks),
                    pendingWeeks,
                    pendingWeeks.size(),
                    pendingAmount,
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
            Set<Long> fullyPaidActive = new HashSet<>();

            for (PaidWeekView p : payments) {
                if (p.getWeekNumber() == weekNo) {
                    BigDecimal amt = money(p.getAmount());
                    collected = collected.add(amt);
                    BigDecimal expectedForMember = weeklyAmount
                            .multiply(BigDecimal.valueOf(safeChittuCount(p.getMemberChittuCount())));
                    boolean fullyPaid = amt.compareTo(expectedForMember) >= 0;
                    if (fullyPaid) {
                        paidCount++;
                        if (p.getMemberStatus() == MemberStatus.ACTIVE) {
                            fullyPaidActive.add(p.getMemberId());
                        }
                    }
                }
            }

            long pending = Math.max(0, activeMembers - fullyPaidActive.size());
            rows.add(new WeekReport(weekNo, weekNo <= week, paidCount, collected, expectedPerWeek, pending));
        }

        return new WeeksReport(week, activeMembers, activeChittus, weeklyAmount, rows);
    }

    public WeekPendingReport pendingForWeek(int week) {
        ChittuSetting s = settingsService.getActiveSettings();
        BigDecimal weeklyAmount = money(s.getWeeklyAmount());
        validateWeek(week, s.getTotalWeeks(), "Week number");

        Map<Long, PaidWeekView> paidByMember = new HashMap<>();
        for (PaidWeekView p : reportRepository.findPaidWeeksForWeek(week)) {
            paidByMember.put(p.getMemberId(), p);
        }
        List<MemberView> activeMembers = reportRepository.findMembersForReport(MemberStatus.ACTIVE);

        List<PendingMember> pending = new ArrayList<>();
        for (MemberView m : activeMembers) {
            int count = safeChittuCount(m.getChittuCount());
            BigDecimal memberWeekly = weeklyAmount.multiply(BigDecimal.valueOf(count))
                    .setScale(2, RoundingMode.HALF_UP);
            PaidWeekView existing = paidByMember.get(m.getId());
            BigDecimal paidAmt = existing != null ? money(existing.getAmount()) : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            BigDecimal balance = atLeastZero(memberWeekly.subtract(paidAmt));
            if (balance.signum() > 0) {
                pending.add(new PendingMember(
                        m.getId(),
                        m.getMemberCode(),
                        m.getName(),
                        m.getTamilName(),
                        m.getPhoneNumber(),
                        m.getPreferredLanguage().name(),
                        count,
                        memberWeekly,
                        existing != null ? existing.getPaymentId() : null,
                        paidAmt,
                        balance));
            }
        }

        BigDecimal pendingTotal = pending.stream()
                .map(PendingMember::pendingAmount)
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

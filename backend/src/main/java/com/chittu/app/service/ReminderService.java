package com.chittu.app.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.chittu.app.dto.ReminderDtos.LogReminderRequest;
import com.chittu.app.dto.ReminderDtos.MemberReminderRow;
import com.chittu.app.dto.ReminderDtos.NotificationLogResponse;
import com.chittu.app.dto.ReminderDtos.WeekRemindersResponse;
import com.chittu.app.dto.ReportDtos.MemberReport;
import com.chittu.app.dto.ReportDtos.MembersReport;
import com.chittu.app.entity.ChittuSetting;
import com.chittu.app.entity.Member;
import com.chittu.app.entity.MemberStatus;
import com.chittu.app.entity.NotificationLog;
import com.chittu.app.entity.NotificationStatus;
import com.chittu.app.entity.PreferredLanguage;
import com.chittu.app.exception.NotFoundException;
import com.chittu.app.repository.MemberRepository;
import com.chittu.app.repository.NotificationLogRepository;

// Prepares bilingual (EN/TA) WhatsApp click-to-chat reminders and logs sent reminders in MySQL
@Service
public class ReminderService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Locale INDIA = new Locale("en", "IN");

    private final ChittuSettingsService settingsService;
    private final ReportService reportService;
    private final MemberRepository memberRepo;
    private final NotificationLogRepository logRepo;

    public ReminderService(
            ChittuSettingsService settingsService,
            ReportService reportService,
            MemberRepository memberRepo,
            NotificationLogRepository logRepo) {
        this.settingsService = settingsService;
        this.reportService = reportService;
        this.memberRepo = memberRepo;
        this.logRepo = logRepo;
    }

    @Transactional(readOnly = true)
    public WeekRemindersResponse getWeekReminders(Integer weekParam) {
        ChittuSetting settings = settingsService.getActiveSettings();
        int totalWeeks = settings.getTotalWeeks();
        int week = weekParam != null ? weekParam : Math.max(1, reportService.currentWeek());
        if (week < 1 || week > totalWeeks) {
            throw new IllegalArgumentException("Week number must be between 1 and " + totalWeeks);
        }

        MembersReport memberReports = reportService.memberReports(true, week);
        Map<Long, Member> membersById = new HashMap<>();
        for (Member m : memberRepo.searchMembers(MemberStatus.ACTIVE, null)) {
            membersById.put(m.getId(), m);
        }

        // Latest SENT log per member for this week
        Map<Long, LocalDateTime> sentAtByMember = new HashMap<>();
        for (NotificationLog log : logRepo.findByWeekAndStatus(week, NotificationStatus.SENT)) {
            sentAtByMember.putIfAbsent(log.getMember().getId(), log.getSentAt());
        }

        BigDecimal weeklyAmount = settings.getWeeklyAmount().setScale(2, RoundingMode.HALF_UP);
        List<MemberReminderRow> rows = memberReports.members().stream()
                .map(rep -> buildRow(rep, membersById.get(rep.id()), settings, week, weeklyAmount, sentAtByMember))
                .sorted(Comparator
                        .comparing(MemberReminderRow::paidThisWeek)
                        .thenComparing(MemberReminderRow::reminded)
                        .thenComparing(MemberReminderRow::memberCode))
                .toList();

        int pendingPaymentCount = (int) rows.stream().filter(r -> !r.paidThisWeek()).count();
        int remindedCount = (int) rows.stream().filter(MemberReminderRow::reminded).count();

        return new WeekRemindersResponse(
                week,
                totalWeeks,
                weeklyAmount,
                rows.size(),
                pendingPaymentCount,
                remindedCount,
                rows);
    }

    @Transactional
    public NotificationLogResponse logSentReminder(LogReminderRequest request) {
        ChittuSetting settings = settingsService.getActiveSettings();
        if (request.weekNumber() < 1 || request.weekNumber() > settings.getTotalWeeks()) {
            throw new IllegalArgumentException("Week number must be between 1 and " + settings.getTotalWeeks());
        }

        Member member = memberRepo.findById(request.memberId())
                .orElseThrow(() -> new NotFoundException("Member not found with id " + request.memberId()));

        NotificationLog entry = new NotificationLog();
        entry.setMember(member);
        entry.setWeekNumber(request.weekNumber());
        entry.setMessage(request.message().trim());
        entry.setStatus(NotificationStatus.SENT);
        entry.setSentAt(LocalDateTime.now(IST));

        return toLogResponse(logRepo.save(entry));
    }

    @Transactional(readOnly = true)
    public List<NotificationLogResponse> listLogs(Integer weekNumber) {
        return logRepo.findFilteredWithMember(weekNumber).stream()
                .map(this::toLogResponse)
                .toList();
    }

    private MemberReminderRow buildRow(
            MemberReport rep,
            Member entity,
            ChittuSetting settings,
            int week,
            BigDecimal weeklyAmount,
            Map<Long, LocalDateTime> sentAtByMember) {
        PreferredLanguage lang = entity != null && entity.getPreferredLanguage() != null
                ? entity.getPreferredLanguage()
                : PreferredLanguage.EN;

        int chittuCount = rep.chittuCount() >= 1 ? rep.chittuCount() : 1;
        BigDecimal memberWeeklyAmount = weeklyAmount.multiply(BigDecimal.valueOf(chittuCount))
                .setScale(2, RoundingMode.HALF_UP);

        boolean paidThisWeek = rep.paidWeeks().contains(week);
        String message = formatReminderMessage(rep, lang, settings, week, chittuCount, memberWeeklyAmount);
        String digits = rep.phoneNumber().replaceAll("[^0-9]", "");
        String encoded = URLEncoder.encode(message, StandardCharsets.UTF_8).replace("+", "%20");
        String whatsappUrl = "https://wa.me/" + digits + "?text=" + encoded;

        LocalDateTime lastSent = sentAtByMember.get(rep.id());

        return new MemberReminderRow(
                rep.id(),
                rep.memberCode(),
                rep.name(),
                rep.tamilName(),
                rep.phoneNumber(),
                lang.name(),
                chittuCount,
                week,
                paidThisWeek,
                memberWeeklyAmount,
                rep.totalPaid(),
                rep.pendingCount(),
                rep.pendingAmount(),
                message,
                whatsappUrl,
                lastSent != null,
                lastSent);
    }

    private String formatReminderMessage(
            MemberReport rep,
            PreferredLanguage lang,
            ChittuSetting settings,
            int week,
            int chittuCount,
            BigDecimal memberWeeklyAmount) {
        String weeklyStr = formatRupees(memberWeeklyAmount);
        String paidStr = formatRupees(rep.totalPaid());
        String pendingStr = formatRupees(rep.pendingAmount());

        if (lang == PreferredLanguage.TA) {
            String memberName = (rep.tamilName() != null && !rep.tamilName().isBlank())
                    ? rep.tamilName()
                    : rep.name();
            String chittuTag = chittuCount > 1 ? " (" + chittuCount + " சிட்டுகள்)" : "";
            return "வணக்கம் " + memberName + ", இது " + settings.getSchemeNameTa() + " நினைவூட்டல்.\n"
                    + "வாரம் " + week + chittuTag + ": வாரத் தொகை ₹" + weeklyStr + ".\n"
                    + "இதுவரை செலுத்தியது: ₹" + paidStr + ".\n"
                    + "நிலுவைத் தொகை: ₹" + pendingStr + ".\n"
                    + "நன்றி!";
        }

        String chittuTag = chittuCount > 1 ? " (" + chittuCount + " chittus)" : "";
        return "Hello " + rep.name() + ", this is a reminder from " + settings.getSchemeNameEn() + ".\n"
                + "Week " + week + chittuTag + ": Weekly amount ₹" + weeklyStr + ".\n"
                + "Total paid so far: ₹" + paidStr + ".\n"
                + "Pending amount: ₹" + pendingStr + ".\n"
                + "Thank you!";
    }

    private String formatRupees(BigDecimal amount) {
        BigDecimal safe = amount != null ? amount.setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        NumberFormat nf = NumberFormat.getNumberInstance(INDIA);
        if (safe.stripTrailingZeros().scale() <= 0) {
            nf.setMaximumFractionDigits(0);
            return nf.format(safe.longValue());
        }
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(safe);
    }

    private NotificationLogResponse toLogResponse(NotificationLog n) {
        Member m = n.getMember();
        return new NotificationLogResponse(
                n.getId(),
                m.getId(),
                m.getMemberCode(),
                m.getFullName(),
                m.getFullNameTa(),
                m.getPhoneNumber(),
                n.getWeekNumber(),
                n.getMessage(),
                n.getStatus().name(),
                n.getSentAt(),
                n.getErrorMessage());
    }
}

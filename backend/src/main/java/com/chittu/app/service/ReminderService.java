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
import java.util.stream.Collectors;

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
import com.chittu.app.repository.ReportRepository;
import com.chittu.app.repository.ReportRepository.PaidWeekView;

// Prepares bilingual (EN/TA) WhatsApp click-to-chat reminders and logs sent reminders in MySQL
@Service
public class ReminderService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final Locale INDIA = new Locale("en", "IN");

    private final ChittuSettingsService settingsService;
    private final ReportService reportService;
    private final ReportRepository reportRepo;
    private final MemberRepository memberRepo;
    private final NotificationLogRepository logRepo;

    public ReminderService(
            ChittuSettingsService settingsService,
            ReportService reportService,
            ReportRepository reportRepo,
            MemberRepository memberRepo,
            NotificationLogRepository logRepo) {
        this.settingsService = settingsService;
        this.reportService = reportService;
        this.reportRepo = reportRepo;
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

        // Amount paid specifically for this week per member (handles partial payments accurately)
        Map<Long, BigDecimal> paidForWeekByMember = new HashMap<>();
        for (PaidWeekView p : reportRepo.findPaidWeeksForWeek(week)) {
            BigDecimal amt = p.getAmount() != null ? p.getAmount().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            paidForWeekByMember.merge(p.getMemberId(), amt, BigDecimal::add);
        }

        // Latest SENT log per member for this week
        Map<Long, LocalDateTime> sentAtByMember = new HashMap<>();
        for (NotificationLog log : logRepo.findByWeekAndStatus(week, NotificationStatus.SENT)) {
            sentAtByMember.putIfAbsent(log.getMember().getId(), log.getSentAt());
        }

        BigDecimal weeklyAmount = settings.getWeeklyAmount().setScale(2, RoundingMode.HALF_UP);
        List<MemberReminderRow> rows = memberReports.members().stream()
                .map(rep -> buildRow(
                        rep,
                        membersById.get(rep.id()),
                        settings,
                        week,
                        weeklyAmount,
                        paidForWeekByMember.getOrDefault(rep.id(), BigDecimal.ZERO),
                        sentAtByMember))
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
            BigDecimal paidForThisWeek,
            Map<Long, LocalDateTime> sentAtByMember) {
        PreferredLanguage lang = entity != null && entity.getPreferredLanguage() != null
                ? entity.getPreferredLanguage()
                : PreferredLanguage.EN;

        int chittuCount = rep.chittuCount() >= 1 ? rep.chittuCount() : 1;
        BigDecimal memberWeeklyAmount = weeklyAmount.multiply(BigDecimal.valueOf(chittuCount))
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal thisWeekPending = memberWeeklyAmount.subtract(paidForThisWeek).max(BigDecimal.ZERO)
                .setScale(2, RoundingMode.HALF_UP);

        boolean paidThisWeek = thisWeekPending.signum() == 0;
        String message = formatReminderMessage(
                rep, lang, settings, week, chittuCount, memberWeeklyAmount, thisWeekPending);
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

    // Model 1: Festive Diwali Style with emojis, WhatsApp *bold*, this-week pending & total pending
    private String formatReminderMessage(
            MemberReport rep,
            PreferredLanguage lang,
            ChittuSetting settings,
            int week,
            int chittuCount,
            BigDecimal memberWeeklyAmount,
            BigDecimal thisWeekPending) {
        String weeklyStr = formatRupees(memberWeeklyAmount);
        String thisWeekPendingStr = formatRupees(thisWeekPending);
        String paidStr = formatRupees(rep.totalPaid());
        BigDecimal totalPending = rep.pendingAmount() != null ? rep.pendingAmount() : BigDecimal.ZERO;
        String totalPendingStr = formatRupees(totalPending);
        boolean allCleared = thisWeekPending.signum() == 0 && totalPending.signum() == 0;

        List<Integer> pendingWeeks = rep.pendingWeeks() != null ? rep.pendingWeeks() : List.of();
        String weeksJoined = pendingWeeks.stream().map(String::valueOf).collect(Collectors.joining(", "));

        if (lang == PreferredLanguage.TA) {
            String memberName = (rep.tamilName() != null && !rep.tamilName().isBlank())
                    ? rep.tamilName()
                    : rep.name();
            String chittuTag = chittuCount > 1 ? " (" + chittuCount + " சிட்டுகள்)" : "";

            if (allCleared) {
                return "🪔 *" + settings.getSchemeNameTa() + " — வாராந்திர விவரம்* ✨\n\n"
                        + "🙏 வணக்கம் *" + memberName + "*,\n\n"
                        + "📅 *வாரம் " + week + "*" + chittuTag + "\n"
                        + "✅ இந்த வார நிலை: *முழுமையாக செலுத்தப்பட்டது*\n"
                        + "💰 இதுவரை செலுத்தியது: *₹" + paidStr + "*\n"
                        + "🎉 நிலுவைத் தொகை: *₹0* (அனைத்தும் செலுத்தப்பட்டது!)\n\n"
                        + "🌟 உரிய நேரத்தில் செலுத்தியதற்கு மிக்க நன்றி! 🙏";
            }

            String weekStatusLine = thisWeekPending.signum() > 0
                    ? "⏳ இந்த வார நிலுவை: *₹" + thisWeekPendingStr + "*\n"
                    : "✅ இந்த வார நிலை: *முழுமையாக செலுத்தப்பட்டது*\n";
            String weeksNote = pendingWeeks.isEmpty()
                    ? ""
                    : (pendingWeeks.size() == 1 ? " (வாரம்: " : " (வாரங்கள்: ") + weeksJoined + ")";

            return "🪔 *" + settings.getSchemeNameTa() + " — வாராந்திர நினைவூட்டல்* ✨\n\n"
                    + "🙏 வணக்கம் *" + memberName + "*,\n\n"
                    + "📅 *வாரம் " + week + "*" + chittuTag + "\n"
                    + "💰 வாரத் தொகை: *₹" + weeklyStr + "*\n"
                    + weekStatusLine
                    + "📌 மொத்த நிலுவை: *₹" + totalPendingStr + "*" + weeksNote + "\n"
                    + "✅ இதுவரை செலுத்தியது: *₹" + paidStr + "*\n\n"
                    + "🌟 நிலுவைத் தொகையை விரைவில் செலுத்துமாறு அன்புடன் கேட்டுக்கொள்கிறோம். நன்றி! 🙏";
        }

        String chittuTag = chittuCount > 1 ? " (" + chittuCount + " chittus)" : "";
        if (allCleared) {
            return "🪔 *" + settings.getSchemeNameEn() + " — Weekly Update* ✨\n\n"
                    + "🙏 Hello *" + rep.name() + "*,\n\n"
                    + "📅 *Week " + week + "*" + chittuTag + "\n"
                    + "✅ This week status: *Fully Paid*\n"
                    + "💰 Total paid so far: *₹" + paidStr + "*\n"
                    + "🎉 Pending amount: *₹0* (All dues cleared!)\n\n"
                    + "🌟 Thank you for your timely payment! 🙏";
        }

        String weekStatusLine = thisWeekPending.signum() > 0
                ? "⏳ This week pending: *₹" + thisWeekPendingStr + "*\n"
                : "✅ This week status: *Fully Paid*\n";
        String weeksNote = pendingWeeks.isEmpty()
                ? ""
                : (pendingWeeks.size() == 1 ? " (Week: " : " (Weeks: ") + weeksJoined + ")";

        return "🪔 *" + settings.getSchemeNameEn() + " — Weekly Reminder* ✨\n\n"
                + "🙏 Hello *" + rep.name() + "*,\n\n"
                + "📅 *Week " + week + "*" + chittuTag + "\n"
                + "💰 Weekly amount: *₹" + weeklyStr + "*\n"
                + weekStatusLine
                + "📌 Total pending: *₹" + totalPendingStr + "*" + weeksNote + "\n"
                + "✅ Total paid so far: *₹" + paidStr + "*\n\n"
                + "🌟 Kindly pay the pending amount at your earliest convenience. Thank you! 🙏";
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

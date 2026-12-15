package com.chittu.app.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.chittu.app.dto.SettingsDtos.SettingsResponse;
import com.chittu.app.dto.SettingsDtos.UpdateSettingsRequest;
import com.chittu.app.entity.ChittuSetting;
import com.chittu.app.entity.DurationUnit;
import com.chittu.app.entity.MemberStatus;
import com.chittu.app.exception.ConflictException;
import com.chittu.app.repository.ChittuSettingRepository;
import com.chittu.app.repository.MemberRepository;
import com.chittu.app.repository.PaymentRepository;

// Manages live Chittu settings (weekly amount, weeks/months/years duration, max members, start date)
@Service
public class ChittuSettingsService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final int MAX_WEEKS = 104;

    private final ChittuSettingRepository settingRepo;
    private final MemberRepository memberRepo;
    private final PaymentRepository paymentRepo;
    private final BigDecimal fallbackWeeklyAmount;
    private final int fallbackTotalWeeks;
    private final int fallbackMaxMembers;
    private final LocalDate fallbackStartDate;

    public ChittuSettingsService(
            ChittuSettingRepository settingRepo,
            MemberRepository memberRepo,
            PaymentRepository paymentRepo,
            @Value("${chittu.weekly-amount:250}") BigDecimal fallbackWeeklyAmount,
            @Value("${chittu.total-weeks:52}") int fallbackTotalWeeks,
            @Value("${app.chittu.max-active-members:30}") int fallbackMaxMembers,
            @Value("${chittu.start-date:2026-12-07}") String fallbackStartDate) {
        this.settingRepo = settingRepo;
        this.memberRepo = memberRepo;
        this.paymentRepo = paymentRepo;
        this.fallbackWeeklyAmount = fallbackWeeklyAmount.setScale(2, RoundingMode.HALF_UP);
        this.fallbackTotalWeeks = Math.max(1, Math.min(MAX_WEEKS, fallbackTotalWeeks));
        this.fallbackMaxMembers = Math.max(1, fallbackMaxMembers);
        this.fallbackStartDate = LocalDate.parse(fallbackStartDate.trim());
    }

    // Loads the active settings row from MySQL (creates a default row if the table is empty)
    @Transactional
    public ChittuSetting getActiveSettings() {
        return settingRepo.findFirstByActiveTrueOrderByIdAsc()
                .orElseGet(() -> {
                    ChittuSetting created = new ChittuSetting();
                    created.setSchemeNameEn("Diwali Chittu");
                    created.setSchemeNameTa("தீபாவளி சிட்டு");
                    created.setWeeklyAmount(fallbackWeeklyAmount);
                    created.setTotalWeeks(fallbackTotalWeeks);
                    created.setDurationValue(fallbackTotalWeeks);
                    created.setDurationUnit(DurationUnit.WEEKS);
                    created.setMaxActiveMembers(fallbackMaxMembers);
                    created.setStartDate(fallbackStartDate != null ? fallbackStartDate : LocalDate.now(IST));
                    created.setActive(true);
                    return settingRepo.save(created);
                });
    }

    @Transactional
    public SettingsResponse getSettingsResponse() {
        return toResponse(getActiveSettings());
    }

    @Transactional
    public SettingsResponse updateSettings(UpdateSettingsRequest request) {
        ChittuSetting current = getActiveSettings();

        int computedTotalWeeks = request.durationUnit().toTotalWeeks(request.durationValue());
        if (computedTotalWeeks < 1 || computedTotalWeeks > MAX_WEEKS) {
            throw new IllegalArgumentException(
                    "Total duration must be between 1 and " + MAX_WEEKS + " weeks (up to 2 years)");
        }

        int maxPaidWeek = paymentRepo.findMaxWeekNumber();
        if (computedTotalWeeks < maxPaidWeek) {
            throw new ConflictException(
                    "Total weeks (" + computedTotalWeeks + ") cannot be less than week "
                            + maxPaidWeek + " because payments already exist up to week " + maxPaidWeek);
        }

        long activeChittus = memberRepo.sumChittuCountByStatus(MemberStatus.ACTIVE);
        if (request.maxActiveMembers() < activeChittus) {
            throw new ConflictException(
                    "Maximum active chittus (" + request.maxActiveMembers()
                            + ") cannot be less than current active chittus (" + activeChittus + ")");
        }

        current.setSchemeNameEn(request.schemeNameEn().trim());
        current.setSchemeNameTa(request.schemeNameTa().trim());
        current.setWeeklyAmount(request.weeklyAmount().setScale(2, RoundingMode.HALF_UP));
        current.setDurationValue(request.durationValue());
        current.setDurationUnit(request.durationUnit());
        current.setTotalWeeks(computedTotalWeeks);
        current.setMaxActiveMembers(request.maxActiveMembers());
        current.setStartDate(request.startDate());

        return toResponse(settingRepo.save(current));
    }

    private SettingsResponse toResponse(ChittuSetting s) {
        long activeMembers = memberRepo.countByStatus(MemberStatus.ACTIVE);
        long activeChittus = memberRepo.sumChittuCountByStatus(MemberStatus.ACTIVE);
        int maxPaidWeek = paymentRepo.findMaxWeekNumber();
        BigDecimal weekly = s.getWeeklyAmount().setScale(2, RoundingMode.HALF_UP);
        BigDecimal weeks = BigDecimal.valueOf(s.getTotalWeeks());

        // Dynamic target = total active chittus x amount per week x total weeks
        BigDecimal targetAmount = weekly.multiply(BigDecimal.valueOf(activeChittus)).multiply(weeks)
                .setScale(2, RoundingMode.HALF_UP);
        BigDecimal fullCapacityTarget = weekly.multiply(BigDecimal.valueOf(s.getMaxActiveMembers())).multiply(weeks)
                .setScale(2, RoundingMode.HALF_UP);

        return new SettingsResponse(
                s.getId(),
                s.getSchemeNameEn(),
                s.getSchemeNameTa(),
                weekly,
                s.getTotalWeeks(),
                s.getDurationValue(),
                s.getDurationUnit().name(),
                s.getMaxActiveMembers(),
                s.getStartDate(),
                activeMembers,
                activeChittus,
                maxPaidWeek,
                targetAmount,
                fullCapacityTarget);
    }
}

package com.chittu.app.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

// Live Chittu scheme configuration stored in MySQL `chittu_settings`
@Entity
@Table(name = "chittu_settings")
public class ChittuSetting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "scheme_name_en", nullable = false, length = 120)
    private String schemeNameEn = "Diwali Chittu";

    @Column(name = "scheme_name_ta", nullable = false, length = 120)
    private String schemeNameTa = "தீபாவளி சிட்டு";

    @Column(name = "weekly_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal weeklyAmount = new BigDecimal("250.00");

    @Column(name = "total_weeks", nullable = false)
    private Integer totalWeeks = 52;

    @Column(name = "duration_value", nullable = false)
    private Integer durationValue = 52;

    @Enumerated(EnumType.STRING)
    @Column(name = "duration_unit", nullable = false, length = 10)
    private DurationUnit durationUnit = DurationUnit.WEEKS;

    @Column(name = "max_active_members", nullable = false)
    private Integer maxActiveMembers = 30;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "is_active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public ChittuSetting() {
    }

    @PrePersist
    protected void onCreate() {
        LocalDateTime now = LocalDateTime.now();
        if (this.createdAt == null) {
            this.createdAt = now;
        }
        this.updatedAt = now;
        if (this.startDate == null) {
            this.startDate = LocalDate.now();
        }
        if (this.durationUnit == null) {
            this.durationUnit = DurationUnit.WEEKS;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getSchemeNameEn() {
        return schemeNameEn;
    }

    public void setSchemeNameEn(String schemeNameEn) {
        this.schemeNameEn = schemeNameEn;
    }

    public String getSchemeNameTa() {
        return schemeNameTa;
    }

    public void setSchemeNameTa(String schemeNameTa) {
        this.schemeNameTa = schemeNameTa;
    }

    public BigDecimal getWeeklyAmount() {
        return weeklyAmount;
    }

    public void setWeeklyAmount(BigDecimal weeklyAmount) {
        this.weeklyAmount = weeklyAmount;
    }

    public Integer getTotalWeeks() {
        return totalWeeks;
    }

    public void setTotalWeeks(Integer totalWeeks) {
        this.totalWeeks = totalWeeks;
    }

    public Integer getDurationValue() {
        return durationValue;
    }

    public void setDurationValue(Integer durationValue) {
        this.durationValue = durationValue;
    }

    public DurationUnit getDurationUnit() {
        return durationUnit;
    }

    public void setDurationUnit(DurationUnit durationUnit) {
        this.durationUnit = durationUnit;
    }

    public Integer getMaxActiveMembers() {
        return maxActiveMembers;
    }

    public void setMaxActiveMembers(Integer maxActiveMembers) {
        this.maxActiveMembers = maxActiveMembers;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public void setStartDate(LocalDate startDate) {
        this.startDate = startDate;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}

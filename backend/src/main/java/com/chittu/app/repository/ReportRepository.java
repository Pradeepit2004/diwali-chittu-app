package com.chittu.app.repository;

import java.util.List;

import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import com.chittu.app.entity.MemberStatus;
import com.chittu.app.entity.Payment;
import com.chittu.app.entity.PreferredLanguage;

// Read-only queries for the reports API (no save/delete methods exposed)
public interface ReportRepository extends Repository<Payment, Long> {

    // Lightweight view of one payment row: who paid which week and how much
    interface PaidWeekView {
        Long getPaymentId();

        Long getMemberId();

        MemberStatus getMemberStatus();

        Integer getMemberChittuCount();

        Integer getWeekNumber();

        java.math.BigDecimal getAmount();
    }

    // Lightweight view of a member for report listings
    interface MemberView {
        Long getId();

        String getMemberCode();

        String getName();

        String getTamilName();

        String getPhoneNumber();

        PreferredLanguage getPreferredLanguage();

        Integer getChittuCount();

        MemberStatus getStatus();
    }

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p")
    Number sumAllAmounts();

    @Query("SELECT COUNT(p) FROM Payment p")
    long countAllPayments();

    // Collected from members with the given status, for weeks 1..week
    @Query("""
            SELECT COALESCE(SUM(p.amount), 0) FROM Payment p
            WHERE p.weekNumber <= :week AND p.member.status = :status
            """)
    Number sumAmountsUpToWeek(@Param("week") int week, @Param("status") MemberStatus status);

    @Query("SELECT COUNT(m) FROM Member m WHERE m.status = :status")
    long countMembersByStatus(@Param("status") MemberStatus status);

    @Query("SELECT COALESCE(SUM(m.chittuCount), 0) FROM Member m WHERE m.status = :status")
    long sumChittuCountByStatus(@Param("status") MemberStatus status);

    @Query("""
            SELECT p.id AS paymentId,
                   p.member.id AS memberId,
                   p.member.status AS memberStatus,
                   p.member.chittuCount AS memberChittuCount,
                   p.weekNumber AS weekNumber,
                   p.amount AS amount
            FROM Payment p
            """)
    List<PaidWeekView> findAllPaidWeeks();

    @Query("""
            SELECT p.id AS paymentId,
                   p.member.id AS memberId,
                   p.member.status AS memberStatus,
                   p.member.chittuCount AS memberChittuCount,
                   p.weekNumber AS weekNumber,
                   p.amount AS amount
            FROM Payment p
            WHERE p.weekNumber = :week
            """)
    List<PaidWeekView> findPaidWeeksForWeek(@Param("week") int week);

    @Query("SELECT p.member.id FROM Payment p WHERE p.weekNumber = :week")
    List<Long> findMemberIdsPaidForWeek(@Param("week") int week);

    // status = null returns every member
    @Query("""
            SELECT m.id AS id,
                   m.memberCode AS memberCode,
                   m.fullName AS name,
                   m.fullNameTa AS tamilName,
                   m.phoneNumber AS phoneNumber,
                   m.preferredLanguage AS preferredLanguage,
                   m.chittuCount AS chittuCount,
                   m.status AS status
            FROM Member m
            WHERE (:status IS NULL OR m.status = :status)
            ORDER BY m.memberCode ASC, m.id ASC
            """)
    List<MemberView> findMembersForReport(@Param("status") MemberStatus status);
}

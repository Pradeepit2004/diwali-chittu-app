package com.chittu.app.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.chittu.app.entity.Payment;

// Data access for Diwali Chittu weekly payments
public interface PaymentRepository extends JpaRepository<Payment, Long> {

    boolean existsByMemberIdAndWeekNumber(Long memberId, Integer weekNumber);

    boolean existsByMemberIdAndWeekNumberAndIdNot(Long memberId, Integer weekNumber, Long id);

    @Query("""
            SELECT p FROM Payment p
            JOIN FETCH p.member
            JOIN FETCH p.recordedBy
            LEFT JOIN FETCH p.updatedBy
            WHERE p.id = :id
            """)
    Optional<Payment> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT p FROM Payment p
            JOIN FETCH p.member
            JOIN FETCH p.recordedBy
            LEFT JOIN FETCH p.updatedBy
            WHERE (:memberId IS NULL OR p.member.id = :memberId)
              AND (:weekNumber IS NULL OR p.weekNumber = :weekNumber)
            ORDER BY p.weekNumber ASC, p.paymentDate DESC, p.id DESC
            """)
    List<Payment> findFilteredWithDetails(
            @Param("memberId") Long memberId,
            @Param("weekNumber") Integer weekNumber);

    @Query("SELECT COALESCE(SUM(p.amount), 0) FROM Payment p WHERE p.member.id = :memberId")
    BigDecimal sumAmountByMemberId(@Param("memberId") Long memberId);

    long countByMemberId(Long memberId);

    @Query("SELECT COALESCE(MAX(p.weekNumber), 0) FROM Payment p")
    int findMaxWeekNumber();
}

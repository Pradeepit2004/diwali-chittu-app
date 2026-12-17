package com.chittu.app.repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.chittu.app.entity.LoanStatus;
import com.chittu.app.entity.MemberLoan;

// Data access for Diwali Chittu member loans
public interface MemberLoanRepository extends JpaRepository<MemberLoan, Long> {

    @Query("""
            SELECT l FROM MemberLoan l
            LEFT JOIN FETCH l.member m
            JOIN FETCH l.recordedBy
            LEFT JOIN FETCH l.updatedBy
            WHERE l.id = :id
            """)
    Optional<MemberLoan> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT l FROM MemberLoan l
            LEFT JOIN FETCH l.member m
            JOIN FETCH l.recordedBy
            LEFT JOIN FETCH l.updatedBy
            WHERE (:memberId IS NULL OR m.id = :memberId)
              AND (:status IS NULL OR l.status = :status)
            ORDER BY l.status ASC, l.loanDate DESC, l.id DESC
            """)
    List<MemberLoan> findFilteredWithDetails(
            @Param("memberId") Long memberId,
            @Param("status") LoanStatus status);

    long countByStatus(LoanStatus status);

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM MemberLoan l")
    BigDecimal sumAllPrincipal();

    @Query("SELECT COALESCE(SUM(l.principalAmount), 0) FROM MemberLoan l WHERE l.status = :status")
    BigDecimal sumPrincipalByStatus(@Param("status") LoanStatus status);
}

package com.chittu.app.repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.chittu.app.entity.LoanRepayment;
import com.chittu.app.entity.LoanStatus;
import com.chittu.app.entity.RepaymentType;

// Data access for interest and principal repayments against member loans
public interface LoanRepaymentRepository extends JpaRepository<LoanRepayment, Long> {

    interface LoanTotalsView {
        Long getLoanId();

        RepaymentType getRepaymentType();

        BigDecimal getTotalAmount();
    }

    interface PrincipalRepaymentView {
        Long getLoanId();

        LocalDate getPaymentDate();

        BigDecimal getAmount();
    }

    @Query("""
            SELECT r.loan.id AS loanId,
                   r.paymentDate AS paymentDate,
                   r.amount AS amount
            FROM LoanRepayment r
            WHERE r.loan.id IN :loanIds AND r.repaymentType = :type
            ORDER BY r.paymentDate ASC, r.id ASC
            """)
    List<PrincipalRepaymentView> findRepaymentsByLoanIdsAndType(
            @Param("loanIds") List<Long> loanIds,
            @Param("type") RepaymentType type);

    @Query("""
            SELECT r FROM LoanRepayment r
            JOIN FETCH r.recordedBy
            WHERE r.loan.id = :loanId
            ORDER BY r.paymentDate DESC, r.id DESC
            """)
    List<LoanRepayment> findByLoanIdWithDetails(@Param("loanId") Long loanId);

    @Query("""
            SELECT COALESCE(SUM(r.amount), 0) FROM LoanRepayment r
            WHERE r.loan.id = :loanId AND r.repaymentType = :type
            """)
    BigDecimal sumAmountByLoanIdAndType(
            @Param("loanId") Long loanId,
            @Param("type") RepaymentType type);

    @Query("""
            SELECT r.loan.id AS loanId,
                   r.repaymentType AS repaymentType,
                   COALESCE(SUM(r.amount), 0) AS totalAmount
            FROM LoanRepayment r
            WHERE r.loan.id IN :loanIds
            GROUP BY r.loan.id, r.repaymentType
            """)
    List<LoanTotalsView> sumTotalsByLoanIds(@Param("loanIds") List<Long> loanIds);

    @Query("SELECT COALESCE(SUM(r.amount), 0) FROM LoanRepayment r WHERE r.repaymentType = :type")
    BigDecimal sumAmountByType(@Param("type") RepaymentType type);

    @Query("""
            SELECT COALESCE(SUM(r.amount), 0) FROM LoanRepayment r
            WHERE r.repaymentType = :type AND r.loan.status = :status
            """)
    BigDecimal sumAmountByTypeAndLoanStatus(
            @Param("type") RepaymentType type,
            @Param("status") LoanStatus status);

    @Query("SELECT MIN(r.paymentDate) FROM LoanRepayment r WHERE r.loan.id = :loanId")
    LocalDate findEarliestPaymentDate(@Param("loanId") Long loanId);
}

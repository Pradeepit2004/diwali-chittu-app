package com.chittu.app.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.chittu.app.entity.PaymentMode;
import com.chittu.app.entity.RepaymentType;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

// Request and response shapes for /api/loans (Member Loans & Interest)
public final class LoanDtos {

    private LoanDtos() {
    }

    // POST /api/loans (either memberId for a Chittu member, OR borrowerName + borrowerPhone for an outside person)
    public record CreateLoanRequest(
            @Positive(message = "Member id must be a positive number")
            Long memberId,

            @Size(max = 100, message = "Borrower name must be at most 100 characters")
            String borrowerName,

            @Size(max = 100, message = "Tamil name must be at most 100 characters")
            String borrowerTamilName,

            @Size(max = 20, message = "Phone number must be at most 20 characters")
            String borrowerPhone,

            @Size(max = 2, message = "Preferred language must be EN or TA")
            String borrowerLanguage,

            @NotNull(message = "Principal amount is required")
            @DecimalMin(value = "0.00", inclusive = false, message = "Principal amount must be greater than 0")
            @Digits(integer = 10, fraction = 2, message = "Principal amount can have at most 10 digits and 2 decimals")
            BigDecimal principalAmount,

            @NotNull(message = "Monthly interest rate is required")
            @DecimalMin(value = "0.00", inclusive = false, message = "Monthly interest rate must be greater than 0")
            @DecimalMax(value = "100.00", message = "Monthly interest rate cannot exceed 100%")
            @Digits(integer = 3, fraction = 2, message = "Interest rate can have at most 3 digits and 2 decimals")
            BigDecimal monthlyInterestRate,

            @NotNull(message = "Loan duration in months is required")
            @Min(value = 1, message = "Loan duration must be between 1 and 60 months")
            @Max(value = 60, message = "Loan duration must be between 1 and 60 months")
            Integer durationMonths,

            @PastOrPresent(message = "Loan date cannot be in the future")
            LocalDate loanDate,

            // Accepts CASH, UPI, BANK or BANK_TRANSFER (defaults to CASH)
            PaymentMode paymentMode,

            @Size(max = 255, message = "Notes must be at most 255 characters")
            String notes) {
    }

    // PUT /api/loans/{id} (borrower details editable for outside loans; principal cannot go below principal already repaid)
    public record UpdateLoanRequest(
            @Size(max = 100, message = "Borrower name must be at most 100 characters")
            String borrowerName,

            @Size(max = 100, message = "Tamil name must be at most 100 characters")
            String borrowerTamilName,

            @Size(max = 20, message = "Phone number must be at most 20 characters")
            String borrowerPhone,

            @Size(max = 2, message = "Preferred language must be EN or TA")
            String borrowerLanguage,

            @NotNull(message = "Principal amount is required")
            @DecimalMin(value = "0.00", inclusive = false, message = "Principal amount must be greater than 0")
            @Digits(integer = 10, fraction = 2, message = "Principal amount can have at most 10 digits and 2 decimals")
            BigDecimal principalAmount,

            @NotNull(message = "Monthly interest rate is required")
            @DecimalMin(value = "0.00", inclusive = false, message = "Monthly interest rate must be greater than 0")
            @DecimalMax(value = "100.00", message = "Monthly interest rate cannot exceed 100%")
            @Digits(integer = 3, fraction = 2, message = "Interest rate can have at most 3 digits and 2 decimals")
            BigDecimal monthlyInterestRate,

            @NotNull(message = "Loan duration in months is required")
            @Min(value = 1, message = "Loan duration must be between 1 and 60 months")
            @Max(value = 60, message = "Loan duration must be between 1 and 60 months")
            Integer durationMonths,

            @PastOrPresent(message = "Loan date cannot be in the future")
            LocalDate loanDate,

            PaymentMode paymentMode,

            @Size(max = 255, message = "Notes must be at most 255 characters")
            String notes) {
    }

    // POST /api/loans/{id}/repayments
    public record RecordRepaymentRequest(
            @NotNull(message = "Repayment type is required (INTEREST or PRINCIPAL)")
            RepaymentType repaymentType,

            @NotNull(message = "Repayment amount is required")
            @DecimalMin(value = "0.00", inclusive = false, message = "Repayment amount must be greater than 0")
            @Digits(integer = 10, fraction = 2, message = "Repayment amount can have at most 10 digits and 2 decimals")
            BigDecimal amount,

            @PastOrPresent(message = "Payment date cannot be in the future")
            LocalDate paymentDate,

            PaymentMode paymentMode,

            @Size(max = 255, message = "Notes must be at most 255 characters")
            String notes) {
    }

    // POST /api/loans/{id}/settle (records remaining principal + final interest for closeDate and closes loan)
    public record SettleLoanRequest(
            @NotNull(message = "Close date is required")
            @JsonAlias("paymentDate")
            LocalDate closeDate,

            @DecimalMin(value = "0.00", inclusive = true, message = "Interest amount cannot be negative")
            @Digits(integer = 10, fraction = 2, message = "Interest amount can have at most 10 digits and 2 decimals")
            BigDecimal interestAmount,

            PaymentMode paymentMode,

            @Size(max = 255, message = "Notes must be at most 255 characters")
            String notes) {
    }

    // GET /api/loans/{id}/calculate-interest?closeDate=yyyy-MM-dd
    public record InterestCalculationResponse(
            Long loanId,
            LocalDate loanDate,
            LocalDate closeDate,
            long elapsedMonths,
            long elapsedExtraDays,
            long elapsedTotalDays,
            BigDecimal remainingPrincipal,
            BigDecimal calculatedInterest,
            BigDecimal interestAlreadyPaid,
            BigDecimal maxInterestPayable,
            BigDecimal totalPayable) {
    }

    // One repayment row inside GET /api/loans/{id}
    public record RepaymentResponse(
            Long id,
            Long loanId,
            String repaymentType,
            BigDecimal amount,
            LocalDate paymentDate,
            String paymentMode,
            String notes,
            String recordedBy,
            LocalDateTime createdAt) {
    }

    // Loan summary row with both full-term projection and exact up-to-date accrued interest
    public record LoanResponse(
            Long id,
            boolean chittuMember,
            Long memberId,
            String memberCode,
            String memberName,
            String memberTamilName,
            String memberPhone,
            String memberPreferredLanguage,
            BigDecimal principalAmount,
            BigDecimal monthlyInterestRate,
            Integer durationMonths,
            LocalDate loanDate,
            LocalDate dueDate,
            String paymentMode,
            String status,
            LocalDate closedDate,
            String notes,
            BigDecimal principalRepaid,
            BigDecimal remainingPrincipal,
            BigDecimal interestPaid,
            BigDecimal monthlyInterestAmount,
            BigDecimal plannedTotalInterest,
            BigDecimal plannedTotalPayable,
            long elapsedMonths,
            long elapsedExtraDays,
            long elapsedTotalDays,
            BigDecimal interestAccruedUpToDate,
            BigDecimal interestDueUpToDate,
            BigDecimal totalPayableUpToDate,
            String recordedBy,
            String updatedBy,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {
    }

    // GET /api/loans/{id} and POST /api/loans/{id}/repayments
    public record LoanDetailResponse(
            LoanResponse loan,
            List<RepaymentResponse> repayments) {
    }

    // GET /api/loans/summary (powers Loans screen, Payments breakdown, and Dashboard cards)
    public record LoanSummaryResponse(
            long activeLoanCount,
            long closedLoanCount,
            BigDecimal totalPrincipalDisbursed,
            BigDecimal activePrincipalOutstanding,
            BigDecimal totalPrincipalRepaid,
            BigDecimal totalInterestEarned,
            BigDecimal expectedMonthlyInterest,
            BigDecimal totalInterestDueUpToDate,
            BigDecimal chittuTotalCollected,
            BigDecimal totalFundAmount,
            BigDecimal availableCashInHand) {
    }
}

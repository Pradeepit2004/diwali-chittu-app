package com.chittu.app.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.chittu.app.dto.LoanDtos.CreateLoanRequest;
import com.chittu.app.dto.LoanDtos.InterestCalculationResponse;
import com.chittu.app.dto.LoanDtos.LoanDetailResponse;
import com.chittu.app.dto.LoanDtos.LoanResponse;
import com.chittu.app.dto.LoanDtos.LoanSummaryResponse;
import com.chittu.app.dto.LoanDtos.RecordRepaymentRequest;
import com.chittu.app.dto.LoanDtos.RepaymentResponse;
import com.chittu.app.dto.LoanDtos.SettleLoanRequest;
import com.chittu.app.dto.LoanDtos.UpdateLoanRequest;
import com.chittu.app.entity.Admin;
import com.chittu.app.entity.LoanRepayment;
import com.chittu.app.entity.LoanStatus;
import com.chittu.app.entity.Member;
import com.chittu.app.entity.MemberLoan;
import com.chittu.app.entity.PaymentMode;
import com.chittu.app.entity.PreferredLanguage;
import com.chittu.app.entity.RepaymentType;
import com.chittu.app.exception.ConflictException;
import com.chittu.app.exception.NotFoundException;
import com.chittu.app.repository.AdminRepository;
import com.chittu.app.repository.LoanRepaymentRepository;
import com.chittu.app.repository.LoanRepaymentRepository.LoanTotalsView;
import com.chittu.app.repository.LoanRepaymentRepository.PrincipalRepaymentView;
import com.chittu.app.repository.MemberLoanRepository;
import com.chittu.app.repository.MemberRepository;
import com.chittu.app.repository.ReportRepository;

// Business rules for lending Diwali Chittu money at monthly simple interest (% per month)
@Service
public class LoanService {

    private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
    private static final BigDecimal ZERO = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
    private static final BigDecimal ONE_HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal THIRTY = BigDecimal.valueOf(30);
    private static final String PHONE_REGEX = "^\\+[1-9]\\d{7,14}$";

    private record PrincipalSlice(LocalDate paymentDate, BigDecimal amount) {
    }

    private final MemberLoanRepository loanRepo;
    private final LoanRepaymentRepository repaymentRepo;
    private final MemberRepository memberRepo;
    private final AdminRepository adminRepo;
    private final ReportRepository reportRepo;

    public LoanService(
            MemberLoanRepository loanRepo,
            LoanRepaymentRepository repaymentRepo,
            MemberRepository memberRepo,
            AdminRepository adminRepo,
            ReportRepository reportRepo) {
        this.loanRepo = loanRepo;
        this.repaymentRepo = repaymentRepo;
        this.memberRepo = memberRepo;
        this.adminRepo = adminRepo;
        this.reportRepo = reportRepo;
    }

    @Transactional
    public LoanResponse createLoan(CreateLoanRequest request) {
        Member member = null;
        String borrowerName = null;
        String borrowerNameTa = null;
        String borrowerPhone = null;
        PreferredLanguage borrowerLanguage = null;

        if (request.memberId() != null) {
            member = memberRepo.findById(request.memberId())
                    .orElseThrow(() -> new NotFoundException("Member not found with id " + request.memberId()));
            if (!member.isActive()) {
                throw new ConflictException("Loans can only be given to active members");
            }
        } else {
            borrowerName = requireBorrowerName(request.borrowerName());
            borrowerNameTa = blankToNull(request.borrowerTamilName());
            borrowerPhone = requireBorrowerPhone(request.borrowerPhone());
            borrowerLanguage = parsePreferredLanguage(request.borrowerLanguage());
        }

        LocalDate today = LocalDate.now(IST);
        LocalDate loanDate = request.loanDate() != null ? request.loanDate() : today;
        if (loanDate.isAfter(today)) {
            throw new IllegalArgumentException("Loan date cannot be in the future");
        }

        BigDecimal principal = money(request.principalAmount());
        BigDecimal availableCash = getAvailableCashInHand();
        if (principal.compareTo(availableCash) > 0) {
            throw new ConflictException(
                    "No balance. Available cash in hand is Rs." + availableCash);
        }

        MemberLoan loan = new MemberLoan();
        loan.setMember(member);
        loan.setBorrowerName(borrowerName);
        loan.setBorrowerNameTa(borrowerNameTa);
        loan.setBorrowerPhone(borrowerPhone);
        loan.setBorrowerLanguage(borrowerLanguage);
        loan.setPrincipalAmount(principal);
        loan.setMonthlyInterestRate(money(request.monthlyInterestRate()));
        loan.setDurationMonths(request.durationMonths());
        loan.setLoanDate(loanDate);
        loan.setPaymentMode(request.paymentMode() != null ? request.paymentMode() : PaymentMode.CASH);
        loan.setStatus(LoanStatus.ACTIVE);
        loan.setNotes(blankToNull(request.notes()));
        loan.setRecordedBy(currentAdmin());

        MemberLoan saved = loanRepo.save(loan);
        return toLoanResponse(saved, ZERO, ZERO, List.of());
    }

    @Transactional
    public LoanResponse updateLoan(Long loanId, UpdateLoanRequest request) {
        MemberLoan loan = loadLoanOrThrow(loanId);
        if (loan.getStatus() == LoanStatus.CLOSED) {
            throw new ConflictException("Closed loans cannot be edited");
        }

        BigDecimal principalRepaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.PRINCIPAL));
        BigDecimal interestPaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.INTEREST));
        BigDecimal nextPrincipal = money(request.principalAmount());

        if (nextPrincipal.compareTo(principalRepaid) < 0) {
            throw new ConflictException(
                    "Principal amount cannot be less than already repaid principal of Rs." + principalRepaid);
        }

        // If increasing loan principal, confirm enough cash in hand is available
        BigDecimal extraDisbursed = nextPrincipal.subtract(money(loan.getPrincipalAmount()));
        if (extraDisbursed.signum() > 0) {
            BigDecimal availableCash = getAvailableCashInHand();
            if (extraDisbursed.compareTo(availableCash) > 0) {
                throw new ConflictException(
                        "No balance. Available cash in hand is Rs." + availableCash);
            }
        }

        LocalDate today = LocalDate.now(IST);
        if (request.loanDate() != null) {
            if (request.loanDate().isAfter(today)) {
                throw new IllegalArgumentException("Loan date cannot be in the future");
            }
            LocalDate earliestRepayment = repaymentRepo.findEarliestPaymentDate(loanId);
            if (earliestRepayment != null && request.loanDate().isAfter(earliestRepayment)) {
                throw new IllegalArgumentException(
                        "Loan date cannot be after the earliest repayment date (" + earliestRepayment + ")");
            }
            loan.setLoanDate(request.loanDate());
        }

        if (loan.getMember() == null) {
            if (request.borrowerName() != null) {
                loan.setBorrowerName(requireBorrowerName(request.borrowerName()));
            }
            if (request.borrowerTamilName() != null) {
                loan.setBorrowerNameTa(blankToNull(request.borrowerTamilName()));
            }
            if (request.borrowerPhone() != null) {
                loan.setBorrowerPhone(requireBorrowerPhone(request.borrowerPhone()));
            }
            if (request.borrowerLanguage() != null) {
                loan.setBorrowerLanguage(parsePreferredLanguage(request.borrowerLanguage()));
            }
        }

        loan.setPrincipalAmount(nextPrincipal);
        loan.setMonthlyInterestRate(money(request.monthlyInterestRate()));
        loan.setDurationMonths(request.durationMonths());
        if (request.paymentMode() != null) {
            loan.setPaymentMode(request.paymentMode());
        }
        loan.setNotes(blankToNull(request.notes()));
        loan.setUpdatedBy(currentAdmin());

        if (nextPrincipal.compareTo(principalRepaid) == 0) {
            loan.setStatus(LoanStatus.CLOSED);
            loan.setClosedDate(today);
        }

        MemberLoan saved = loanRepo.save(loan);
        List<PrincipalSlice> slices = loadPrincipalSlices(List.of(loanId)).getOrDefault(loanId, List.of());
        return toLoanResponse(saved, principalRepaid, interestPaid, slices);
    }

    @Transactional(readOnly = true)
    public List<LoanResponse> listLoans(Long memberId, String statusFilter) {
        LoanStatus parsedStatus = parseStatusFilter(statusFilter);
        List<MemberLoan> loans = loanRepo.findFilteredWithDetails(memberId, parsedStatus);
        if (loans.isEmpty()) {
            return List.of();
        }

        List<Long> ids = loans.stream().map(MemberLoan::getId).toList();
        Map<Long, BigDecimal> principalByLoan = new HashMap<>();
        Map<Long, BigDecimal> interestByLoan = new HashMap<>();
        loadTotalsMap(ids, principalByLoan, interestByLoan);
        Map<Long, List<PrincipalSlice>> slicesByLoan = loadPrincipalSlices(ids);

        return loans.stream()
                .map(loan -> toLoanResponse(
                        loan,
                        principalByLoan.getOrDefault(loan.getId(), ZERO),
                        interestByLoan.getOrDefault(loan.getId(), ZERO),
                        slicesByLoan.getOrDefault(loan.getId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public LoanDetailResponse viewLoan(Long loanId) {
        MemberLoan loan = loadLoanOrThrow(loanId);
        List<LoanRepayment> repayments = repaymentRepo.findByLoanIdWithDetails(loanId);

        BigDecimal principalRepaid = ZERO;
        BigDecimal interestPaid = ZERO;
        List<PrincipalSlice> slicesAsc = new ArrayList<>();

        // repayments are loaded newest-first; iterate backwards for ascending date order
        for (int i = repayments.size() - 1; i >= 0; i--) {
            LoanRepayment r = repayments.get(i);
            if (r.getRepaymentType() == RepaymentType.PRINCIPAL) {
                principalRepaid = principalRepaid.add(r.getAmount());
                slicesAsc.add(new PrincipalSlice(r.getPaymentDate(), money(r.getAmount())));
            } else {
                interestPaid = interestPaid.add(r.getAmount());
            }
        }

        List<RepaymentResponse> repaymentRows = repayments.stream()
                .map(this::toRepaymentResponse)
                .toList();

        return new LoanDetailResponse(
                toLoanResponse(loan, money(principalRepaid), money(interestPaid), slicesAsc),
                repaymentRows);
    }

    @Transactional
    public LoanDetailResponse recordRepayment(Long loanId, RecordRepaymentRequest request) {
        MemberLoan loan = loadLoanOrThrow(loanId);
        if (loan.getStatus() == LoanStatus.CLOSED) {
            throw new ConflictException("Cannot record repayments on a closed loan");
        }

        LocalDate today = LocalDate.now(IST);
        LocalDate paymentDate = request.paymentDate() != null ? request.paymentDate() : today;
        if (paymentDate.isAfter(today)) {
            throw new IllegalArgumentException("Payment date cannot be in the future");
        }
        if (paymentDate.isBefore(loan.getLoanDate())) {
            throw new IllegalArgumentException(
                    "Repayment date cannot be before the loan date (" + loan.getLoanDate() + ")");
        }

        BigDecimal amount = money(request.amount());
        BigDecimal principalRepaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.PRINCIPAL));
        BigDecimal remainingPrincipal = atLeastZero(loan.getPrincipalAmount().subtract(principalRepaid));

        if (request.repaymentType() == RepaymentType.PRINCIPAL && amount.compareTo(remainingPrincipal) > 0) {
            throw new ConflictException(
                    "Principal repayment exceeds remaining principal of Rs." + remainingPrincipal);
        }

        if (request.repaymentType() == RepaymentType.INTEREST) {
            BigDecimal interestAlreadyPaid = money(
                    repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.INTEREST));
            List<PrincipalSlice> slices = loadPrincipalSlices(List.of(loanId)).getOrDefault(loanId, List.of());
            BigDecimal accruedToDate = calculateAccruedInterest(loan, slices, paymentDate);
            int duration = loan.getDurationMonths() != null && loan.getDurationMonths() > 0
                    ? loan.getDurationMonths()
                    : 1;
            BigDecimal plannedTermInterest = money(loan.getPrincipalAmount())
                    .multiply(loan.getMonthlyInterestRate())
                    .multiply(BigDecimal.valueOf(duration))
                    .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
            BigDecimal maxTotalInterest = accruedToDate.max(plannedTermInterest);
            BigDecimal maxInterestAllowed = atLeastZero(maxTotalInterest.subtract(interestAlreadyPaid));
            if (amount.compareTo(maxInterestAllowed) > 0) {
                throw new ConflictException(
                        "Interest amount (Rs." + amount
                                + ") cannot exceed maximum allowed interest of Rs." + maxInterestAllowed);
            }
        }

        Admin actor = currentAdmin();
        LoanRepayment repayment = new LoanRepayment();
        repayment.setLoan(loan);
        repayment.setRepaymentType(request.repaymentType());
        repayment.setAmount(amount);
        repayment.setPaymentDate(paymentDate);
        repayment.setPaymentMode(request.paymentMode() != null ? request.paymentMode() : PaymentMode.CASH);
        repayment.setNotes(blankToNull(request.notes()));
        repayment.setRecordedBy(actor);
        repaymentRepo.save(repayment);

        // Close automatically when full principal is returned
        if (request.repaymentType() == RepaymentType.PRINCIPAL
                && remainingPrincipal.subtract(amount).compareTo(BigDecimal.ZERO) == 0) {
            loan.setStatus(LoanStatus.CLOSED);
            loan.setClosedDate(paymentDate);
            loan.setUpdatedBy(actor);
            loanRepo.save(loan);
        }

        return viewLoan(loanId);
    }

    // Calculates exact interest between loanDate (payment given date) and an entered closeDate
    @Transactional(readOnly = true)
    public InterestCalculationResponse calculateInterestForCloseDate(Long loanId, LocalDate closeDate) {
        MemberLoan loan = loadLoanOrThrow(loanId);
        if (closeDate == null) {
            throw new IllegalArgumentException("Close date is required");
        }
        if (closeDate.isBefore(loan.getLoanDate())) {
            throw new IllegalArgumentException(
                    "Close date cannot be before the loan date (" + loan.getLoanDate() + ")");
        }

        BigDecimal principalRepaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.PRINCIPAL));
        BigDecimal interestAlreadyPaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.INTEREST));
        BigDecimal remainingPrincipal = atLeastZero(loan.getPrincipalAmount().subtract(principalRepaid));
        List<PrincipalSlice> slices = loadPrincipalSlices(List.of(loanId)).getOrDefault(loanId, List.of());

        long elapsedMonths = ChronoUnit.MONTHS.between(loan.getLoanDate(), closeDate);
        long elapsedExtraDays = ChronoUnit.DAYS.between(loan.getLoanDate().plusMonths(elapsedMonths), closeDate);
        long elapsedTotalDays = ChronoUnit.DAYS.between(loan.getLoanDate(), closeDate);

        BigDecimal calculatedInterest = calculateAccruedInterest(loan, slices, closeDate);
        BigDecimal maxInterestPayable = atLeastZero(calculatedInterest.subtract(interestAlreadyPaid));
        BigDecimal totalPayable = money(remainingPrincipal.add(maxInterestPayable));

        return new InterestCalculationResponse(
                loan.getId(),
                loan.getLoanDate(),
                closeDate,
                elapsedMonths,
                elapsedExtraDays,
                elapsedTotalDays,
                remainingPrincipal,
                calculatedInterest,
                interestAlreadyPaid,
                maxInterestPayable,
                totalPayable);
    }

    // Settle & close an active loan using the 2 dates (loanDate -> closeDate).
    // Interest can NEVER exceed the exact calculated interest due for that period.
    @Transactional
    public LoanDetailResponse settleLoan(Long loanId, SettleLoanRequest request) {
        MemberLoan loan = loadLoanOrThrow(loanId);
        if (loan.getStatus() == LoanStatus.CLOSED) {
            throw new ConflictException("Loan is already closed");
        }

        LocalDate closeDate = request.closeDate();
        if (closeDate == null) {
            throw new IllegalArgumentException("Close date is required");
        }
        if (closeDate.isBefore(loan.getLoanDate())) {
            throw new IllegalArgumentException(
                    "Close date cannot be before the loan date (" + loan.getLoanDate() + ")");
        }

        InterestCalculationResponse calc = calculateInterestForCloseDate(loanId, closeDate);
        BigDecimal interestAmount = request.interestAmount() != null
                ? money(request.interestAmount())
                : calc.maxInterestPayable();

        if (interestAmount.signum() < 0) {
            throw new IllegalArgumentException("Interest amount cannot be negative");
        }
        if (interestAmount.compareTo(calc.maxInterestPayable()) > 0) {
            throw new ConflictException(
                    "Interest amount (Rs." + interestAmount
                            + ") cannot exceed calculated interest of Rs." + calc.maxInterestPayable()
                            + " from " + loan.getLoanDate() + " to " + closeDate);
        }

        BigDecimal remainingPrincipal = calc.remainingPrincipal();
        PaymentMode mode = request.paymentMode() != null ? request.paymentMode() : PaymentMode.CASH;
        String cleanNotes = blankToNull(request.notes());
        Admin actor = currentAdmin();

        if (interestAmount.signum() > 0) {
            LoanRepayment interestRow = new LoanRepayment();
            interestRow.setLoan(loan);
            interestRow.setRepaymentType(RepaymentType.INTEREST);
            interestRow.setAmount(interestAmount);
            interestRow.setPaymentDate(closeDate);
            interestRow.setPaymentMode(mode);
            interestRow.setNotes(cleanNotes != null ? cleanNotes : "Final loan settlement interest");
            interestRow.setRecordedBy(actor);
            repaymentRepo.save(interestRow);
        }

        if (remainingPrincipal.signum() > 0) {
            LoanRepayment principalRow = new LoanRepayment();
            principalRow.setLoan(loan);
            principalRow.setRepaymentType(RepaymentType.PRINCIPAL);
            principalRow.setAmount(remainingPrincipal);
            principalRow.setPaymentDate(closeDate);
            principalRow.setPaymentMode(mode);
            principalRow.setNotes(cleanNotes != null ? cleanNotes : "Full principal settlement");
            principalRow.setRecordedBy(actor);
            repaymentRepo.save(principalRow);
        }

        loan.setStatus(LoanStatus.CLOSED);
        loan.setClosedDate(closeDate);
        loan.setUpdatedBy(actor);
        loanRepo.save(loan);

        return viewLoan(loanId);
    }

    @Transactional
    public LoanResponse closeLoan(Long loanId) {
        MemberLoan loan = loadLoanOrThrow(loanId);
        if (loan.getStatus() == LoanStatus.CLOSED) {
            throw new ConflictException("Loan is already closed");
        }

        BigDecimal principalRepaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.PRINCIPAL));
        BigDecimal remainingPrincipal = atLeastZero(loan.getPrincipalAmount().subtract(principalRepaid));
        if (remainingPrincipal.compareTo(BigDecimal.ZERO) > 0) {
            throw new ConflictException(
                    "Cannot close loan while remaining principal is Rs." + remainingPrincipal
                            + ". Record the remaining principal repayment first.");
        }

        BigDecimal interestPaid = money(repaymentRepo.sumAmountByLoanIdAndType(loanId, RepaymentType.INTEREST));
        loan.setStatus(LoanStatus.CLOSED);
        loan.setClosedDate(LocalDate.now(IST));
        loan.setUpdatedBy(currentAdmin());
        MemberLoan saved = loanRepo.save(loan);
        List<PrincipalSlice> slices = loadPrincipalSlices(List.of(loanId)).getOrDefault(loanId, List.of());
        return toLoanResponse(saved, principalRepaid, interestPaid, slices);
    }

    @Transactional(readOnly = true)
    public LoanSummaryResponse summary() {
        List<MemberLoan> activeLoans = loanRepo.findFilteredWithDetails(null, LoanStatus.ACTIVE);
        long activeCount = activeLoans.size();
        long closedCount = loanRepo.countByStatus(LoanStatus.CLOSED);

        BigDecimal totalDisbursed = money(loanRepo.sumAllPrincipal());
        BigDecimal totalPrincipalRepaid = money(repaymentRepo.sumAmountByType(RepaymentType.PRINCIPAL));
        BigDecimal totalInterestEarned = money(repaymentRepo.sumAmountByType(RepaymentType.INTEREST));

        Map<Long, BigDecimal> activePrincipalRepaid = new HashMap<>();
        Map<Long, BigDecimal> activeInterestPaid = new HashMap<>();
        Map<Long, List<PrincipalSlice>> activeSlices = new HashMap<>();

        if (!activeLoans.isEmpty()) {
            List<Long> ids = activeLoans.stream().map(MemberLoan::getId).toList();
            loadTotalsMap(ids, activePrincipalRepaid, activeInterestPaid);
            activeSlices = loadPrincipalSlices(ids);
        }

        LocalDate today = LocalDate.now(IST);
        BigDecimal activeOutstanding = ZERO;
        BigDecimal expectedMonthlyInterest = ZERO;
        BigDecimal totalInterestDueUpToDate = ZERO;

        for (MemberLoan loan : activeLoans) {
            BigDecimal repaid = activePrincipalRepaid.getOrDefault(loan.getId(), ZERO);
            BigDecimal paidInterest = activeInterestPaid.getOrDefault(loan.getId(), ZERO);
            BigDecimal remaining = atLeastZero(loan.getPrincipalAmount().subtract(repaid));
            activeOutstanding = activeOutstanding.add(remaining);
            expectedMonthlyInterest = expectedMonthlyInterest.add(
                    remaining.multiply(loan.getMonthlyInterestRate())
                            .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP));

            BigDecimal accrued = calculateAccruedInterest(
                    loan,
                    activeSlices.getOrDefault(loan.getId(), List.of()),
                    today);
            totalInterestDueUpToDate = totalInterestDueUpToDate.add(atLeastZero(accrued.subtract(paidInterest)));
        }

        BigDecimal chittuCollected = money(reportRepo.sumAllAmounts());
        BigDecimal totalFundAmount = money(chittuCollected.add(totalInterestEarned));
        BigDecimal rawCash = totalFundAmount.subtract(activeOutstanding);
        BigDecimal availableCash = atLeastZero(rawCash);

        return new LoanSummaryResponse(
                activeCount,
                closedCount,
                totalDisbursed,
                money(activeOutstanding),
                totalPrincipalRepaid,
                totalInterestEarned,
                money(expectedMonthlyInterest),
                money(totalInterestDueUpToDate),
                chittuCollected,
                totalFundAmount,
                availableCash);
    }

    // Current cash in hand (never negative): Chittu collected + interest earned - active loan principal
    @Transactional(readOnly = true)
    public BigDecimal getAvailableCashInHand() {
        BigDecimal chittuCollected = money(reportRepo.sumAllAmounts());
        BigDecimal interestEarned = money(repaymentRepo.sumAmountByType(RepaymentType.INTEREST));
        BigDecimal activePrincipal = money(loanRepo.sumPrincipalByStatus(LoanStatus.ACTIVE));
        BigDecimal activePrincipalRepaid = money(
                repaymentRepo.sumAmountByTypeAndLoanStatus(RepaymentType.PRINCIPAL, LoanStatus.ACTIVE));
        BigDecimal activeOutstanding = atLeastZero(activePrincipal.subtract(activePrincipalRepaid));
        return atLeastZero(chittuCollected.add(interestEarned).subtract(activeOutstanding));
    }

    private void loadTotalsMap(
            List<Long> ids,
            Map<Long, BigDecimal> principalByLoan,
            Map<Long, BigDecimal> interestByLoan) {
        for (LoanTotalsView row : repaymentRepo.sumTotalsByLoanIds(ids)) {
            if (row.getRepaymentType() == RepaymentType.PRINCIPAL) {
                principalByLoan.put(row.getLoanId(), money(row.getTotalAmount()));
            } else {
                interestByLoan.put(row.getLoanId(), money(row.getTotalAmount()));
            }
        }
    }

    private Map<Long, List<PrincipalSlice>> loadPrincipalSlices(List<Long> ids) {
        Map<Long, List<PrincipalSlice>> map = new HashMap<>();
        for (PrincipalRepaymentView row : repaymentRepo.findRepaymentsByLoanIdsAndType(ids, RepaymentType.PRINCIPAL)) {
            map.computeIfAbsent(row.getLoanId(), k -> new ArrayList<>())
                    .add(new PrincipalSlice(row.getPaymentDate(), money(row.getAmount())));
        }
        return map;
    }

    // Segment-by-segment simple interest up to endDate, accounting for any partial principal repayments
    private BigDecimal calculateAccruedInterest(
            MemberLoan loan,
            List<PrincipalSlice> principalPayments,
            LocalDate endDate) {
        LocalDate start = loan.getLoanDate();
        if (!endDate.isAfter(start)) {
            return ZERO;
        }

        BigDecimal rate = loan.getMonthlyInterestRate();
        BigDecimal balance = money(loan.getPrincipalAmount());
        LocalDate cursor = start;
        BigDecimal accrued = BigDecimal.ZERO;

        for (PrincipalSlice slice : principalPayments) {
            LocalDate pDate = slice.paymentDate();
            if (pDate.isAfter(endDate)) {
                break;
            }
            if (pDate.isAfter(cursor) && balance.signum() > 0) {
                accrued = accrued.add(segmentInterest(balance, rate, cursor, pDate));
                cursor = pDate;
            }
            balance = atLeastZero(balance.subtract(slice.amount()));
        }

        if (endDate.isAfter(cursor) && balance.signum() > 0) {
            accrued = accrued.add(segmentInterest(balance, rate, cursor, endDate));
        }

        return money(accrued);
    }

    private BigDecimal segmentInterest(
            BigDecimal principal,
            BigDecimal monthlyRatePercent,
            LocalDate from,
            LocalDate to) {
        if (!to.isAfter(from) || principal.signum() <= 0) {
            return BigDecimal.ZERO;
        }
        long fullMonths = ChronoUnit.MONTHS.between(from, to);
        LocalDate afterMonths = from.plusMonths(fullMonths);
        long extraDays = Math.min(30, ChronoUnit.DAYS.between(afterMonths, to));

        BigDecimal fractionalMonths = BigDecimal.valueOf(fullMonths)
                .add(BigDecimal.valueOf(extraDays).divide(THIRTY, 8, RoundingMode.HALF_UP));

        return principal.multiply(monthlyRatePercent)
                .multiply(fractionalMonths)
                .divide(ONE_HUNDRED, 6, RoundingMode.HALF_UP);
    }

    private MemberLoan loadLoanOrThrow(Long loanId) {
        return loanRepo.findByIdWithDetails(loanId)
                .orElseThrow(() -> new NotFoundException("Loan not found with id " + loanId));
    }

    private Admin currentAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return adminRepo.findByUsername(auth.getName())
                .orElseThrow(() -> new NotFoundException("Logged-in admin not found"));
    }

    private LoanStatus parseStatusFilter(String rawFilter) {
        if (rawFilter == null || rawFilter.isBlank() || "ALL".equalsIgnoreCase(rawFilter.trim())) {
            return null;
        }
        String upper = rawFilter.trim().toUpperCase(Locale.ROOT);
        if ("ACTIVE".equals(upper)) {
            return LoanStatus.ACTIVE;
        }
        if ("CLOSED".equals(upper)) {
            return LoanStatus.CLOSED;
        }
        throw new IllegalArgumentException("Status filter must be ACTIVE, CLOSED, or ALL");
    }

    private LoanResponse toLoanResponse(
            MemberLoan loan,
            BigDecimal principalRepaid,
            BigDecimal interestPaid,
            List<PrincipalSlice> principalSlices) {
        Member m = loan.getMember();
        int duration = loan.getDurationMonths() != null && loan.getDurationMonths() > 0
                ? loan.getDurationMonths()
                : 1;
        LocalDate dueDate = loan.getLoanDate().plusMonths(duration);

        BigDecimal principal = money(loan.getPrincipalAmount());
        BigDecimal remaining = atLeastZero(principal.subtract(principalRepaid));
        BigDecimal monthlyInterest = loan.getStatus() == LoanStatus.CLOSED
                ? ZERO
                : remaining.multiply(loan.getMonthlyInterestRate())
                        .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);

        // Full-term planned totals (e.g. 1000 @ 2% for 5 months -> Rs.100 interest, Rs.1100 payable)
        BigDecimal plannedTotalInterest = principal.multiply(loan.getMonthlyInterestRate())
                .multiply(BigDecimal.valueOf(duration))
                .divide(ONE_HUNDRED, 2, RoundingMode.HALF_UP);
        BigDecimal plannedTotalPayable = money(principal.add(plannedTotalInterest));

        // Up-to-date elapsed duration & interest
        LocalDate endDate = loan.getClosedDate() != null ? loan.getClosedDate() : LocalDate.now(IST);
        long elapsedMonths = 0;
        long elapsedExtraDays = 0;
        long elapsedTotalDays = 0;
        if (endDate.isAfter(loan.getLoanDate())) {
            elapsedMonths = ChronoUnit.MONTHS.between(loan.getLoanDate(), endDate);
            elapsedExtraDays = ChronoUnit.DAYS.between(loan.getLoanDate().plusMonths(elapsedMonths), endDate);
            elapsedTotalDays = ChronoUnit.DAYS.between(loan.getLoanDate(), endDate);
        }

        BigDecimal accruedUpToDate = calculateAccruedInterest(loan, principalSlices, endDate);
        BigDecimal interestDueUpToDate = atLeastZero(accruedUpToDate.subtract(interestPaid));
        BigDecimal totalPayableUpToDate = money(remaining.add(interestDueUpToDate));

        boolean isChittuMember = m != null;
        Long memberId = isChittuMember ? m.getId() : null;
        String memberCode = isChittuMember ? m.getMemberCode() : null;
        String memberName = isChittuMember ? m.getFullName() : loan.getBorrowerName();
        String memberTamilName = isChittuMember ? m.getFullNameTa() : loan.getBorrowerNameTa();
        String memberPhone = isChittuMember ? m.getPhoneNumber() : loan.getBorrowerPhone();
        String memberLang = isChittuMember
                ? (m.getPreferredLanguage() != null ? m.getPreferredLanguage().name() : "EN")
                : (loan.getBorrowerLanguage() != null ? loan.getBorrowerLanguage().name() : "EN");

        return new LoanResponse(
                loan.getId(),
                isChittuMember,
                memberId,
                memberCode,
                memberName,
                memberTamilName,
                memberPhone,
                memberLang,
                principal,
                money(loan.getMonthlyInterestRate()),
                duration,
                loan.getLoanDate(),
                dueDate,
                loan.getPaymentMode().name(),
                loan.getStatus().name(),
                loan.getClosedDate(),
                loan.getNotes(),
                money(principalRepaid),
                remaining,
                money(interestPaid),
                money(monthlyInterest),
                plannedTotalInterest,
                plannedTotalPayable,
                elapsedMonths,
                elapsedExtraDays,
                elapsedTotalDays,
                accruedUpToDate,
                interestDueUpToDate,
                totalPayableUpToDate,
                loan.getRecordedBy() != null ? loan.getRecordedBy().getUsername() : null,
                loan.getUpdatedBy() != null ? loan.getUpdatedBy().getUsername() : null,
                loan.getCreatedAt(),
                loan.getUpdatedAt());
    }

    private RepaymentResponse toRepaymentResponse(LoanRepayment r) {
        return new RepaymentResponse(
                r.getId(),
                r.getLoan().getId(),
                r.getRepaymentType().name(),
                money(r.getAmount()),
                r.getPaymentDate(),
                r.getPaymentMode().name(),
                r.getNotes(),
                r.getRecordedBy() != null ? r.getRecordedBy().getUsername() : null,
                r.getCreatedAt());
    }

    private static BigDecimal money(Number value) {
        if (value == null) {
            return ZERO;
        }
        if (value instanceof BigDecimal bd) {
            return bd.setScale(2, RoundingMode.HALF_UP);
        }
        return new BigDecimal(value.toString()).setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal atLeastZero(BigDecimal value) {
        return value.signum() < 0 ? ZERO : value.setScale(2, RoundingMode.HALF_UP);
    }

    private static String requireBorrowerName(String raw) {
        String clean = raw == null ? "" : raw.trim();
        if (clean.length() < 2) {
            throw new IllegalArgumentException("Borrower name must be at least 2 characters");
        }
        return clean;
    }

    private static String requireBorrowerPhone(String raw) {
        String clean = raw == null ? "" : raw.trim();
        if (!clean.matches(PHONE_REGEX)) {
            throw new IllegalArgumentException(
                    "Phone number must include country code (for example, +919876543210)");
        }
        return clean;
    }

    private static PreferredLanguage parsePreferredLanguage(String raw) {
        if (raw == null || raw.isBlank()) {
            return PreferredLanguage.EN;
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if ("TA".equals(code)) {
            return PreferredLanguage.TA;
        }
        if ("EN".equals(code)) {
            return PreferredLanguage.EN;
        }
        throw new IllegalArgumentException("Preferred language must be EN or TA");
    }

    private static String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}

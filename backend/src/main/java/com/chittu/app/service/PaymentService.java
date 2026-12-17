package com.chittu.app.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.chittu.app.dto.PaymentRequest;
import com.chittu.app.dto.PaymentResponse;
import com.chittu.app.entity.Admin;
import com.chittu.app.entity.ChittuSetting;
import com.chittu.app.entity.Member;
import com.chittu.app.entity.Payment;
import com.chittu.app.entity.PaymentMode;
import com.chittu.app.exception.ConflictException;
import com.chittu.app.exception.NotFoundException;
import com.chittu.app.repository.AdminRepository;
import com.chittu.app.repository.MemberRepository;
import com.chittu.app.repository.PaymentRepository;

@Service
public class PaymentService {

    private static final BigDecimal DEFAULT_AMOUNT = new BigDecimal("250.00");

    private final PaymentRepository paymentRepository;
    private final MemberRepository memberRepository;
    private final AdminRepository adminRepository;
    private final LoanService loanService;
    private final ChittuSettingsService settingsService;

    public PaymentService(PaymentRepository paymentRepository,
            MemberRepository memberRepository,
            AdminRepository adminRepository,
            LoanService loanService,
            ChittuSettingsService settingsService) {
        this.paymentRepository = paymentRepository;
        this.memberRepository = memberRepository;
        this.adminRepository = adminRepository;
        this.loanService = loanService;
        this.settingsService = settingsService;
    }

    @Transactional
    public PaymentResponse create(PaymentRequest request) {
        ChittuSetting settings = settingsService.getActiveSettings();
        validateWeekInRange(request.weekNumber(), settings.getTotalWeeks());

        Member member = memberRepository.findById(request.memberId())
                .orElseThrow(() -> new NotFoundException("Member not found with id " + request.memberId()));

        if (!member.isActive()) {
            throw new ConflictException("Payments can only be added for active members");
        }
        if (paymentRepository.existsByMemberIdAndWeekNumber(member.getId(), request.weekNumber())) {
            throw new ConflictException("Week " + request.weekNumber()
                    + " is already paid for member " + member.getMemberCode());
        }

        Payment payment = new Payment();
        payment.setMember(member);
        payment.setWeekNumber(request.weekNumber());
        BigDecimal defaultMemberWeekly = settings.getWeeklyAmount()
                .multiply(BigDecimal.valueOf(member.getChittuCount()));
        payment.setAmount(request.amount() != null ? request.amount() : defaultMemberWeekly);
        payment.setPaymentDate(request.paymentDate() != null ? request.paymentDate() : LocalDate.now());
        payment.setPaymentMode(request.paymentMode() != null ? request.paymentMode() : PaymentMode.CASH);
        payment.setNotes(blankToNull(request.notes()));
        payment.setRecordedBy(currentAdmin());

        return PaymentResponse.from(paymentRepository.save(payment));
    }

    @Transactional
    public PaymentResponse update(Long id, PaymentRequest request) {
        ChittuSetting settings = settingsService.getActiveSettings();
        validateWeekInRange(request.weekNumber(), settings.getTotalWeeks());

        Payment payment = findOrThrow(id);

        if (!payment.getMember().getId().equals(request.memberId())) {
            throw new ConflictException("The member of a payment cannot be changed");
        }
        if (paymentRepository.existsByMemberIdAndWeekNumberAndIdNot(
                request.memberId(), request.weekNumber(), id)) {
            throw new ConflictException("Week " + request.weekNumber() + " is already paid for this member");
        }

        payment.setWeekNumber(request.weekNumber());
        if (request.amount() != null) {
            BigDecimal reduction = payment.getAmount().subtract(request.amount());
            if (reduction.signum() > 0) {
                BigDecimal availableCash = loanService.getAvailableCashInHand();
                if (reduction.compareTo(availableCash) > 0) {
                    throw new ConflictException(
                            "No balance. Cash in hand (Rs." + availableCash
                                    + ") cannot go negative after reducing this payment");
                }
            }
            payment.setAmount(request.amount());
        }
        if (request.paymentDate() != null) {
            payment.setPaymentDate(request.paymentDate());
        }
        if (request.paymentMode() != null) {
            payment.setPaymentMode(request.paymentMode());
        }
        payment.setNotes(blankToNull(request.notes()));
        payment.setUpdatedBy(currentAdmin());

        return PaymentResponse.from(paymentRepository.save(payment));
    }

    @Transactional(readOnly = true)
    public List<PaymentResponse> list(Long memberId, Integer weekNumber) {
        if (weekNumber != null) {
            int maxWeeks = settingsService.getActiveSettings().getTotalWeeks();
            validateWeekInRange(weekNumber, maxWeeks);
        }
        return paymentRepository.findFilteredWithDetails(memberId, weekNumber).stream()
                .map(PaymentResponse::from)
                .toList();
    }

    private void validateWeekInRange(Integer weekNumber, int totalWeeks) {
        if (weekNumber == null || weekNumber < 1 || weekNumber > totalWeeks) {
            throw new IllegalArgumentException("Week number must be between 1 and " + totalWeeks);
        }
    }

    @Transactional(readOnly = true)
    public PaymentResponse get(Long id) {
        return PaymentResponse.from(findOrThrow(id));
    }

    // Delete one mistakenly recorded payment (blocks if cash in hand would go negative)
    @Transactional
    public void delete(Long id) {
        Payment payment = findOrThrow(id);
        BigDecimal availableCash = loanService.getAvailableCashInHand();
        if (payment.getAmount().compareTo(availableCash) > 0) {
            throw new ConflictException(
                    "No balance. Cash in hand (Rs." + availableCash
                            + ") cannot go negative after deleting this payment");
        }
        paymentRepository.delete(payment);
    }

    // Delete multiple mistakenly recorded weeks for one member in one atomic check
    @Transactional
    public int deleteMemberWeeks(Long memberId, List<Integer> weeks) {
        if (weeks == null || weeks.isEmpty()) {
            throw new IllegalArgumentException("Select at least one week to delete");
        }
        if (!memberRepository.existsById(memberId)) {
            throw new NotFoundException("Member not found with id " + memberId);
        }

        List<Payment> targets = paymentRepository.findFilteredWithDetails(memberId, null).stream()
                .filter(p -> weeks.contains(p.getWeekNumber()))
                .toList();
        if (targets.isEmpty()) {
            throw new NotFoundException("No matching payments found for the selected weeks");
        }

        BigDecimal totalToRemove = targets.stream()
                .map(Payment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal availableCash = loanService.getAvailableCashInHand();
        if (totalToRemove.compareTo(availableCash) > 0) {
            throw new ConflictException(
                    "No balance. Cash in hand (Rs." + availableCash
                            + ") cannot go negative after deleting these payments");
        }

        paymentRepository.deleteAll(targets);
        return targets.size();
    }

    private Payment findOrThrow(Long id) {
        return paymentRepository.findByIdWithDetails(id)
                .orElseThrow(() -> new NotFoundException("Payment not found with id " + id));
    }

    // Finds the logged-in admin from the JWT username
    private Admin currentAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String username = auth.getName();
        // If your AdminRepository uses a different method name, change this line
        return adminRepository.findByUsername(username)
                .orElseThrow(() -> new NotFoundException("Logged-in admin not found"));
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }
}
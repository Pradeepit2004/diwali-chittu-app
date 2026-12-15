package com.chittu.app.controller;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.chittu.app.dto.LoanDtos.CreateLoanRequest;
import com.chittu.app.dto.LoanDtos.InterestCalculationResponse;
import com.chittu.app.dto.LoanDtos.LoanDetailResponse;
import com.chittu.app.dto.LoanDtos.LoanResponse;
import com.chittu.app.dto.LoanDtos.LoanSummaryResponse;
import com.chittu.app.dto.LoanDtos.RecordRepaymentRequest;
import com.chittu.app.dto.LoanDtos.SettleLoanRequest;
import com.chittu.app.dto.LoanDtos.UpdateLoanRequest;
import com.chittu.app.service.LoanService;

import jakarta.validation.Valid;

// Admin-only REST endpoints for member loans & monthly interest repayments (no hard delete)
@RestController
@RequestMapping("/api/loans")
@PreAuthorize("hasRole('ADMIN')")
public class LoanController {

    private final LoanService loanService;

    public LoanController(LoanService loanService) {
        this.loanService = loanService;
    }

    // Overall loan totals + available cash in hand (for Loans page and Dashboard)
    @GetMapping("/summary")
    public ResponseEntity<LoanSummaryResponse> summary() {
        return ResponseEntity.ok(loanService.summary());
    }

    // List loans, optionally filtered by memberId and/or status (ACTIVE, CLOSED, ALL)
    @GetMapping
    public ResponseEntity<List<LoanResponse>> listLoans(
            @RequestParam(required = false) Long memberId,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(loanService.listLoans(memberId, status));
    }

    // View one loan with its full interest & principal repayment history
    @GetMapping("/{id}")
    public ResponseEntity<LoanDetailResponse> viewLoan(@PathVariable Long id) {
        return ResponseEntity.ok(loanService.viewLoan(id));
    }

    // Give money on monthly interest to an active member -> 201 Created
    @PostMapping
    public ResponseEntity<LoanResponse> createLoan(@Valid @RequestBody CreateLoanRequest request) {
        LoanResponse created = loanService.createLoan(request);
        return ResponseEntity.created(URI.create("/api/loans/" + created.id())).body(created);
    }

    // Correct an active loan (principal cannot be below already repaid principal)
    @PutMapping("/{id}")
    public ResponseEntity<LoanResponse> updateLoan(
            @PathVariable Long id,
            @Valid @RequestBody UpdateLoanRequest request) {
        return ResponseEntity.ok(loanService.updateLoan(id, request));
    }

    // Record a flexible INTEREST payment or partial/full PRINCIPAL repayment -> 201 Created
    @PostMapping("/{id}/repayments")
    public ResponseEntity<LoanDetailResponse> recordRepayment(
            @PathVariable Long id,
            @Valid @RequestBody RecordRepaymentRequest request) {
        LoanDetailResponse updated = loanService.recordRepayment(id, request);
        return ResponseEntity.status(201).body(updated);
    }

    // Calculate exact interest between loanDate (payment given date) and an entered closeDate
    @GetMapping("/{id}/calculate-interest")
    public ResponseEntity<InterestCalculationResponse> calculateInterest(
            @PathVariable Long id,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate closeDate) {
        return ResponseEntity.ok(loanService.calculateInterestForCloseDate(id, closeDate));
    }

    // Settle & close an active loan in one step (records remaining principal + final interest)
    @PostMapping("/{id}/settle")
    public ResponseEntity<LoanDetailResponse> settleLoan(
            @PathVariable Long id,
            @Valid @RequestBody SettleLoanRequest request) {
        return ResponseEntity.ok(loanService.settleLoan(id, request));
    }

    // Close an active loan whose remaining principal is already 0
    @PatchMapping("/{id}/close")
    public ResponseEntity<LoanResponse> closeLoan(@PathVariable Long id) {
        return ResponseEntity.ok(loanService.closeLoan(id));
    }
}

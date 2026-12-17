package com.chittu.app.controller;

import java.net.URI;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.chittu.app.dto.PaymentRequest;
import com.chittu.app.dto.PaymentResponse;
import com.chittu.app.service.PaymentService;

import jakarta.validation.Valid;

// Admin-only endpoints for weekly payments.
// There is no DELETE endpoint on purpose: a wrong entry is corrected with PUT.
@RestController
@RequestMapping("/api/payments")
@PreAuthorize("hasRole('ADMIN')")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    // Add a payment -> 201 Created with a Location header
    @PostMapping
    public ResponseEntity<PaymentResponse> addPayment(@Valid @RequestBody PaymentRequest request) {
        PaymentResponse created = paymentService.create(request);
        return ResponseEntity.created(URI.create("/api/payments/" + created.id())).body(created);
    }

    // Edit a payment (member cannot be changed; week, amount, date, mode, notes can)
    @PutMapping("/{id}")
    public ResponseEntity<PaymentResponse> editPayment(
            @PathVariable Long id,
            @Valid @RequestBody PaymentRequest request) {
        return ResponseEntity.ok(paymentService.update(id, request));
    }

    // List payments, optionally filtered by memberId and/or weekNumber
    @GetMapping
    public ResponseEntity<List<PaymentResponse>> listPayments(
            @RequestParam(required = false) Long memberId,
            @RequestParam(required = false) Integer weekNumber) {
        return ResponseEntity.ok(paymentService.list(memberId, weekNumber));
    }

    // View one payment -> 404 if the id does not exist
    @GetMapping("/{id}")
    public ResponseEntity<PaymentResponse> viewPayment(@PathVariable Long id) {
        return ResponseEntity.ok(paymentService.get(id));
    }

    // Delete one mistakenly entered payment (blocks with 409 if cash in hand would go negative)
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deletePayment(@PathVariable Long id) {
        paymentService.delete(id);
        return ResponseEntity.noContent().build();
    }

    // Delete multiple mistakenly entered weeks for a member (e.g. ?weeks=5,6,7)
    @DeleteMapping("/member/{memberId}")
    public ResponseEntity<Map<String, Object>> deleteMemberWeeks(
            @PathVariable Long memberId,
            @RequestParam List<Integer> weeks) {
        int deletedCount = paymentService.deleteMemberWeeks(memberId, weeks);
        return ResponseEntity.ok(Map.of("deletedCount", deletedCount));
    }
}

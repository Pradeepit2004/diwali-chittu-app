package com.chittu.app.controller;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.chittu.app.dto.MemberRequest;
import com.chittu.app.dto.MemberResponse;
import com.chittu.app.service.MemberService;

import jakarta.validation.Valid;

// Admin-only REST endpoints for managing Diwali Chittu members (soft deactivate only, no hard delete)
@RestController
@RequestMapping("/api/members")
@PreAuthorize("hasRole('ADMIN')")
public class MemberController {

    private final MemberService memberService;

    public MemberController(MemberService memberService) {
        this.memberService = memberService;
    }

    @PostMapping
    public ResponseEntity<MemberResponse> addMember(
            @Valid @RequestBody MemberRequest request,
            Authentication authentication) {
        MemberResponse created = memberService.addMember(request, authentication.getName());
        return ResponseEntity.created(URI.create("/api/members/" + created.getId())).body(created);
    }

    @PutMapping("/{id}")
    public ResponseEntity<MemberResponse> editMember(
            @PathVariable Long id,
            @Valid @RequestBody MemberRequest request) {
        return ResponseEntity.ok(memberService.editMember(id, request));
    }

    @GetMapping
    public ResponseEntity<List<MemberResponse>> listMembers(
            @RequestParam(required = false) Boolean activeOnly,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search) {
        Boolean activeFilter = Boolean.TRUE.equals(activeOnly) ? Boolean.TRUE : null;
        return ResponseEntity.ok(memberService.listMembers(activeFilter, status, search));
    }

    @GetMapping("/{id}")
    public ResponseEntity<MemberResponse> viewMember(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.viewMember(id));
    }

    @PatchMapping("/{id}/deactivate")
    public ResponseEntity<MemberResponse> deactivateMember(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.deactivateMember(id));
    }

    @PatchMapping("/{id}/reactivate")
    public ResponseEntity<MemberResponse> reactivateMember(@PathVariable Long id) {
        return ResponseEntity.ok(memberService.reactivateMember(id));
    }
}

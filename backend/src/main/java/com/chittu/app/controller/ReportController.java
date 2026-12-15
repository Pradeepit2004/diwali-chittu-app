package com.chittu.app.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.chittu.app.dto.ReportDtos.MembersReport;
import com.chittu.app.dto.ReportDtos.SummaryReport;
import com.chittu.app.dto.ReportDtos.WeekPendingReport;
import com.chittu.app.dto.ReportDtos.WeeksReport;
import com.chittu.app.service.ReportService;

// Read-only reports for the admin dashboard (GET only, admin token required)
@RestController
@RequestMapping("/api/reports")
@PreAuthorize("hasRole('ADMIN')")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    // Overall progress against the Rs.3,90,000 target
    @GetMapping("/summary")
    public ResponseEntity<SummaryReport> summary() {
        return ResponseEntity.ok(reportService.summary());
    }

    // Per-member paid/pending weeks. activeOnly defaults to true; upToWeek defaults to the current week.
    @GetMapping("/members")
    public ResponseEntity<MembersReport> members(
            @RequestParam(defaultValue = "true") boolean activeOnly,
            @RequestParam(required = false) Integer upToWeek) {
        return ResponseEntity.ok(reportService.memberReports(activeOnly, upToWeek));
    }

    // Weeks 1 to 52 with paid count, collected, expected and pending count
    @GetMapping("/weeks")
    public ResponseEntity<WeeksReport> weeks() {
        return ResponseEntity.ok(reportService.weekReports());
    }

    // Active members who have not paid the given week
    @GetMapping("/weeks/{week}/pending")
    public ResponseEntity<WeekPendingReport> pendingForWeek(@PathVariable int week) {
        return ResponseEntity.ok(reportService.pendingForWeek(week));
    }
}

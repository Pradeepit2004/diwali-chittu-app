package com.chittu.app.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.chittu.app.dto.ReminderDtos.LogReminderRequest;
import com.chittu.app.dto.ReminderDtos.NotificationLogResponse;
import com.chittu.app.dto.ReminderDtos.WeekRemindersResponse;
import com.chittu.app.service.ReminderService;

import jakarta.validation.Valid;

// Admin-only endpoints for 1-tap WhatsApp reminders & notification_logs history
@RestController
@RequestMapping("/api/reminders")
@PreAuthorize("hasRole('ADMIN')")
public class ReminderController {

    private final ReminderService reminderService;

    public ReminderController(ReminderService reminderService) {
        this.reminderService = reminderService;
    }

    // List active members with pre-filled EN/TA WhatsApp links for a week (defaults to current week)
    @GetMapping
    public ResponseEntity<WeekRemindersResponse> getWeekReminders(
            @RequestParam(required = false) Integer week) {
        return ResponseEntity.ok(reminderService.getWeekReminders(week));
    }

    // Record a SENT entry in notification_logs when admin taps Send on WhatsApp
    @PostMapping("/log")
    public ResponseEntity<NotificationLogResponse> logSent(@Valid @RequestBody LogReminderRequest request) {
        return ResponseEntity.status(201).body(reminderService.logSentReminder(request));
    }

    // View reminder history from notification_logs
    @GetMapping("/logs")
    public ResponseEntity<List<NotificationLogResponse>> listLogs(
            @RequestParam(required = false) Integer week) {
        return ResponseEntity.ok(reminderService.listLogs(week));
    }
}

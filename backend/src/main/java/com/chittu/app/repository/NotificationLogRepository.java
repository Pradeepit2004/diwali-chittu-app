package com.chittu.app.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.chittu.app.entity.NotificationLog;
import com.chittu.app.entity.NotificationStatus;

// Data access for WhatsApp reminder logs (`notification_logs`)
public interface NotificationLogRepository extends JpaRepository<NotificationLog, Long> {

    @Query("""
            SELECT n FROM NotificationLog n
            JOIN FETCH n.member
            WHERE (:weekNumber IS NULL OR n.weekNumber = :weekNumber)
            ORDER BY n.sentAt DESC, n.id DESC
            """)
    List<NotificationLog> findFilteredWithMember(@Param("weekNumber") Integer weekNumber);

    @Query("""
            SELECT n FROM NotificationLog n
            JOIN FETCH n.member
            WHERE n.weekNumber = :weekNumber AND n.status = :status
            ORDER BY n.sentAt DESC, n.id DESC
            """)
    List<NotificationLog> findByWeekAndStatus(
            @Param("weekNumber") int weekNumber,
            @Param("status") NotificationStatus status);
}

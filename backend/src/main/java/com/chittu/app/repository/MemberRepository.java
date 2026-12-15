package com.chittu.app.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.chittu.app.entity.Member;
import com.chittu.app.entity.MemberStatus;

public interface MemberRepository extends JpaRepository<Member, Long> {

    boolean existsByPhoneNumber(String phoneNumber);

    boolean existsByPhoneNumberAndIdNot(String phoneNumber, Long id);

    boolean existsByMemberCode(String memberCode);

    boolean existsByMemberCodeAndIdNot(String memberCode, Long id);

    long countByStatus(MemberStatus status);

    @Query("SELECT COALESCE(SUM(m.chittuCount), 0) FROM Member m WHERE m.status = :status")
    long sumChittuCountByStatus(@Param("status") MemberStatus status);

    @Query("SELECT m FROM Member m LEFT JOIN FETCH m.createdBy WHERE m.id = :id")
    Optional<Member> findByIdWithCreator(@Param("id") Long id);

    @Query("""
            SELECT m FROM Member m
            LEFT JOIN FETCH m.createdBy
            WHERE (:status IS NULL OR m.status = :status)
              AND (
                  :search IS NULL
                  OR LOWER(m.memberCode) LIKE LOWER(CONCAT('%', :search, '%'))
                  OR LOWER(m.fullName) LIKE LOWER(CONCAT('%', :search, '%'))
                  OR LOWER(COALESCE(m.fullNameTa, '')) LIKE LOWER(CONCAT('%', :search, '%'))
                  OR m.phoneNumber LIKE CONCAT('%', :search, '%')
              )
            ORDER BY m.memberCode ASC, m.id ASC
            """)
    List<Member> searchMembers(
            @Param("status") MemberStatus status,
            @Param("search") String search);

    @Query("SELECT m.memberCode FROM Member m WHERE m.memberCode LIKE 'CH-%'")
    List<String> findAllAutoPrefixedCodes();
}

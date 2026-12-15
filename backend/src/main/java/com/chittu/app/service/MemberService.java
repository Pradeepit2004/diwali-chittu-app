package com.chittu.app.service;

import java.time.LocalDate;
import java.util.List;
import java.util.Locale;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.chittu.app.dto.MemberRequest;
import com.chittu.app.dto.MemberResponse;
import com.chittu.app.entity.Admin;
import com.chittu.app.entity.Member;
import com.chittu.app.entity.MemberStatus;
import com.chittu.app.entity.PreferredLanguage;
import com.chittu.app.exception.DuplicateResourceException;
import com.chittu.app.exception.MemberLimitExceededException;
import com.chittu.app.exception.ResourceNotFoundException;
import com.chittu.app.repository.AdminRepository;
import com.chittu.app.repository.MemberRepository;

@Service
public class MemberService {

    private static final String CODE_PREFIX = "CH-";

    private final MemberRepository memberRepo;
    private final AdminRepository adminRepo;
    private final ChittuSettingsService settingsService;

    public MemberService(
            MemberRepository memberRepo,
            AdminRepository adminRepo,
            ChittuSettingsService settingsService) {
        this.memberRepo = memberRepo;
        this.adminRepo = adminRepo;
        this.settingsService = settingsService;
    }

    @Transactional
    public MemberResponse addMember(MemberRequest req, String actorUsername) {
        int chittuCount = parseChittuCount(req.getChittuCount());
        enforceActiveCapacityForAddedChittus(chittuCount);

        String cleanName = requireCleanName(req.getName());
        String cleanPhone = req.getPhoneNumber().trim();

        if (memberRepo.existsByPhoneNumber(cleanPhone)) {
            throw new DuplicateResourceException("Phone number " + cleanPhone + " is already registered.");
        }

        String assignedCode = pickMemberCodeForCreate(req.getMemberCode());
        Admin creator = adminRepo.findByUsername(actorUsername)
                .orElseThrow(() -> new ResourceNotFoundException("Authenticated admin not found: " + actorUsername));

        Member entity = new Member();
        entity.setMemberCode(assignedCode);
        entity.setFullName(cleanName);
        entity.setFullNameTa(trimToNull(req.getTamilName()));
        entity.setPhoneNumber(cleanPhone);
        entity.setPreferredLanguage(parseLanguage(req.getPreferredLanguage()));
        entity.setChittuCount(chittuCount);
        entity.setAddress(trimToNull(req.getAddress()));
        entity.setJoinDate(req.getJoinDate() != null ? req.getJoinDate() : LocalDate.now());
        entity.setActive(true);
        entity.setCreatedBy(creator);

        Member saved = memberRepo.save(entity);
        return mapToResponse(saved);
    }

    @Transactional
    public MemberResponse editMember(Long memberId, MemberRequest req) {
        Member existing = loadMemberOrThrow(memberId);
        String cleanName = requireCleanName(req.getName());
        String cleanPhone = req.getPhoneNumber().trim();

        if (memberRepo.existsByPhoneNumberAndIdNot(cleanPhone, memberId)) {
            throw new DuplicateResourceException("Phone number " + cleanPhone + " belongs to another member.");
        }

        String requestedCode = trimToNull(req.getMemberCode());
        if (requestedCode != null) {
            String normalizedCode = requestedCode.toUpperCase(Locale.ROOT);
            if (memberRepo.existsByMemberCodeAndIdNot(normalizedCode, memberId)) {
                throw new DuplicateResourceException("Member code " + normalizedCode + " belongs to another member.");
            }
            existing.setMemberCode(normalizedCode);
        }

        int newChittuCount = req.getChittuCount() != null
                ? parseChittuCount(req.getChittuCount())
                : existing.getChittuCount();
        if (existing.isActive() && newChittuCount > existing.getChittuCount()) {
            enforceActiveCapacityForAddedChittus(newChittuCount - existing.getChittuCount());
        }

        existing.setFullName(cleanName);
        existing.setFullNameTa(trimToNull(req.getTamilName()));
        existing.setPhoneNumber(cleanPhone);
        existing.setPreferredLanguage(parseLanguage(req.getPreferredLanguage()));
        existing.setChittuCount(newChittuCount);
        existing.setAddress(trimToNull(req.getAddress()));
        if (req.getJoinDate() != null) {
            existing.setJoinDate(req.getJoinDate());
        }

        Member updated = memberRepo.save(existing);
        return mapToResponse(updated);
    }

    @Transactional(readOnly = true)
    public List<MemberResponse> listMembers(Boolean activeOnly, String statusFilter, String query) {
        MemberStatus effectiveStatus;
        if (Boolean.TRUE.equals(activeOnly)) {
            effectiveStatus = MemberStatus.ACTIVE;
        } else if (Boolean.FALSE.equals(activeOnly)) {
            effectiveStatus = MemberStatus.INACTIVE;
        } else {
            effectiveStatus = parseStatusFilter(statusFilter);
        }
        String cleanQuery = trimToNull(query);
        return memberRepo.searchMembers(effectiveStatus, cleanQuery)
                .stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public MemberResponse viewMember(Long memberId) {
        return mapToResponse(loadMemberOrThrow(memberId));
    }

    @Transactional
    public MemberResponse deactivateMember(Long memberId) {
        Member existing = loadMemberOrThrow(memberId);
        if (!existing.isActive()) {
            throw new IllegalArgumentException("Member " + existing.getMemberCode() + " is already inactive.");
        }
        existing.setActive(false);
        return mapToResponse(memberRepo.save(existing));
    }

    @Transactional
    public MemberResponse reactivateMember(Long memberId) {
        Member existing = loadMemberOrThrow(memberId);
        if (existing.isActive()) {
            throw new IllegalArgumentException("Member " + existing.getMemberCode() + " is already active.");
        }
        enforceActiveCapacityForAddedChittus(existing.getChittuCount());
        existing.setActive(true);
        return mapToResponse(memberRepo.save(existing));
    }

    private void enforceActiveCapacityForAddedChittus(int chittusToAdd) {
        int maxActiveChittus = settingsService.getActiveSettings().getMaxActiveMembers();
        long activeChittus = memberRepo.sumChittuCountByStatus(MemberStatus.ACTIVE);
        if (activeChittus + chittusToAdd > maxActiveChittus) {
            throw new MemberLimitExceededException(
                    "Active chittu limit (" + maxActiveChittus
                            + ") exceeded (currently " + activeChittus
                            + " active chittus). Increase the limit in Settings to add more.");
        }
    }

    private int parseChittuCount(Integer rawCount) {
        if (rawCount == null) {
            return 1;
        }
        if (rawCount < 1 || rawCount > 20) {
            throw new IllegalArgumentException("Chittu count must be between 1 and 20.");
        }
        return rawCount;
    }

    private Member loadMemberOrThrow(Long memberId) {
        return memberRepo.findByIdWithCreator(memberId)
                .orElseThrow(() -> new ResourceNotFoundException("Member not found with id: " + memberId));
    }

    private String pickMemberCodeForCreate(String rawCode) {
        String cleaned = trimToNull(rawCode);
        if (cleaned != null) {
            String upper = cleaned.toUpperCase(Locale.ROOT);
            if (memberRepo.existsByMemberCode(upper)) {
                throw new DuplicateResourceException("Member code " + upper + " is already in use.");
            }
            return upper;
        }

        int highest = 0;
        for (String existing : memberRepo.findAllAutoPrefixedCodes()) {
            String tail = existing.substring(CODE_PREFIX.length());
            if (tail.matches("\\d+")) {
                try {
                    int number = Integer.parseInt(tail);
                    if (number > highest) {
                        highest = number;
                    }
                } catch (NumberFormatException ignored) {
                    // Skip codes whose numeric suffix exceeds Integer.MAX_VALUE
                }
            }
        }

        int nextSeq = highest + 1;
        String candidate = String.format("%s%03d", CODE_PREFIX, nextSeq);
        while (memberRepo.existsByMemberCode(candidate)) {
            nextSeq++;
            candidate = String.format("%s%03d", CODE_PREFIX, nextSeq);
        }
        return candidate;
    }

    private String requireCleanName(String rawName) {
        String trimmed = rawName == null ? "" : rawName.trim();
        if (trimmed.length() < 2) {
            throw new IllegalArgumentException("Full name must contain at least 2 non-space characters.");
        }
        return trimmed;
    }

    private PreferredLanguage parseLanguage(String rawLanguage) {
        String code = rawLanguage == null ? "" : rawLanguage.trim().toUpperCase(Locale.ROOT);
        if ("EN".equals(code)) {
            return PreferredLanguage.EN;
        }
        if ("TA".equals(code)) {
            return PreferredLanguage.TA;
        }
        throw new IllegalArgumentException("Preferred language must be EN or TA.");
    }

    private MemberStatus parseStatusFilter(String rawFilter) {
        String clean = trimToNull(rawFilter);
        if (clean == null || "ALL".equalsIgnoreCase(clean)) {
            return null;
        }
        if ("ACTIVE".equalsIgnoreCase(clean)) {
            return MemberStatus.ACTIVE;
        }
        if ("INACTIVE".equalsIgnoreCase(clean)) {
            return MemberStatus.INACTIVE;
        }
        throw new IllegalArgumentException("Status filter must be ACTIVE, INACTIVE, or ALL.");
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private MemberResponse mapToResponse(Member m) {
        String creatorName = m.getCreatedBy() != null ? m.getCreatedBy().getUsername() : null;
        return new MemberResponse(
                m.getId(),
                m.getMemberCode(),
                m.getFullName(),
                m.getFullNameTa(),
                m.getPhoneNumber(),
                m.getPreferredLanguage().name(),
                m.getChittuCount(),
                m.getAddress(),
                m.getJoinDate(),
                m.isActive(),
                m.getStatus().name(),
                creatorName,
                m.getCreatedAt(),
                m.getUpdatedAt());
    }
}

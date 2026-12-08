package com.profa.admin;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface AuditLogRepository extends JpaRepository<AuditLog, UUID> {
    Page<AuditLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /** Admin date filter: from inclusive, to exclusive. */
    org.springframework.data.domain.Page<AuditLog> findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtDesc(java.time.Instant from, java.time.Instant to, org.springframework.data.domain.Pageable pageable);
}

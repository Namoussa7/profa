package com.profa.review;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.*;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    List<Review> findByTeacherIdOrderByCreatedAtDesc(UUID teacherId);
    boolean existsByBookingId(UUID bookingId);
    long countByTeacherId(UUID teacherId);
    Page<Review> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("select coalesce(avg(r.rating), 0.0) from Review r where r.teacherId = :t")
    double averageFor(@Param("t") UUID teacherId);

    /** One row per teacher: id, count, overall, pedagogy, punctuality, communication, progress, recommend count, recommend answers. */
    @Query("""
        select r.teacherId, count(r), avg(r.rating), avg(r.pedagogy), avg(r.punctuality), avg(r.communication), avg(r.progress),
               sum(case when r.wouldRecommend = true then 1 else 0 end), count(r.wouldRecommend)
        from Review r group by r.teacherId""")
    List<Object[]> qualityByTeacher();

    /** Admin date filter: from inclusive, to exclusive. */
    org.springframework.data.domain.Page<Review> findByCreatedAtGreaterThanEqualAndCreatedAtLessThanOrderByCreatedAtDesc(java.time.Instant from, java.time.Instant to, org.springframework.data.domain.Pageable pageable);
}

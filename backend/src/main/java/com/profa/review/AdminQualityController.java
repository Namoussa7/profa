package com.profa.review;

import com.profa.billing.BillingService;
import com.profa.teacher.TeacherProfile;
import com.profa.teacher.TeacherRepository;
import com.profa.user.UserNames;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/** Admin: course quality per teacher, lowest scores first, to decide who needs coaching. */
@RestController
@RequestMapping("/api/v1/admin/quality")
@PreAuthorize("hasRole('ADMIN')")
public class AdminQualityController {

    private final ReviewRepository reviews;
    private final TeacherRepository teachers;
    private final UserNames names;
    private final BillingService settings;

    public AdminQualityController(ReviewRepository reviews, TeacherRepository teachers, UserNames names, BillingService settings) {
        this.reviews = reviews; this.teachers = teachers; this.names = names; this.settings = settings;
    }

    public record Row(UUID teacherUserId, UUID profileId, String name, String city, long count, Double average,
                      Double pedagogy, Double punctuality, Double communication, Double progress,
                      Integer recommendRate, String status) {}

    private static Double r(Object v) {
        return v == null ? null : Math.round(((Number) v).doubleValue() * 10) / 10.0;
    }

    @GetMapping
    public List<Row> list() {
        List<Object[]> rows = reviews.qualityByTeacher();
        List<UUID> ids = rows.stream().map(x -> (UUID) x[0]).toList();
        Map<UUID, String> n = names.of(ids);
        Map<UUID, TeacherProfile> profiles = new HashMap<>();
        for (UUID id : ids) teachers.findByUserId(id).ifPresent(p -> profiles.put(id, p));
        double threshold = settings.settings().getSuspendThreshold();
        List<Row> out = new ArrayList<>();
        for (Object[] x : rows) {
            UUID id = (UUID) x[0];
            long count = ((Number) x[1]).longValue();
            Double avg = r(x[2]);
            long yes = x[7] == null ? 0 : ((Number) x[7]).longValue();
            long answered = ((Number) x[8]).longValue();
            String status = avg == null ? "OK" : avg < threshold ? "A_ACCOMPAGNER" : avg < 4.0 ? "A_SURVEILLER" : "OK";
            TeacherProfile p = profiles.get(id);
            out.add(new Row(id, p == null ? null : p.getId(), n.getOrDefault(id, "Enseignant"), p == null ? null : p.getCity(),
                    count, avg, r(x[3]), r(x[4]), r(x[5]), r(x[6]),
                    answered == 0 ? null : (int) Math.round(100.0 * yes / answered), status));
        }
        out.sort(Comparator.comparing((Row x) -> x.average() == null ? 5.0 : x.average()));
        return out;
    }
}

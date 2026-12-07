package com.profa.review;
import com.profa.common.ContactFilter;

import com.profa.booking.Booking;
import com.profa.booking.BookingRepository;
import com.profa.notification.NotificationService;
import com.profa.security.CurrentUser;
import com.profa.user.UserNames;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

    final ReviewRepository r;
    final BookingRepository bookings;
    final NotificationService notifications;
    final UserNames names;
    final RatingService ratings;
    final QualityService quality;

    public ReviewController(ReviewRepository r, BookingRepository b, NotificationService n, UserNames names,
                            RatingService ratings, QualityService quality) {
        this.r = r; bookings = b; notifications = n; this.names = names; this.ratings = ratings; this.quality = quality;
    }

    public record ReviewView(UUID id, String authorName, String reviewer, int rating, String comment,
                             Integer pedagogy, Integer punctuality, Integer communication, Integer progress,
                             Boolean wouldRecommend, String teacherReply, Instant teacherRepliedAt, Instant createdAt) {}

    public record CreateReview(UUID bookingId, int rating, String comment, Integer pedagogy, Integer punctuality,
                               Integer communication, Integer progress, Boolean wouldRecommend, String reviewer) {}

    public record Reply(String reply) {}

    List<ReviewView> views(List<Review> list) {
        Map<UUID, String> n = names.of(list.stream().map(Review::getAuthorId).toList());
        return list.stream().map(x -> new ReviewView(x.getId(), n.getOrDefault(x.getAuthorId(), "Parent"), x.getReviewer(),
                x.getRating(), x.getComment(), x.getPedagogy(), x.getPunctuality(), x.getCommunication(), x.getProgress(),
                x.getWouldRecommend(), x.getTeacherReply(), x.getTeacherRepliedAt(), x.getCreatedAt())).toList();
    }

    private static void hideOtherTeachers(Authentication a, UUID teacherId) {
        if (CurrentUser.isTeacher(a) && !a.getName().equals(teacherId.toString())) throw CurrentUser.teachersHidden();
    }

    /** Public: reviews of a teacher (teacher user id). */
    @GetMapping("/teacher/{teacherId}")
    public List<ReviewView> byTeacher(Authentication a, @PathVariable UUID teacherId) {
        hideOtherTeachers(a, teacherId);
        return views(r.findByTeacherIdOrderByCreatedAtDesc(teacherId));
    }

    /** Public: averages per criterion for a teacher's profile page. */
    @GetMapping("/teacher/{teacherId}/summary")
    public QualityService.Summary summary(Authentication a, @PathVariable UUID teacherId) {
        hideOtherTeachers(a, teacherId);
        return quality.summary(r.findByTeacherIdOrderByCreatedAtDesc(teacherId));
    }

    /** Teacher: own quality report with every review and advice on what to work on. */
    @GetMapping("/me/quality")
    @PreAuthorize("hasRole('TEACHER')")
    public QualityService.Report myQuality(Authentication a) {
        List<Review> list = r.findByTeacherIdOrderByCreatedAtDesc(CurrentUser.id(a));
        return new QualityService.Report(quality.summary(list), views(list));
    }

    private static Integer mark(Integer v, String label) {
        if (v == null) return null;
        if (v < 1 || v > 5) throw CurrentUser.badRequest(label + " : la note doit être comprise entre 1 et 5");
        return v;
    }

    /** Verified reviews only: the author must be the parent of a COMPLETED booking, one review per booking. */
    @PostMapping
    @PreAuthorize("hasRole('PARENT')")
    public Review create(Authentication a, @RequestBody CreateReview in) {
        UUID me = CurrentUser.id(a);
        if (in.rating() < 1 || in.rating() > 5) throw CurrentUser.badRequest("La note doit être comprise entre 1 et 5");
        if (in.bookingId() == null) throw CurrentUser.badRequest("Réservation requise");
        Booking b = bookings.findById(in.bookingId()).orElseThrow(() -> CurrentUser.notFound("Réservation"));
        if (!me.equals(b.getParentId())) throw CurrentUser.forbidden();
        if (!"COMPLETED".equals(b.getStatus())) throw CurrentUser.badRequest("Vous pourrez laisser un avis après le cours");
        if (r.existsByBookingId(b.getId())) throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous avez déjà noté ce cours");
        Review x = new Review();
        x.setBookingId(b.getId());
        x.setAuthorId(me);
        x.setTeacherId(b.getTeacherId());
        x.setRating(in.rating());
        x.setComment(in.comment() == null || in.comment().isBlank() ? null : ContactFilter.clean(in.comment().trim()));
        x.setPedagogy(mark(in.pedagogy(), "Explications"));
        x.setPunctuality(mark(in.punctuality(), "Ponctualité"));
        x.setCommunication(mark(in.communication(), "Communication"));
        x.setProgress(mark(in.progress(), "Progrès"));
        x.setWouldRecommend(in.wouldRecommend());
        x.setReviewer("ELEVE".equals(in.reviewer()) ? "ELEVE" : "PARENT");
        Review saved = r.save(x);
        ratings.refresh(b.getTeacherId());
        notifications.notify(b.getTeacherId(), "REVIEW", "Nouvel avis " + "★".repeat(in.rating()),
                names.of(me) + " a laissé un avis sur votre cours.", "/qualite");
        return saved;
    }

    /** Teacher: one public answer per review. */
    @PostMapping("/{id}/reply")
    @PreAuthorize("hasRole('TEACHER')")
    public ReviewView reply(Authentication a, @PathVariable UUID id, @RequestBody Reply in) {
        Review x = r.findById(id).orElseThrow(() -> CurrentUser.notFound("Avis"));
        UUID me = CurrentUser.id(a);
        if (!me.equals(x.getTeacherId())) throw CurrentUser.forbidden();
        String text = in.reply() == null ? "" : in.reply().trim();
        if (text.isEmpty()) throw CurrentUser.badRequest("Votre réponse est vide");
        if (text.length() > 1000) throw CurrentUser.badRequest("Réponse trop longue (1000 caractères maximum)");
        x.setTeacherReply(ContactFilter.clean(text));
        x.setTeacherRepliedAt(Instant.now());
        r.save(x);
        notifications.notify(x.getAuthorId(), "REVIEW", "L’enseignant a répondu à votre avis",
                names.of(me) + " a répondu à votre avis.", "/dashboard#cours");
        return views(List.of(x)).get(0);
    }
}

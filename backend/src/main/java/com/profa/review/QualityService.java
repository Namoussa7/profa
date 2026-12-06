package com.profa.review;

import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;

/** Course quality figures computed from reviews: averages per criterion, recommendation rate, trend. */
@Service
public class QualityService {

    public static final Map<String, String> CRITERIA = new LinkedHashMap<>();
    static {
        CRITERIA.put("pedagogy", "Clarté des explications");
        CRITERIA.put("punctuality", "Ponctualité");
        CRITERIA.put("communication", "Communication avec la famille");
        CRITERIA.put("progress", "Progrès de l’élève");
    }

    public record Criterion(String key, String label, Double average, long answers) {}

    public record Summary(long count, double average, List<Criterion> criteria, Integer recommendRate,
                          int[] distribution, long byStudents, long unanswered,
                          Double last30, Double before30, String weakest) {}

    public record Report(Summary summary, List<ReviewController.ReviewView> reviews) {}

    private static Double avg(List<Review> list, Function<Review, Integer> f) {
        return list.stream().map(f).filter(Objects::nonNull).mapToInt(Integer::intValue).average().stream().boxed().findFirst().orElse(null);
    }

    private static Double round(Double v) {
        return v == null ? null : Math.round(v * 10) / 10.0;
    }

    public Summary summary(List<Review> list) {
        Map<String, Function<Review, Integer>> getters = Map.of(
                "pedagogy", Review::getPedagogy, "punctuality", Review::getPunctuality,
                "communication", Review::getCommunication, "progress", Review::getProgress);
        List<Criterion> criteria = new ArrayList<>();
        String weakest = null;
        double low = Double.MAX_VALUE;
        for (var e : CRITERIA.entrySet()) {
            var g = getters.get(e.getKey());
            Double a = avg(list, g);
            long n = list.stream().map(g).filter(Objects::nonNull).count();
            criteria.add(new Criterion(e.getKey(), e.getValue(), round(a), n));
            if (a != null && n >= 2 && a < low) { low = a; weakest = e.getKey(); }
        }
        if (low >= 4.5) weakest = null; // nothing worth flagging
        long answered = list.stream().filter(x -> x.getWouldRecommend() != null).count();
        long yes = list.stream().filter(x -> Boolean.TRUE.equals(x.getWouldRecommend())).count();
        int[] dist = new int[5];
        list.forEach(x -> { if (x.getRating() >= 1 && x.getRating() <= 5) dist[x.getRating() - 1]++; });
        Instant cut = Instant.now().minus(30, ChronoUnit.DAYS);
        List<Review> recent = list.stream().filter(x -> x.getCreatedAt() != null && x.getCreatedAt().isAfter(cut)).toList();
        List<Review> older = list.stream().filter(x -> x.getCreatedAt() == null || !x.getCreatedAt().isAfter(cut)).toList();
        return new Summary(list.size(), round(list.stream().mapToInt(Review::getRating).average().orElse(0)),
                criteria, answered == 0 ? null : (int) Math.round(100.0 * yes / answered), dist,
                list.stream().filter(x -> "ELEVE".equals(x.getReviewer())).count(),
                list.stream().filter(x -> x.getTeacherReply() == null).count(),
                round(recent.stream().mapToInt(Review::getRating).average().stream().boxed().findFirst().orElse(null)),
                round(older.stream().mapToInt(Review::getRating).average().stream().boxed().findFirst().orElse(null)),
                weakest);
    }
}

package com.profa.job;
import com.profa.common.ContactFilter;

import com.profa.billing.BillingService;
import com.profa.messaging.MessagingService;
import com.profa.notification.NotificationService;
import com.profa.school.SchoolProfile;
import com.profa.school.SchoolRepository;
import com.profa.security.CurrentUser;
import com.profa.teacher.TeacherProfile;
import com.profa.teacher.TeacherRepository;
import com.profa.user.UserNames;
import org.springframework.http.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1/jobs")
public class JobController {

    static final Set<String> APPLICATION_STATUSES = Set.of("NEW", "REVIEWING", "SHORTLISTED", "INTERVIEW", "HIRED", "REJECTED");

    final JobRepository jobs;
    final ApplicationRepository apps;
    final SchoolRepository schools;
    final TeacherRepository teachers;
    final NotificationService notifications;
    final UserNames names;
    final BillingService billing;
    final MessagingService messaging;
    final ApplicationLetterRepository letters;

    public JobController(JobRepository j, ApplicationRepository a, SchoolRepository s, TeacherRepository t,
                         NotificationService n, UserNames names, BillingService billing, MessagingService messaging,
                         ApplicationLetterRepository letters) {
        jobs = j; apps = a; schools = s; teachers = t; notifications = n; this.names = names; this.billing = billing; this.messaging = messaging; this.letters = letters;
    }

    private JobOffer withSchool(JobOffer j) {
        j.setSchoolName(schools.findByUserId(j.getSchoolId()).map(SchoolProfile::getName)
                .filter(n -> !n.isBlank()).orElse(names.of(j.getSchoolId())));
        return j;
    }

    private static String like(String v) {
        return v == null || v.isBlank() ? "" : "%" + v.trim().toLowerCase(Locale.ROOT) + "%";
    }

    private static boolean matches(String value, String filter) {
        return filter == null || filter.isBlank()
                || (value != null && value.toLowerCase(Locale.ROOT).contains(filter.trim().toLowerCase(Locale.ROOT)));
    }

    /** Open offers with optional filters. B2B only: parents and visitors cannot see school offers. */
    @GetMapping
    @PreAuthorize("hasAnyRole('TEACHER','SCHOOL','ADMIN')")
    public List<JobOffer> list(@RequestParam(required = false) String q,
                               @RequestParam(required = false) String city,
                               @RequestParam(required = false) String subject,
                               @RequestParam(required = false) String contractType) {
        Set<UUID> featured = billing.featuredSchools();
        return jobs.searchOpen(like(q), like(city), like(subject), like(contractType),
                        org.springframework.data.domain.PageRequest.of(0, 100)).stream()
                .map(this::withSchool)
                .peek(j -> j.setFeatured(featured.contains(j.getSchoolId())))
                // Premium schools first, then most recent (list already ordered by date).
                .sorted(Comparator.comparing((JobOffer j) -> Boolean.TRUE.equals(j.getFeatured())).reversed())
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('TEACHER','SCHOOL','ADMIN')")
    public JobOffer one(@PathVariable UUID id) {
        return withSchool(jobs.findById(id).orElseThrow(() -> CurrentUser.notFound("Offre")));
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('SCHOOL')")
    public List<JobOffer> mine(Authentication a) {
        List<JobOffer> list = jobs.findBySchoolIdOrderByCreatedAtDesc(CurrentUser.id(a));
        list.forEach(j -> {
            Map<String, Long> stages = new LinkedHashMap<>();
            for (Application x : apps.findByJobId(j.getId())) stages.merge(x.getStatus() == null ? "NEW" : x.getStatus(), 1L, Long::sum);
            j.setStageCounts(stages);
            j.setApplicationsCount(stages.values().stream().mapToLong(Long::longValue).sum());
        });
        return list;
    }

    @PostMapping
    @PreAuthorize("hasRole('SCHOOL')")
    public JobOffer create(Authentication a, @RequestBody JobOffer in) {
        if (in.getTitle() == null || in.getTitle().isBlank()) throw CurrentUser.badRequest("Titre requis");
        billing.checkCanOpenOffer(CurrentUser.id(a));
        if (in.getSalaryMin() != null && in.getSalaryMax() != null && in.getSalaryMin() > in.getSalaryMax())
            throw CurrentUser.badRequest("Le salaire minimum dépasse le maximum");
        JobOffer x = new JobOffer();
        x.setSchoolId(CurrentUser.id(a));
        x.setTitle(in.getTitle().trim());
        x.setSubject(in.getSubject());
        x.setLevel(in.getLevel());
        x.setCity(in.getCity());
        x.setContractType(in.getContractType());
        x.setSalaryMin(in.getSalaryMin());
        x.setSalaryMax(in.getSalaryMax());
        x.setDescription(ContactFilter.clean(in.getDescription()));
        return jobs.save(x);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('SCHOOL','ADMIN')")
    public JobOffer status(Authentication a, @PathVariable UUID id, @RequestParam String value) {
        JobOffer j = jobs.findById(id).orElseThrow(() -> CurrentUser.notFound("Offre"));
        if (!CurrentUser.isAdmin(a) && !CurrentUser.id(a).equals(j.getSchoolId())) throw CurrentUser.forbidden();
        String next = value.toUpperCase(Locale.ROOT);
        if (!Set.of("OPEN", "CLOSED").contains(next)) throw CurrentUser.badRequest("Statut invalide");
        if ("OPEN".equals(next) && !"OPEN".equals(j.getStatus()) && !CurrentUser.isAdmin(a)) billing.checkCanOpenOffer(j.getSchoolId());
        j.setStatus(next);
        return jobs.save(j);
    }

    @PostMapping("/{id}/apply")
    @PreAuthorize("hasRole('TEACHER')")
    public Application apply(Authentication a, @PathVariable UUID id, @RequestBody(required = false) Application in) {
        UUID me = CurrentUser.id(a);
        JobOffer j = jobs.findById(id).orElseThrow(() -> CurrentUser.notFound("Offre"));
        if (!"OPEN".equals(j.getStatus())) throw CurrentUser.badRequest("Cette offre n'est plus ouverte");
        if (teachers.findByUserId(me).map(TeacherProfile::isSuspended).orElse(false))
            throw CurrentUser.badRequest("Votre profil est suspendu : contactez l'équipe KalanLink");
        if (!teachers.findByUserId(me).map(TeacherProfile::isDocumentsComplete).orElse(false))
            throw CurrentUser.badRequest("Envoyez d'abord votre CV et votre diplôme en PDF depuis votre espace pour postuler");
        if (apps.existsByJobIdAndTeacherId(id, me))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Vous avez déjà postulé à cette offre");
        Application x = new Application();
        x.setJobId(id);
        x.setTeacherId(me);
        x.setCoverLetter(in == null ? null : ContactFilter.clean(in.getCoverLetter()));
        Application saved = apps.save(x);
        notifications.notify(j.getSchoolId(), "APPLICATION", "Nouvelle candidature",
                names.of(me) + " a postulé à « " + j.getTitle() + " »", "/dashboard#offres");
        return saved;
    }

    @GetMapping("/applications/mine")
    @PreAuthorize("hasRole('TEACHER')")
    public List<Application> myApplications(Authentication a) {
        List<Application> list = apps.findByTeacherId(CurrentUser.id(a));
        list.forEach(x -> jobs.findById(x.getJobId()).ifPresentOrElse(j -> withNames(x, j), () -> x.setJobTitle("Offre supprimée")));
        return list;
    }

    @GetMapping("/{id}/applications")
    @PreAuthorize("hasAnyRole('SCHOOL','ADMIN')")
    public List<Application> applications(Authentication a, @PathVariable UUID id) {
        JobOffer j = jobs.findById(id).orElseThrow(() -> CurrentUser.notFound("Offre"));
        if (!CurrentUser.isAdmin(a) && !CurrentUser.id(a).equals(j.getSchoolId())) throw CurrentUser.forbidden();
        List<Application> list = apps.findByJobId(id);
        Map<UUID, String> n = names.of(list.stream().map(Application::getTeacherId).toList());
        list.forEach(x -> {
            x.setJobTitle(j.getTitle());
            x.setTeacherName(n.getOrDefault(x.getTeacherId(), "Enseignant"));
            x.setTeacherProfileId(teachers.findByUserId(x.getTeacherId()).map(TeacherProfile::getId).orElse(null));
        });
        return list;
    }

    @PatchMapping("/applications/{id}")
    @PreAuthorize("hasAnyRole('SCHOOL','ADMIN')")
    public Application update(Authentication a, @PathVariable UUID id, @RequestParam String status,
                              @RequestParam(required = false) String startDate) {
        Application x = apps.findById(id).orElseThrow(() -> CurrentUser.notFound("Candidature"));
        JobOffer j = ownedJob(a, x);
        String next = status.toUpperCase(Locale.ROOT);
        if (!APPLICATION_STATUSES.contains(next)) throw CurrentUser.badRequest("Statut invalide");
        if ("INTERVIEW".equals(next) && x.getInterviewAt() == null)
            throw CurrentUser.badRequest("Pour un entretien, indiquez la date, l'heure et le lieu");
        x.setStatus(next);
        if ("HIRED".equals(next)) {
            x.setHiredAt(Instant.now());
            if (startDate != null && !startDate.isBlank()) {
                try { x.setStartDate(LocalDate.parse(startDate)); }
                catch (Exception e) { throw CurrentUser.badRequest("Date de prise de poste invalide"); }
            }
        }
        Application saved = apps.save(x);
        String school = schoolName(j);
        if ("HIRED".equals(next)) {
            String start = saved.getStartDate() == null ? "" : " Prise de poste prévue le " + day(saved.getStartDate()) + ".";
            notifications.notify(x.getTeacherId(), "APPLICATION", "Félicitations, vous êtes recruté(e) !",
                    school + " vous a retenu(e) pour « " + j.getTitle() + " »." + start, "/dashboard#candidatures");
            messaging.post(j.getSchoolId(), x.getTeacherId(),
                    "Félicitations ! " + school + " a le plaisir de vous annoncer que votre candidature au poste « " + j.getTitle()
                            + " » est retenue." + start
                            + "\n\nPour la suite (documents, emploi du temps, conditions), échangeons ici sur KalanLink : "
                            + "les échanges restent tracés et protégés pour vous comme pour nous.");
        } else if ("REJECTED".equals(next)) {
            notifications.notify(x.getTeacherId(), "APPLICATION", "Candidature non retenue",
                    "Votre candidature à « " + j.getTitle() + " » n'a pas été retenue. D'autres offres vous attendent.", "/emplois");
        } else {
            notifications.notify(x.getTeacherId(), "APPLICATION", "Candidature mise à jour",
                    "Votre candidature à « " + j.getTitle() + " » : " + STATUS_LABELS.getOrDefault(next, next) + ".", "/dashboard#candidatures");
        }
        return withNames(saved, j);
    }

    /** Body of an interview invitation. at = ISO date-time (e.g. 2026-12-14T10:00:00Z). */
    public record InterviewRequest(String at, String mode, String place, String note) {}

    /** School plans (or moves) the interview: date, time and place are given together, then the teacher answers. */
    @PutMapping("/applications/{id}/interview")
    @PreAuthorize("hasAnyRole('SCHOOL','ADMIN')")
    public Application interview(Authentication a, @PathVariable UUID id, @RequestBody InterviewRequest in) {
        Application x = apps.findById(id).orElseThrow(() -> CurrentUser.notFound("Candidature"));
        JobOffer j = ownedJob(a, x);
        if (in == null || in.at() == null || in.at().isBlank()) throw CurrentUser.badRequest("Choisissez la date et l'heure de l'entretien");
        Instant at;
        try { at = Instant.parse(in.at()); }
        catch (Exception e) { throw CurrentUser.badRequest("Date ou heure invalide"); }
        if (at.isBefore(Instant.now())) throw CurrentUser.badRequest("L'entretien doit être dans le futur");
        String mode = in.mode() == null ? "SCHOOL" : in.mode().toUpperCase(Locale.ROOT);
        if (!Set.of("SCHOOL", "OTHER", "ONLINE").contains(mode)) throw CurrentUser.badRequest("Lieu invalide");
        String place = switch (mode) {
            case "SCHOOL" -> schools.findByUserId(j.getSchoolId())
                    .map(s -> String.join(", ", java.util.stream.Stream.of(s.getName(), s.getAddress(), s.getDistrict(), s.getCity())
                            .filter(v -> v != null && !v.isBlank()).toList()))
                    .filter(v -> !v.isBlank()).orElse("Dans les locaux de l'école");
            case "ONLINE" -> "En ligne : le lien de l'appel vidéo sera partagé dans la messagerie KalanLink";
            default -> {
                if (in.place() == null || in.place().isBlank()) throw CurrentUser.badRequest("Indiquez le lieu de l'entretien");
                yield in.place().trim();
            }
        };
        if (place.length() > 480) place = place.substring(0, 480);
        boolean moved = x.getInterviewAt() != null;
        x.setInterviewAt(at);
        x.setInterviewMode(mode);
        x.setInterviewPlace(ContactFilter.clean(place));
        x.setInterviewNote(in.note() == null || in.note().isBlank() ? null : ContactFilter.clean(in.note().trim()));
        x.setInterviewResponse("PENDING");
        x.setInterviewResponseNote(null);
        x.setStatus("INTERVIEW");
        Application saved = apps.save(x);
        String school = schoolName(j);
        notifications.notify(x.getTeacherId(), "APPLICATION", moved ? "Entretien déplacé" : "Invitation à un entretien",
                school + " · " + when(at) + " · " + saved.getInterviewPlace(), "/dashboard#candidatures");
        messaging.post(j.getSchoolId(), x.getTeacherId(),
                (moved ? "Nouvel horaire pour votre entretien" : "Invitation à un entretien")
                        + " pour le poste « " + j.getTitle() + " ».\n\nQuand : " + when(at) + "\nOù : " + saved.getInterviewPlace()
                        + (saved.getInterviewNote() == null ? "" : "\nÀ savoir : " + saved.getInterviewNote())
                        + "\n\nMerci de confirmer ou de proposer un autre créneau depuis votre espace KalanLink (onglet Candidatures).");
        return withNames(saved, j);
    }

    public record InterviewAnswer(String response, String note) {}

    /** Teacher confirms the interview or asks for another slot; the school is told on KalanLink. */
    @PostMapping("/applications/{id}/interview/answer")
    @PreAuthorize("hasRole('TEACHER')")
    public Application answer(Authentication a, @PathVariable UUID id, @RequestBody InterviewAnswer in) {
        UUID me = CurrentUser.id(a);
        Application x = apps.findById(id).orElseThrow(() -> CurrentUser.notFound("Candidature"));
        if (!me.equals(x.getTeacherId())) throw CurrentUser.forbidden();
        if (!"INTERVIEW".equals(x.getStatus()) || x.getInterviewAt() == null) throw CurrentUser.badRequest("Aucun entretien à confirmer");
        String r = in == null || in.response() == null ? "" : in.response().toUpperCase(Locale.ROOT);
        if (!Set.of("ACCEPTED", "RESCHEDULE").contains(r)) throw CurrentUser.badRequest("Réponse invalide");
        String note = in.note() == null || in.note().isBlank() ? null : ContactFilter.clean(in.note().trim());
        if ("RESCHEDULE".equals(r) && note == null) throw CurrentUser.badRequest("Indiquez vos disponibilités");
        x.setInterviewResponse(r);
        x.setInterviewResponseNote(note);
        Application saved = apps.save(x);
        JobOffer j = jobs.findById(x.getJobId()).orElseThrow(() -> CurrentUser.notFound("Offre"));
        String who = names.of(me);
        boolean ok = "ACCEPTED".equals(r);
        notifications.notify(j.getSchoolId(), "APPLICATION", ok ? "Entretien confirmé" : "Autre créneau demandé",
                who + (ok ? " sera présent(e) le " + when(x.getInterviewAt()) : " propose : " + note), "/dashboard#offres");
        messaging.post(me, j.getSchoolId(), ok
                ? "Je confirme ma présence à l'entretien du " + when(x.getInterviewAt()) + " (" + x.getInterviewPlace() + ")."
                        + (note == null ? "" : "\n" + note)
                : "Je ne suis pas disponible le " + when(x.getInterviewAt()) + ". Mes disponibilités : " + note);
        return withNames(saved, j);
    }

    static final long LETTER_MAX_BYTES = 5L * 1024 * 1024;

    /** The teacher attaches (or replaces) a PDF cover letter to one of their applications. */
    @PostMapping(value = "/applications/{id}/letter", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('TEACHER')")
    public Application uploadLetter(Authentication a, @PathVariable UUID id, @RequestParam("file") MultipartFile file) {
        Application x = apps.findById(id).orElseThrow(() -> CurrentUser.notFound("Candidature"));
        if (!CurrentUser.id(a).equals(x.getTeacherId())) throw CurrentUser.forbidden();
        if (file == null || file.isEmpty()) throw CurrentUser.badRequest("Fichier manquant");
        if (file.getSize() > LETTER_MAX_BYTES) throw CurrentUser.badRequest("Fichier trop volumineux (5 Mo maximum)");
        byte[] data;
        try { data = file.getBytes(); } catch (java.io.IOException e) { throw CurrentUser.badRequest("Fichier illisible"); }
        if (data.length < 5 || !new String(data, 0, 5, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-"))
            throw CurrentUser.badRequest("La lettre de motivation doit être un fichier PDF");
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().replaceAll("[\\\\/\\r\\n]", "").trim();
        if (name.isBlank()) name = "lettre-de-motivation.pdf";
        if (!name.toLowerCase(Locale.ROOT).endsWith(".pdf")) name += ".pdf";
        if (name.length() > 200) name = name.substring(name.length() - 200);
        letters.save(new ApplicationLetter(x.getId(), data));
        x.setCoverLetterName(name);
        Application saved = apps.save(x);
        return jobs.findById(saved.getJobId()).map(j -> withNames(saved, j)).orElse(saved);
    }

    /** The PDF cover letter: readable by the teacher who sent it, the school that owns the offer and the admin. */
    @GetMapping("/applications/{id}/letter")
    @PreAuthorize("hasAnyRole('TEACHER','SCHOOL','ADMIN')")
    public ResponseEntity<byte[]> letter(Authentication a, @PathVariable UUID id) {
        Application x = apps.findById(id).orElseThrow(() -> CurrentUser.notFound("Candidature"));
        if (!CurrentUser.id(a).equals(x.getTeacherId())) ownedJob(a, x);
        ApplicationLetter l = letters.findById(id).orElseThrow(() -> CurrentUser.notFound("Lettre de motivation"));
        String name = x.getCoverLetterName() == null ? "lettre-de-motivation.pdf" : x.getCoverLetterName();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline()
                        .filename(name, java.nio.charset.StandardCharsets.UTF_8).build().toString())
                .header("X-Content-Type-Options", "nosniff")
                .cacheControl(CacheControl.noStore())
                .body(l.getData());
    }

    private JobOffer ownedJob(Authentication a, Application x) {
        JobOffer j = jobs.findById(x.getJobId()).orElseThrow(() -> CurrentUser.notFound("Offre"));
        if (!CurrentUser.isAdmin(a) && !CurrentUser.id(a).equals(j.getSchoolId())) throw CurrentUser.forbidden();
        return j;
    }

    private String schoolName(JobOffer j) {
        return schools.findByUserId(j.getSchoolId()).map(SchoolProfile::getName)
                .filter(n -> !n.isBlank()).orElse(names.of(j.getSchoolId()));
    }

    private Application withNames(Application x, JobOffer j) {
        x.setJobTitle(j.getTitle());
        x.setSchoolName(schoolName(j));
        x.setSchoolUserId(j.getSchoolId());
        x.setTeacherName(names.of(x.getTeacherId()));
        return x;
    }

    static final Map<String, String> STATUS_LABELS = Map.of("NEW", "nouvelle", "REVIEWING", "en étude",
            "SHORTLISTED", "présélectionnée", "INTERVIEW", "entretien", "HIRED", "recrutée", "REJECTED", "non retenue");

    /** Mali time, spelled out: digits like 14.12.2026 would be taken for a phone number by the contact filter. */
    private static final java.time.format.DateTimeFormatter WHEN =
            java.time.format.DateTimeFormatter.ofPattern("EEEE d MMMM yyyy 'à' H 'h' mm", Locale.FRENCH);
    private static final java.time.format.DateTimeFormatter DAY =
            java.time.format.DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.FRENCH);
    static final ZoneId MALI = ZoneId.of("Africa/Bamako");

    static String when(Instant at) { return at.atZone(MALI).format(WHEN); }
    static String day(LocalDate d) { return d.format(DAY); }
}

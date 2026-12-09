package com.profa.common;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.stereotype.Service;

import java.util.Properties;

/**
 * Transactional e-mails over SMTP (Brevo, Mailjet, Gmail…). Disabled when MAIL_HOST is empty:
 * the platform keeps working and administrators can hand out reset links themselves.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final JavaMailSenderImpl sender;
    private final String from;

    public MailService(@Value("${app.mail.host:}") String host,
                       @Value("${app.mail.port:587}") int port,
                       @Value("${app.mail.username:}") String username,
                       @Value("${app.mail.password:}") String password,
                       @Value("${app.mail.from:no-reply@profa.ml}") String from) {
        this.from = from;
        if (host == null || host.isBlank()) {
            sender = null;
            log.info("[KALANLINK] E-mails désactivés : MAIL_HOST non configuré.");
            return;
        }
        sender = new JavaMailSenderImpl();
        sender.setHost(host);
        sender.setPort(port);
        sender.setUsername(username);
        sender.setPassword(password);
        sender.setDefaultEncoding("UTF-8");
        Properties p = sender.getJavaMailProperties();
        p.put("mail.smtp.auth", String.valueOf(!username.isBlank()));
        p.put("mail.smtp.starttls.enable", "true");
        p.put("mail.smtp.connectiontimeout", "10000");
        p.put("mail.smtp.timeout", "10000");
    }

    public boolean enabled() {
        return sender != null;
    }

    /** Last failure seen by this instance (shown to admins), cleared by the next successful send. */
    private volatile String lastError;
    private volatile java.time.Instant lastErrorAt;

    public String lastError() { return lastError; }
    public java.time.Instant lastErrorAt() { return lastErrorAt; }

    /** Plain-language reason for the admin screen; the technical message stays in the logs. */
    static String explain(Exception e) {
        String m = String.valueOf(e.getMessage()).toLowerCase(java.util.Locale.ROOT);
        if (m.contains("authentication") || m.contains("535") || m.contains("username and password"))
            return "Le serveur d'e-mail refuse l'identifiant ou le mot de passe (MAIL_USERNAME / MAIL_PASSWORD). Avec Gmail, utilisez un mot de passe d'application.";
        if (m.contains("timed out") || m.contains("timeout") || m.contains("connect"))
            return "Le serveur d'e-mail ne répond pas (MAIL_HOST / MAIL_PORT).";
        if (m.contains("sender") || m.contains("from"))
            return "L'adresse d'expédition est refusée (MAIL_FROM doit être l'adresse du compte).";
        return "L'envoi a échoué : " + e.getMessage();
    }

    /** Sent before the response: on Vercel the container is paused once the response is out, so a background send could be lost.
     *  Returns true only when the server accepted the message. */
    public boolean send(String to, String subject, String text) {
        if (sender == null) return false;
        try {
            SimpleMailMessage m = new SimpleMailMessage();
            m.setFrom(from);
            m.setTo(to);
            m.setSubject(subject);
            m.setText(text);
            sender.send(m);
            lastError = null; lastErrorAt = null;
            return true;
        } catch (Exception e) {
            log.warn("[KALANLINK] Échec d'envoi d'e-mail à {} : {}", to, e.getMessage());
            lastError = explain(e); lastErrorAt = java.time.Instant.now();
            return false;
        }
    }
}

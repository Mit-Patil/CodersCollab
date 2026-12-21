package com.coderscollab.coderscollab_backend.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import jakarta.annotation.PostConstruct;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;

/**
 * All outgoing email goes through deliver().
 * With BREVO_API_KEY set it uses Brevo's HTTPS API (works on hosts that block SMTP ports).
 * Without it, it falls back to the SMTP settings (local development).
 */
@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);
    private static final String BREVO_URL = "https://api.brevo.com/v3/smtp/email";

    private final JavaMailSender mailSender;
    private final RestClient http;

    @Value("${brevo.api-key:}")
    private String brevoApiKey;

    @Value("${mail.from-email:}")
    private String fromEmail;

    @Value("${mail.from-name:CodersCollab}")
    private String fromName;

    public EmailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(10000);
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    /** One line at startup that shows which email route is active (never prints the key). */
    @PostConstruct
    void logSetup() {
        boolean brevo = brevoApiKey != null && !brevoApiKey.isBlank();
        log.info("Email route: {} | sender: [{}] | key length: {}",
            brevo ? "Brevo API" : "SMTP fallback", fromEmail,
            brevoApiKey == null ? 0 : brevoApiKey.length());
    }

    /** The reset flow needs the email, so a failure is reported to the caller. */
    public void sendPasswordResetCode(String toEmail, String code) {
        deliver(toEmail, "Your CodersCollab password reset code",
            "Your password reset code is:\n\n" +
            "    " + code + "\n\n" +
            "This code expires in 15 minutes.\n\n" +
            "If you didn't request this, ignore this email.\n\n" +
            "— CodersCollab");
    }

    /** A welcome email is a nice extra: a failure never blocks registration. */
    public void sendWelcomeEmail(String toEmail, String username) {
        try {
            deliver(toEmail, "Welcome to CodersCollab",
                "Hi @" + username + ",\n\n" +
                "Thank you for joining CodersCollab — a community built for developers " +
                "to share work, collaborate, and grow together.\n\n" +
                "Here's a quick look at what you can do:\n\n" +
                "  • Share code snippets, projects, and ideas with the community\n" +
                "  • Discover and connect with developers working on similar stacks\n" +
                "  • Build out your developer profile and portfolio\n" +
                "  • Message other members directly to collaborate\n\n" +
                "If you have any questions or feedback, feel free to reach out — we're glad to have you here.\n\n" +
                "Best regards,\n" +
                "The CodersCollab Team");
        } catch (Exception e) {
            log.warn("Welcome email to {} was not sent: {}", toEmail, e.getMessage());
        }
    }

    private void deliver(String to, String subject, String text) {
        if (brevoApiKey != null && !brevoApiKey.isBlank()) {
            sendWithBrevo(to, subject, text);
            return;
        }
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setTo(to);
        msg.setSubject(subject);
        msg.setText(text);
        mailSender.send(msg);
    }

    private void sendWithBrevo(String to, String subject, String text) {
        if (fromEmail == null || fromEmail.isBlank()) {
            throw new IllegalStateException("MAIL_FROM is not set (use the sender you verified in Brevo)");
        }
        Map<String, Object> body = Map.of(
            "sender", Map.of("name", fromName, "email", fromEmail),
            "to", List.of(Map.of("email", to)),
            "subject", subject,
            "textContent", text);
        try {
            http.post()
                .uri(BREVO_URL)
                .header("api-key", brevoApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .accept(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .toBodilessEntity();
        } catch (RestClientResponseException e) {
            String reason = e.getResponseBodyAsString();
            if (reason.length() > 160) reason = reason.substring(0, 160);
            log.error("Brevo rejected the email: {} {}", e.getStatusCode(), reason);
            throw new IllegalStateException("Email could not be sent (Brevo " + e.getStatusCode().value() + ": " + reason + ")");
        } catch (RestClientException e) {
            log.error("Could not reach Brevo: {}", e.getMessage());
            throw new IllegalStateException("Email could not be sent (" + e.getMessage() + ")");
        }
    }
}

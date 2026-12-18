/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.service;

import lombok.RequiredArgsConstructor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;
    
    public void sendPasswordResetCode(String toEmail, String code) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setTo(toEmail);
        msg.setSubject("Your CodersCollab password reset code");
        msg.setText(
            "Your password reset code is:\n\n" +
            "    " + code + "\n\n" +
            "This code expires in 15 minutes.\n\n" +
            "If you didn't request this, ignore this email.\n\n" +
            "— CodersCollab"
        );
        mailSender.send(msg);
    }
    
    public void sendWelcomeEmail(String toEmail, String username) {
        SimpleMailMessage msg = new SimpleMailMessage();
        msg.setTo(toEmail);
        msg.setSubject("Welcome to CodersCollab");
        msg.setText(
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
            "The CodersCollab Team"
        );
        try {
            mailSender.send(msg);
        } catch (Exception e) {
            System.err.println("Welcome email not sent: " + e.getMessage());
        }
    }
}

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
        msg.setSubject("Welcome to CodersCollab! 🚀");
        msg.setText(
            "Hey @" + username + ",\n\n" +
            "Welcome to CodersCollab! You're now part of a community of developers.\n\n" +
            "Here's what you can do:\n" +
            "  • Share code posts and get feedback\n" +
            "  • Find developers to collaborate with\n" +
            "  • Build your portfolio\n" +
            "  • Connect via messaging\n\n" +
                    
            "— The CodersCollab Team"
        );
        mailSender.send(msg);
    }
}

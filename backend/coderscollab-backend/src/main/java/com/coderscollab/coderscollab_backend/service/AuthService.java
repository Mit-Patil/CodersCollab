/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.service;

import com.coderscollab.coderscollab_backend.dto.*;
import com.coderscollab.coderscollab_backend.entity.User;
import com.coderscollab.coderscollab_backend.repository.UserRepository;
import com.coderscollab.coderscollab_backend.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import com.coderscollab.coderscollab_backend.entity.UserProfile;
import com.coderscollab.coderscollab_backend.repository.UserProfileRepository;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final UserProfileRepository userProfileRepository;
    private final EmailService emailService;
    private static final DateTimeFormatter BAN_FORMAT = 
                DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm:ss");
            
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            // Check if it's an OAuth account
            User existing = userRepository.findByEmail(request.getEmail()).get();
            if (existing.getOauthProvider() != null) {
                throw new RuntimeException(
                    "This email is linked to a " + existing.getOauthProvider() 
                    + " account. Please sign in with " + existing.getOauthProvider() + ".");
            }
            throw new RuntimeException("Email already in use");
        }
        if (userRepository.existsByUsername(request.getUsername())) {
            throw new RuntimeException("Username already taken");
        }

        User user = User.builder()
                .username(request.getUsername())
                .email(request.getEmail())
                .password(passwordEncoder.encode(request.getPassword()))
                .role("USER")
                .isPrivate(false)
                .build();

        userRepository.save(user);

        UserProfile profile = UserProfile.builder()
                .user(user)
                .availableForCollab(true)
                .build();
        userProfileRepository.save(profile);

                String token = jwtUtil.generateToken(user.getEmail());
                
                emailService.sendWelcomeEmail(user.getEmail(), user.getUsername());
                
                return new AuthResponse(user.getId(), token,
                    user.getUsername(), user.getEmail(), user.getRole());
            }

    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() ->
                        new RuntimeException("Invalid email or password"));

        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new RuntimeException("Invalid email or password");
        }
        
        if (Boolean.TRUE.equals(user.getIsBanned())) {
            if (user.getBannedUntil() == null) {
            throw new RuntimeException("BANNED:permanent:"
                + user.getBanReason()
                + ":userid:" + user.getId());
            } else if (user.getBannedUntil().isAfter(LocalDateTime.now())) {
                throw new RuntimeException("BANNED:temporary:"
                    + user.getBannedUntil().format(BAN_FORMAT)
                    + ":" + user.getBanReason()
                    + ":userid:" + user.getId());
                
            } else {
                user.setIsBanned(false);
                user.setBanReason(null);
                user.setBannedUntil(null);
                userRepository.save(user);
            }
        }

        String token = jwtUtil.generateToken(user.getEmail());
        return new AuthResponse(user.getId(), token,
            user.getUsername(), user.getEmail(), user.getRole());
    }
    
    public AuthResponse completeProfile(String token, String username) {
        // Validate username
        if (username == null || username.trim().length() < 3) {
            throw new RuntimeException("Username must be at least 3 characters");
        }
        String clean = username.trim().toLowerCase()
            .replaceAll("[^a-z0-9_]", "");
        if (clean.isEmpty()) {
            throw new RuntimeException("Username contains invalid characters");
        }

        // Get current user from token
        String email = jwtUtil.extractEmail(token.substring(7));
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));

        // Check if username is taken by someone else
        if (userRepository.existsByUsername(clean)
                && !user.getUsername().equals(clean)) {
            throw new RuntimeException("Username already taken");
        }

        user.setUsername(clean);
        user.setUsernameSet(true);
        userRepository.save(user);

        String newToken = jwtUtil.generateToken(user.getEmail());
        return new AuthResponse(user.getId(), newToken,
            user.getUsername(), user.getEmail(), user.getRole());
    }

    public boolean checkUsername(String username) {
        String clean = username.trim().toLowerCase();
        return !userRepository.existsByUsername(clean);
    }
    
    public void changePassword(String token, String currentPassword,
        String newPassword) {
        String email = jwtUtil.extractEmail(token.substring(7));
        User user = userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));

        if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
            throw new RuntimeException("Current password is incorrect");
        }
        if (newPassword.length() < 6) {
            throw new RuntimeException("Password must be at least 6 characters");
        }

        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
    }
    
    
    public void requestPasswordReset(String email) {
       User user = userRepository.findByEmail(email)
           .orElseThrow(() -> new RuntimeException("No account found with that email"));

       if (user.getOauthProvider() != null) {
           throw new RuntimeException(
               "This account uses " + user.getOauthProvider() +
               " login. Reset your password there.");
       }

       // Generate 6-digit code
       String code = String.format("%06d",
           new java.util.Random().nextInt(999999));

       user.setResetToken(code);
       user.setResetTokenExpiry(LocalDateTime.now().plusMinutes(15));
       userRepository.save(user);

       emailService.sendPasswordResetCode(email, code);
   }

   public void resetPassword(String email, String code, String newPassword) {
       User user = userRepository.findByEmail(email)
           .orElseThrow(() -> new RuntimeException("No account found with that email"));

       if (user.getResetToken() == null || !user.getResetToken().equals(code)) {
           throw new RuntimeException("Invalid code. Please check your email.");
       }

       if (user.getResetTokenExpiry().isBefore(LocalDateTime.now())) {
           throw new RuntimeException("Code has expired. Please request a new one.");
       }

       if (newPassword.length() < 6) {
           throw new RuntimeException("Password must be at least 6 characters");
       }

       user.setPassword(passwordEncoder.encode(newPassword));
       user.setResetToken(null);
       user.setResetTokenExpiry(null);
       userRepository.save(user);
   }
    
}

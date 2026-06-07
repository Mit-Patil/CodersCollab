/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.controller;

import com.coderscollab.coderscollab_backend.dto.*;
import com.coderscollab.coderscollab_backend.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@CrossOrigin(origins = "http://localhost:3000")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<?> register(@Valid @RequestBody RegisterRequest request) {
        try {
            return ResponseEntity.ok(authService.register(request));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request) {
        try {
            return ResponseEntity.ok(authService.login(request));
        } catch (RuntimeException e) {
            return ResponseEntity.status(401)
                .body(java.util.Map.of("message", e.getMessage()));
        }
    }
    
    @PostMapping("/complete-profile")
    public ResponseEntity<?> completeProfile(
            @RequestHeader("Authorization") String token,
            @RequestBody java.util.Map<String, String> body) {
        try {
            return ResponseEntity.ok(
                authService.completeProfile(token, body.get("username")));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(java.util.Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/check-username")
    public ResponseEntity<java.util.Map<String, Boolean>> checkUsername(
            @RequestParam String username) {
        return ResponseEntity.ok(java.util.Map.of(
            "available", authService.checkUsername(username)));
    }
    
    @PostMapping("/change-password")
    public ResponseEntity<?> changePassword(
            @RequestHeader("Authorization") String token,
            @RequestBody java.util.Map<String, String> body) {
        try {
            authService.changePassword(token,
                body.get("currentPassword"), body.get("newPassword"));
            return ResponseEntity.ok(
                java.util.Map.of("message", "Password updated"));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(java.util.Map.of("message", e.getMessage()));
        }
    }
    
    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(
            @RequestBody java.util.Map<String, String> body) {
        try {
            authService.requestPasswordReset(body.get("email"));
            return ResponseEntity.ok(
                java.util.Map.of("message",
                    "Password reset email sent. Check your inbox."));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(java.util.Map.of("message", e.getMessage()));
        }
    }

        @PostMapping("/reset-password")
       public ResponseEntity<?> resetPassword(
               @RequestBody java.util.Map<String, String> body) {
           try {
               authService.resetPassword(
                   body.get("email"),
                   body.get("code"),
                   body.get("newPassword")
               );
               return ResponseEntity.ok(
                   java.util.Map.of("message", "Password reset successfully"));
           } catch (RuntimeException e) {
               return ResponseEntity.badRequest()
                   .body(java.util.Map.of("message", e.getMessage()));
           }
       }
    
}

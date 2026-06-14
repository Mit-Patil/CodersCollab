/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.controller;

import com.coderscollab.coderscollab_backend.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
public class ReportController {

    private final AdminService adminService;

    @PostMapping
    public ResponseEntity<?> submitReport(
            @RequestHeader("Authorization") String token,
            @RequestBody Map<String, Object> body) {
        try {
            Long reportedUserId = body.get("reportedUserId") != null
                ? Long.valueOf(body.get("reportedUserId").toString())
                : null;
            Long reportedPostId = body.get("reportedPostId") != null
                ? Long.valueOf(body.get("reportedPostId").toString())
                : null;
            Long reportedCommentId = body.get("reportedCommentId") != null
                ? Long.valueOf(body.get("reportedCommentId").toString())
                : null;
            Long reportedGroupId = body.get("reportedGroupId") != null
                ? Long.valueOf(body.get("reportedGroupId").toString())
                : null;
            return ResponseEntity.ok(
                adminService.submitReport(token,
                    reportedUserId, reportedPostId,
                    reportedCommentId, reportedGroupId,
                    (String) body.get("reason"),
                    (String) body.get("description")));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/appeal")
    public ResponseEntity<?> submitAppeal(
            @RequestBody Map<String, Object> body) {
        try {
            String email = (String) body.get("email");
            Long userId = body.get("userId") != null
                ? Long.valueOf(body.get("userId").toString()) : null;
            String description = (String) body.get("description");
            boolean submitted = adminService.submitBanAppeal(email, userId, description);
            if (submitted) {
                return ResponseEntity.ok(
                    Map.of("message", "Appeal submitted successfully", "alreadyPending", false));
            } else {
                return ResponseEntity.ok(
                    Map.of("message", "You already have a pending appeal. Please wait for admin review.",
                        "alreadyPending", true));
            }
        } catch (RuntimeException e) {
            return ResponseEntity.ok(
                Map.of("message", "Appeal submitted successfully", "alreadyPending", false));
        }
    }
}
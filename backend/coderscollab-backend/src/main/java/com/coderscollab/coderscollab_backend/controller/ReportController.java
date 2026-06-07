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

    // Appeal endpoint — no auth needed (banned users)
    @PostMapping("/appeal")
    public ResponseEntity<?> submitAppeal(
            @RequestBody Map<String, String> body) {
        try {
            String email = body.get("email");
            String description = body.get("description");
            adminService.submitBanAppeal(email, description);
            return ResponseEntity.ok(
                Map.of("message", "Appeal submitted successfully"));
        } catch (RuntimeException e) {
            // Still return 200 so banned user doesn't get confused
            return ResponseEntity.ok(
                Map.of("message", "Appeal submitted successfully"));
        }
    }
}
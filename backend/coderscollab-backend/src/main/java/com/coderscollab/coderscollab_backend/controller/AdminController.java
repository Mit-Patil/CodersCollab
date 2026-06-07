/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.controller;

import com.coderscollab.coderscollab_backend.entity.*;
import com.coderscollab.coderscollab_backend.service.AdminService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    // ── Dashboard ──────────────────────────────────────
    @GetMapping("/stats")
    public ResponseEntity<?> getDashboardStats(
            @RequestHeader("Authorization") String token) {
        try {
            return ResponseEntity.ok(
                adminService.getDashboardStats(token));
            } catch (Exception e) {
                e.printStackTrace(); // ← see full error in NetBeans console
                return ResponseEntity.badRequest()
                    .body(Map.of("message", e.getMessage()));
            }
    }

    // ── Users ──────────────────────────────────────────
    @GetMapping("/users")
    public ResponseEntity<?> getUsers(
            @RequestHeader("Authorization") String token,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page) {
        try {
            return ResponseEntity.ok(
                adminService.getAllUsers(token, search, page));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/users/{userId}/ban")
    public ResponseEntity<?> banUser(
            @RequestHeader("Authorization") String token,
            @PathVariable Long userId,
            @RequestBody Map<String, Object> body) {
        try {
            String reason = (String) body.get("reason");
            String until = (String) body.get("bannedUntil");
            LocalDateTime bannedUntil = until != null
                ? LocalDateTime.parse(until) : null;
            return ResponseEntity.ok(
                adminService.banUser(
                    token, userId, reason, bannedUntil));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/users/{userId}/unban")
    public ResponseEntity<?> unbanUser(
            @RequestHeader("Authorization") String token,
            @PathVariable Long userId) {
        try {
            return ResponseEntity.ok(
                adminService.unbanUser(token, userId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/users/{userId}/verify")
    public ResponseEntity<?> toggleVerified(
            @RequestHeader("Authorization") String token,
            @PathVariable Long userId) {
        try {
            return ResponseEntity.ok(
                adminService.toggleVerified(token, userId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/users/{userId}")
    public ResponseEntity<?> deleteUser(
            @RequestHeader("Authorization") String token,
            @PathVariable Long userId) {
        try {
            adminService.deleteUser(token, userId);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    // ── Posts ──────────────────────────────────────────
    @GetMapping("/posts")
    public ResponseEntity<?> getPosts(
            @RequestHeader("Authorization") String token,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String filter,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String stack,
            @RequestParam(defaultValue = "0") int page) {
        try {
            return ResponseEntity.ok(
                adminService.getAllPosts(
                    token, search, filter, type, stack, page));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/posts/{postId}/pin")
    public ResponseEntity<?> togglePin(
            @RequestHeader("Authorization") String token,
            @PathVariable Long postId) {
        try {
            return ResponseEntity.ok(
                adminService.togglePinPost(token, postId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/posts/{postId}/feature")
    public ResponseEntity<?> toggleFeature(
            @RequestHeader("Authorization") String token,
            @PathVariable Long postId) {
        try {
            return ResponseEntity.ok(
                adminService.toggleFeaturePost(
                    token, postId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/posts/{postId}")
    public ResponseEntity<?> deletePost(
            @RequestHeader("Authorization") String token,
            @PathVariable Long postId) {
        try {
            adminService.deletePost(token, postId);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    // ── Comments ───────────────────────────────────────
    @GetMapping("/comments")
    public ResponseEntity<?> getComments(
            @RequestHeader("Authorization") String token,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page) {
        try {
            return ResponseEntity.ok(
                adminService.getAllComments(
                    token, search, page));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    // ADD this endpoint:
    @GetMapping("/comments/{commentId}/post")
    public ResponseEntity<?> getCommentPost(
            @RequestHeader("Authorization") String token,
            @PathVariable Long commentId) {
        try {
            return ResponseEntity.ok(
                adminService.getCommentPost(token, commentId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }
    
    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<?> deleteComment(
            @RequestHeader("Authorization") String token,
            @PathVariable Long commentId) {
        try {
            adminService.deleteComment(token, commentId);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    // ── Groups ─────────────────────────────────────────
    @GetMapping("/groups")
    public ResponseEntity<?> getGroups(
            @RequestHeader("Authorization") String token,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "0") int page) {
        try {
            return ResponseEntity.ok(
                adminService.getAllGroups(
                    token, search, page));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }
    
    @GetMapping("/groups/{groupId}/preview")
    public ResponseEntity<?> previewGroup(
            @RequestHeader("Authorization") String token,
            @PathVariable Long groupId) {
        try {
            return ResponseEntity.ok(
                adminService.getGroupPreview(token, groupId));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @DeleteMapping("/groups/{groupId}")
    public ResponseEntity<?> deleteGroup(
            @RequestHeader("Authorization") String token,
            @PathVariable Long groupId) {
        try {
            adminService.deleteGroup(token, groupId);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    // ── Reports ────────────────────────────────────────
    @PostMapping("/reports")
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
            Long reportedCommentId =
                body.get("reportedCommentId") != null
                ? Long.valueOf(
                    body.get("reportedCommentId").toString())
                : null;
            Long reportedGroupId =
                body.get("reportedGroupId") != null
                ? Long.valueOf(
                    body.get("reportedGroupId").toString())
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

    @GetMapping("/reports")
    public ResponseEntity<?> getReports(
            @RequestHeader("Authorization") String token,
            @RequestParam(required = false) String status) {
        try {
            return ResponseEntity.ok(
                adminService.getReports(token, status));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @PostMapping("/reports/{reportId}/resolve")
    public ResponseEntity<?> resolveReport(
            @RequestHeader("Authorization") String token,
            @PathVariable Long reportId,
            @RequestBody Map<String, String> body) {
        try {
            return ResponseEntity.ok(
                adminService.resolveReport(token, reportId,
                    body.get("action"),
                    body.get("adminNote")));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    // ── Announcements ──────────────────────────────────
    @PostMapping("/announcements")
    public ResponseEntity<?> sendAnnouncement(
            @RequestHeader("Authorization") String token,
            @RequestBody Map<String, String> body) {
        try {
            return ResponseEntity.ok(
                adminService.sendAnnouncement(token,
                    body.get("title"),
                    body.get("content")));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }

    @GetMapping("/announcements")
    public ResponseEntity<?> getAnnouncements(
            @RequestHeader("Authorization") String token) {
        try {
            return ResponseEntity.ok(
                adminService.getAnnouncements(token));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest()
                .body(Map.of("message", e.getMessage()));
        }
    }
    
    @PutMapping("/announcements/{id}")
    public ResponseEntity<?> editAnnouncement(
            @RequestHeader("Authorization") String token,
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(
            adminService.editAnnouncement(token, id,
                body.get("title"), body.get("content")));
    }

    @DeleteMapping("/announcements/{id}")
    public ResponseEntity<?> deleteAnnouncement(
            @RequestHeader("Authorization") String token,
            @PathVariable Long id) {
        adminService.deleteAnnouncement(token, id);
        return ResponseEntity.ok().build();
    }
}

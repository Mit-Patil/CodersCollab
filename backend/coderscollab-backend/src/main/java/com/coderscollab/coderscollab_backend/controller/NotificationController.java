/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.controller;

import com.coderscollab.coderscollab_backend.dto.NotificationResponse;
import com.coderscollab.coderscollab_backend.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@CrossOrigin(origins = "http://localhost:3000")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    // GET /api/notifications — all notifications for logged-in user
    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getAll(
            @RequestHeader("Authorization") String token) {
        return ResponseEntity.ok(
            notificationService.getMyNotifications(token));
    }

    // GET /api/notifications/unread-count
    @GetMapping("/unread-count")
    public ResponseEntity<Map<String, Long>> getUnreadCount(
            @RequestHeader("Authorization") String token) {
        return ResponseEntity.ok(Map.of("count",
            notificationService.getUnreadCount(token)));
    }

    // PUT /api/notifications/{id}/read — mark one as read
    @PutMapping("/{id}/read")
    public ResponseEntity<Void> markRead(
            @RequestHeader("Authorization") String token,
            @PathVariable Long id) {
        notificationService.markRead(token, id);
        return ResponseEntity.ok().build();
    }

    // PUT /api/notifications/read-all — mark all as read
    @PutMapping("/read-all")
    public ResponseEntity<Void> markAllRead(
            @RequestHeader("Authorization") String token) {
        notificationService.markAllRead(token);
        return ResponseEntity.ok().build();
    }
}

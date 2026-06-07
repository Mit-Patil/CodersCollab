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
import com.coderscollab.coderscollab_backend.service.PortfolioService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/portfolio")
@CrossOrigin(origins = "http://localhost:3000")
@RequiredArgsConstructor
public class PortfolioController {

    private final PortfolioService portfolioService;

    // ── Owner endpoints (require auth) ────────────────────

    // GET /api/portfolio/my — get all own projects
    @GetMapping("/my")
    public ResponseEntity<List<PortfolioProjectResponse>> getMyProjects(
            @RequestHeader("Authorization") String token) {
        return ResponseEntity.ok(portfolioService.getMyProjects(token));
    }

    // POST /api/portfolio — create a new project
    @PostMapping
    public ResponseEntity<PortfolioProjectResponse> create(
            @RequestHeader("Authorization") String token,
            @RequestBody PortfolioProjectRequest request) {
        return ResponseEntity.ok(
                portfolioService.createProject(token, request));
    }

    // PUT /api/portfolio/{id} — update a project
    @PutMapping("/{id}")
    public ResponseEntity<PortfolioProjectResponse> update(
            @RequestHeader("Authorization") String token,
            @PathVariable Long id,
            @RequestBody PortfolioProjectRequest request) {
        return ResponseEntity.ok(
                portfolioService.updateProject(token, id, request));
    }

    // DELETE /api/portfolio/{id} — delete a project
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(
            @RequestHeader("Authorization") String token,
            @PathVariable Long id) {
        portfolioService.deleteProject(token, id);
        return ResponseEntity.ok().build();
    }

    // PATCH /api/portfolio/{id}/publish — toggle published
    @PatchMapping("/{id}/publish")
    public ResponseEntity<PortfolioProjectResponse> togglePublish(
            @RequestHeader("Authorization") String token,
            @PathVariable Long id) {
        return ResponseEntity.ok(
                portfolioService.togglePublish(token, id));
    }

    // ── Public endpoint (no auth needed) ──────────────────

    // GET /api/portfolio/user/{username} — public portfolio
    @GetMapping("/user/{username}")
    public ResponseEntity<List<PortfolioProjectResponse>> getPublic(
            @PathVariable String username) {
        return ResponseEntity.ok(
                portfolioService.getPublicProjects(username));
    }
}

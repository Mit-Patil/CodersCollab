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
import com.coderscollab.coderscollab_backend.entity.*;
import com.coderscollab.coderscollab_backend.repository.*;
import com.coderscollab.coderscollab_backend.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PortfolioService {

    private final PortfolioProjectRepository portfolioRepo;
    private final UserRepository userRepository;
    private final JwtUtil jwtUtil;

    // ── Auth helper ───────────────────────────────────────

    private User getUserFromToken(String token) {
        String email = jwtUtil.extractEmail(token.substring(7));
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new RuntimeException("User not found"));
    }

    // ── Owner: get all own projects (including unpublished) ─

    public List<PortfolioProjectResponse> getMyProjects(String token) {
        User user = getUserFromToken(token);
        return portfolioRepo
                .findByUserIdOrderByDisplayOrderAsc(user.getId())
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    // ── Public: get published projects by username ─────────

    public List<PortfolioProjectResponse> getPublicProjects(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("User not found"));
        return portfolioRepo
                .findByUserIdAndPublishedTrueOrderByDisplayOrderAsc(user.getId())
                .stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    // ── Create ─────────────────────────────────────────────

    public PortfolioProjectResponse createProject(
            String token, PortfolioProjectRequest req) {
        User user = getUserFromToken(token);

        PortfolioProject project = PortfolioProject.builder()
                .user(user)
                .title(req.getTitle())
                .description(req.getDescription())
                .techStack(req.getTechStack())
                .githubUrl(req.getGithubUrl())
                .liveUrl(req.getLiveUrl())
                .demoHtml(req.getDemoHtml())
                .demoCss(req.getDemoCss())
                .demoJs(req.getDemoJs())
                .language(req.getLanguage())
                .displayOrder(req.getDisplayOrder())
                .published(req.isPublished())
                .build();

        return toResponse(portfolioRepo.save(project));
    }

    // ── Update ─────────────────────────────────────────────

    public PortfolioProjectResponse updateProject(
            String token, Long projectId, PortfolioProjectRequest req) {
        User user = getUserFromToken(token);

        PortfolioProject project = portfolioRepo
                .findByIdAndUserId(projectId, user.getId())
                .orElseThrow(() ->
                        new RuntimeException("Project not found or not yours"));

        project.setTitle(req.getTitle());
        project.setDescription(req.getDescription());
        project.setTechStack(req.getTechStack());
        project.setGithubUrl(req.getGithubUrl());
        project.setLiveUrl(req.getLiveUrl());
        project.setDemoHtml(req.getDemoHtml());
        project.setDemoCss(req.getDemoCss());
        project.setDemoJs(req.getDemoJs());
        project.setLanguage(req.getLanguage());
        project.setDisplayOrder(req.getDisplayOrder());
        project.setPublished(req.isPublished());
        project.setUpdatedAt(LocalDateTime.now());

        return toResponse(portfolioRepo.save(project));
    }

    // ── Delete ─────────────────────────────────────────────

    public void deleteProject(String token, Long projectId) {
        User user = getUserFromToken(token);
        PortfolioProject project = portfolioRepo
                .findByIdAndUserId(projectId, user.getId())
                .orElseThrow(() ->
                        new RuntimeException("Project not found or not yours"));
        portfolioRepo.delete(project);
    }

    // ── Toggle publish ─────────────────────────────────────

    public PortfolioProjectResponse togglePublish(
            String token, Long projectId) {
        User user = getUserFromToken(token);
        PortfolioProject project = portfolioRepo
                .findByIdAndUserId(projectId, user.getId())
                .orElseThrow(() ->
                        new RuntimeException("Project not found or not yours"));
        project.setPublished(!project.isPublished());
        project.setUpdatedAt(LocalDateTime.now());
        return toResponse(portfolioRepo.save(project));
    }

    // ── Mapper ─────────────────────────────────────────────

    private PortfolioProjectResponse toResponse(PortfolioProject p) {
        return PortfolioProjectResponse.builder()
                .id(p.getId())
                .userId(p.getUser().getId())
                .username(p.getUser().getUsername())
                .title(p.getTitle())
                .description(p.getDescription())
                .techStack(p.getTechStack())
                .githubUrl(p.getGithubUrl())
                .liveUrl(p.getLiveUrl())
                .demoHtml(p.getDemoHtml())
                .demoCss(p.getDemoCss())
                .demoJs(p.getDemoJs())
                .language(p.getLanguage())
                .displayOrder(p.getDisplayOrder())
                .published(p.isPublished())
                .createdAt(p.getCreatedAt())
                .updatedAt(p.getUpdatedAt())
                .build();
    }
}
/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */

package com.coderscollab.coderscollab_backend.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "portfolio_projects")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PortfolioProject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    // e.g. "React,Spring Boot,PostgreSQL"
    private String techStack;

    private String githubUrl;
    private String liveUrl;

    // Live demo code (stored as raw strings)
    @Column(columnDefinition = "TEXT")
    private String demoHtml;

    @Column(columnDefinition = "TEXT")
    private String demoCss;

    @Column(columnDefinition = "TEXT")
    private String demoJs;

    // "html" | "react" | "vue" | "p5" | "threejs" | "python" | "sql"
    private String language;

    // Controls order on portfolio page (0 = top)
    @Column(name = "display_order")
    private int displayOrder;

    // Only published projects are visible to others
    @Builder.Default
    private boolean published = false;

    @Column(name = "created_at")
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();
}

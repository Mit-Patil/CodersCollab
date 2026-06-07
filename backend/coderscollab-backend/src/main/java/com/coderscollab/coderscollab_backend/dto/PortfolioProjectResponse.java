/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.dto;
 
import lombok.*;
import java.time.LocalDateTime;
 
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PortfolioProjectResponse {
 
    private Long id;
    private Long userId;
    private String username;
    private String title;
    private String description;
    private String techStack;
    private String githubUrl;
    private String liveUrl;
    private String demoHtml;
    private String demoCss;
    private String demoJs;
    private String language;
    private int displayOrder;
    private boolean published;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
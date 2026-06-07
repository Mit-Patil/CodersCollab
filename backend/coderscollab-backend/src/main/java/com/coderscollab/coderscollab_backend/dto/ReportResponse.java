/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.dto;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Builder
public class ReportResponse {
    private Long id;
    private String reason;
    private String description;
    private String status;
    private String adminNote;
    private LocalDateTime createdAt;

    // Reporter
    private Long reporterId;
    private String reporterUsername;

    // Target info
    private String reportedUser;
    private Long reportedPostId;
    private Long reportedCommentId;
    private Long reportedGroupId;
    
    private Long reportedUserId;
}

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
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class NotificationResponse {
    private Long id;
    private String type;      // LIKE | COMMENT | FOLLOW
    private String message;   // "liked your post"
    private Boolean read;
    private LocalDateTime createdAt;

    // Actor (person who triggered it)
    private Long actorId;
    private String actorUsername;
    private String actorFullName;
    private String actorProfilePicture;

    // Optional post reference
    private Long postId;
    private String postPreview; 
    private Long announcementId;
    private boolean actorIsVerified;    
}

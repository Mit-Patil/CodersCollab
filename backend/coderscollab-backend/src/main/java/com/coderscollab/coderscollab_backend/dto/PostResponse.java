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
import java.util.List;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class PostResponse {

    private Long id;
    private String content;
    private String postType;
    private String language;
    private String visibility;
    private Integer likesCount;
    private Integer commentsCount;
    private LocalDateTime createdAt;
    private Boolean isVerified;
    private Boolean isPinned;
    private Boolean isEdited;


    private Long userId;
    private String username;
    private String fullName;
    private String profilePictureUrl;
    private List<String> imageUrls;
    private List<Long> imageIds;
}

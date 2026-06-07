/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.dto;

import lombok.Data;

@Data
public class ReportRequest {
    private String reason;
    private String description;
    private Long reportedUserId;
    private Long reportedPostId;
    private Long reportedCommentId;
    private Long reportedGroupId;
}

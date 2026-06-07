/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.repository;

import com.coderscollab.coderscollab_backend.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

public interface ReportRepository
        extends JpaRepository<Report, Long> {

    List<Report> findByStatusOrderByCreatedAtDesc(String status);

    List<Report> findAllByOrderByCreatedAtDesc();

    boolean existsByReporterIdAndReportedPostId(
            Long reporterId, Long postId);

    boolean existsByReporterIdAndReportedUserId(
            Long reporterId, Long userId);

    boolean existsByReporterIdAndReportedCommentId(
            Long reporterId, Long commentId);

    boolean existsByReporterIdAndReportedGroupId(
            Long reporterId, Long groupId);

    long countByStatus(String status);
    
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Report r SET r.reportedPost = null WHERE r.reportedPost.id = :postId")
    void clearPostRef(@Param("postId") Long postId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Report r SET r.reportedComment = null WHERE r.reportedComment.id = :commentId")
    void clearCommentRef(@Param("commentId") Long commentId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Report r SET r.reportedUser = null WHERE r.reportedUser.id = :userId")
    void clearUserRef(@Param("userId") Long userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Transactional
    @Query("UPDATE Report r SET r.reportedGroup = null WHERE r.reportedGroup.id = :groupId")
    void clearGroupRef(@Param("groupId") Long groupId);

    @Modifying
    @Transactional
    void deleteByReporterId(Long reporterId);
    
    boolean existsByReporterIdAndReportedPostIdAndStatus(
        Long reporterId, Long postId, String status);
    boolean existsByReporterIdAndReportedUserIdAndStatus(
        Long reporterId, Long userId, String status);
    boolean existsByReporterIdAndReportedCommentIdAndStatus(
        Long reporterId, Long commentId, String status);
    boolean existsByReporterIdAndReportedGroupIdAndStatus(
        Long reporterId, Long groupId, String status);
    
    
    List<Report> findByReportedGroupIdAndStatus(Long groupId, String status);
    List<Report> findByReportedPostIdAndStatus(Long postId, String status);
    List<Report> findByReportedUserIdAndStatus(Long userId, String status);
    List<Report> findByReportedCommentIdAndStatus(Long commentId, String status);

}
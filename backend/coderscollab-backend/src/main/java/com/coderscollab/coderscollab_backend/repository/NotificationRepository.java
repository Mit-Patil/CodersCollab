/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.repository;

import com.coderscollab.coderscollab_backend.entity.Notification;
import com.coderscollab.coderscollab_backend.entity.Post;
import com.coderscollab.coderscollab_backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository
        extends JpaRepository<Notification, Long> {

    @Query("SELECT n FROM Notification n WHERE n.recipient = :recipient ORDER BY n.createdAt DESC")
    List<Notification> findAllByRecipientNewest(@Param("recipient") User recipient);    
    
    long countByRecipientAndReadFalse(User recipient);

    @Modifying
    @Transactional
    @Query("UPDATE Notification n SET n.read = true WHERE n.recipient = :recipient")
    void markAllReadByRecipient(User recipient);

    // Prevent duplicate notifications
    // e.g. same person liking the same post twice
    boolean existsByRecipientAndActorAndTypeAndPost(
            User recipient, User actor, String type,
            com.coderscollab.coderscollab_backend.entity.Post post);

    boolean existsByRecipientAndActorAndType(
            User recipient, User actor, String type);
    
    @Modifying
    @Transactional
    void deleteByAnnouncementId(Long announcementId);

    List<Notification> findByAnnouncementId(Long announcementId);
    void deleteByTypeAndMessage(String type, String message);
    
    @Modifying
    @Transactional
    @Query("DELETE FROM Notification n WHERE n.type = 'ANNOUNCEMENT' AND n.message LIKE :pattern")
    void deleteByAnnouncementMessage(@Param("pattern") String pattern);
    
    @Modifying
    @Transactional
    @Query("DELETE FROM Notification n WHERE n.post.id = :postId")
    void deleteByPostId(@Param("postId") Long postId);


    @Modifying
    @Transactional
    @Query("DELETE FROM Notification n WHERE n.actor.id = :actorId")
    void deleteByActorId(@Param("actorId") Long actorId);

    @Modifying
    @Transactional
    @Query("DELETE FROM Notification n WHERE n.recipient.id = :recipientId")
    void deleteByRecipientId(@Param("recipientId") Long recipientId);

    @Modifying
    @Transactional
    @Query("UPDATE Notification n SET n.message = :newMessage " +
        "WHERE n.message = :oldMessage AND n.type = 'ANNOUNCEMENT'")
    void updateAnnouncementMessage(
        @Param("oldMessage") String oldMessage,
        @Param("newMessage") String newMessage);
    
    @Modifying
    @Transactional
    void deleteByRecipientAndActorAndTypeAndPost(
        User recipient, User actor, String type, Post post);
    
    @Modifying
    @Transactional
    void deleteByRecipientAndActorAndType(
        User recipient, User actor, String type);
}

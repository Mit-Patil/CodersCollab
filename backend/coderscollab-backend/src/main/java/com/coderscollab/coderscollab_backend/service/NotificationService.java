/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.service;

import com.coderscollab.coderscollab_backend.dto.NotificationResponse;
import com.coderscollab.coderscollab_backend.entity.*;
import com.coderscollab.coderscollab_backend.repository.*;
import com.coderscollab.coderscollab_backend.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.messaging.simp.SimpMessagingTemplate;


@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    // FIX: need UserProfileRepository to get profile picture + fullName
    // because User entity doesn't have getProfile() directly
    private final UserProfileRepository userProfileRepository;
    private final JwtUtil jwtUtil;private final SimpMessagingTemplate messagingTemplate;

    

    @Transactional
    public void createLikeNotification(User actor, Post post) {
        if (actor.getId().equals(post.getUser().getId())) return;
        if (notificationRepository.existsByRecipientAndActorAndTypeAndPost(
                post.getUser(), actor, "LIKE", post)) return;

        Notification saved = notificationRepository.save(Notification.builder()
            .recipient(post.getUser())
            .actor(actor)
            .type("LIKE")
            .message("liked your post")
            .post(post)
            .build());

        messagingTemplate.convertAndSend(
            "/topic/user/" + post.getUser().getId() + "/notifications",
            toResponse(saved));
    }

    @Transactional
    public void createCommentNotification(User actor, Post post, String commentPreview) {
        if (actor.getId().equals(post.getUser().getId())) return;

        Notification saved = notificationRepository.save(Notification.builder()
            .recipient(post.getUser())
            .actor(actor)
            .type("COMMENT")
            .message("commented: \"" +
                commentPreview.substring(0, Math.min(commentPreview.length(), 50)) + "\"")
            .post(post)
            .build());

        messagingTemplate.convertAndSend(
            "/topic/user/" + post.getUser().getId() + "/notifications",
            toResponse(saved));
    }

    @Transactional
    public void createFollowNotification(User actor,
            User recipient) {
        if (actor.getId().equals(recipient.getId())) return;

        // Delete old follow notification first (handles re-follow)
        notificationRepository
            .deleteByRecipientAndActorAndType(
                recipient, actor, "FOLLOW");

        Notification saved = notificationRepository.save(
            Notification.builder()
                .recipient(recipient)
                .actor(actor)
                .type("FOLLOW")
                .message("started following you")
                .build());

        messagingTemplate.convertAndSend(
            "/topic/user/" + recipient.getId() + "/notifications",
            toResponse(saved));
    }

    @Transactional
    public void deleteFollowNotification(User actor, User recipient) {
        notificationRepository.deleteByRecipientAndActorAndType(
            recipient, actor, "FOLLOW");
    }
    
    public List<NotificationResponse> getMyNotifications(String token) {
        User user = getUserFromToken(token);
        return notificationRepository
            .findAllByRecipientNewest(user)
            .stream()
            .map(this::toResponse)
            .collect(Collectors.toList());
    }

    public long getUnreadCount(String token) {
        User user = getUserFromToken(token);
        return notificationRepository.countByRecipientAndReadFalse(user);
    }

    @Transactional
    public void markRead(String token, Long notifId) {
        User user = getUserFromToken(token);
        notificationRepository.findById(notifId).ifPresent(n -> {
            if (n.getRecipient().getId().equals(user.getId())) {
                n.setRead(true);
                notificationRepository.save(n);
            }
        });
    }

    @Transactional
    public void markAllRead(String token) {
        User user = getUserFromToken(token);
        notificationRepository.markAllReadByRecipient(user);
    }

    private User getUserFromToken(String token) {
        String cleaned = token.startsWith("Bearer ")
            ? token.substring(7) : token;
        String email = jwtUtil.extractEmail(cleaned);
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));
    }
    
    @Transactional
    public void createReplyNotification(User actor,
            Comment parentComment, String replyPreview) {
        // Don't notify yourself
        if (actor.getId().equals(
                parentComment.getUser().getId())) return;
        // Prevent duplicate
        if (notificationRepository
                .existsByRecipientAndActorAndTypeAndPost(
                    parentComment.getUser(), actor,
                    "COMMENT", parentComment.getPost())) return;

        Notification saved = notificationRepository.save(
            Notification.builder()
                .recipient(parentComment.getUser())
                .actor(actor)
                .type("COMMENT")
                .message("replied to your comment: \""
                    + replyPreview.substring(0,
                        Math.min(replyPreview.length(), 50))
                    + "\"")
                .post(parentComment.getPost())
                .build());

        messagingTemplate.convertAndSend(
            "/topic/user/" + parentComment.getUser().getId()
                + "/notifications",
            toResponse(saved));
    }

    @Transactional
    public void deleteLikeNotification(User actor, Post post) {
        notificationRepository
            .deleteByRecipientAndActorAndTypeAndPost(
                post.getUser(), actor, "LIKE", post);
    }
    
    
    public NotificationResponse toPublicResponse(Notification n) {
        return toResponse(n);
    }

    private NotificationResponse toResponse(Notification n) {
        // FIX: User has no getProfile() — fetch UserProfile separately
        UserProfile actorProfile = n.getActor() != null
            ? userProfileRepository
                .findByUserId(n.getActor().getId())
                .orElse(new UserProfile())
            : new UserProfile();

        String pic      = actorProfile.getProfilePictureUrl();
        String fullName = actorProfile.getFullName();

        return NotificationResponse.builder()
            .id(n.getId())
            .type(n.getType())
            .message(n.getMessage())
            .read(n.getRead())
            .createdAt(n.getCreatedAt())
            .actorId(n.getActor() != null ? n.getActor().getId() : null)
            .actorUsername(n.getActor() != null 
                ? n.getActor().getUsername() : "System")
            .actorFullName(fullName)
            .actorProfilePicture(pic)
            .actorIsVerified(actorProfile.getIsVerified() != null
                && actorProfile.getIsVerified())
            .postId(n.getPost() != null ? n.getPost().getId() : null)
            .postPreview(n.getPost() != null
                ? n.getPost().getContent().substring(0,
                    Math.min(n.getPost().getContent().length(), 60))
                : null)
            .announcementId(n.getAnnouncementId())
            .build();
    }
}
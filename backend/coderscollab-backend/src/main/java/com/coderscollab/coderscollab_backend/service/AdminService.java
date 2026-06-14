///*
// * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
// * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
// */
//
///**
// *
// * @author Mit
// */
package com.coderscollab.coderscollab_backend.service;

import com.coderscollab.coderscollab_backend.entity.*;
import com.coderscollab.coderscollab_backend.repository.*;
import com.coderscollab.coderscollab_backend.security.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final PostRepository postRepository;
    private final CommentRepository commentRepository;
    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final GroupMessageRepository groupMessageRepository;
    private final MessageRepository messageRepository;
    private final ReportRepository reportRepository;    
    private final LikeRepository likeRepository;
    private final AnnouncementRepository announcementRepository;
    private final NotificationRepository notificationRepository;
    private final JwtUtil jwtUtil;
    private final SimpMessagingTemplate messagingTemplate;
    private final FollowerRepository followerRepository;
    private final CommentLikeRepository commentLikeRepository;
    private final PostImageRepository postImageRepository;
    private final ConversationRepository conversationRepository;
    private final NotificationService notificationService;

    
    // ── Auth guard ─────────────────────────────────────
    private User getAdminFromToken(String token) {
        String email = jwtUtil.extractEmail(
            token.replace("Bearer ", ""));
        User user = userRepository.findByEmail(email)
            .orElseThrow(() ->
                new RuntimeException("User not found"));
        if (!"ADMIN".equals(user.getRole())) {
            throw new RuntimeException("Access denied");
        }
        return user;
    }

    private User getUserFromToken(String token) {
        String cleaned = token.startsWith("Bearer ")
            ? token.substring(7) : token;
        String email = jwtUtil.extractEmail(cleaned);
        return userRepository.findByEmail(email)
            .orElseThrow(() ->
                new RuntimeException("User not found"));
    }

    // ══════════════════════════════════════════════════
    // ── DASHBOARD STATS ───────────────────────────────
    // ══════════════════════════════════════════════════

    public Map<String, Object> getDashboardStats(String token) {
    getAdminFromToken(token);
        Map<String, Object> stats = new HashMap<>();

        // Counts
        stats.put("totalUsers",
            userRepository.count());
        stats.put("totalPosts",
            postRepository.count());
        stats.put("totalGroups",
            groupRepository.count());
        stats.put("totalMessages",
            messageRepository.count());
        stats.put("totalGroupMessages",
            groupMessageRepository.count());
        stats.put("pendingReports",
            reportRepository.countByStatus("PENDING"));
        stats.put("bannedUsers",
            userRepository.countByIsBannedTrue());

        // Recent signups (last 7 days) for chart
        stats.put("recentSignups",
            userRepository.countUsersCreatedAfter(
                LocalDateTime.now().minusDays(7)));

        // Recent posts (last 7 days)
        stats.put("recentPosts",
            postRepository.countPostsCreatedAfter(
                LocalDateTime.now().minusDays(7)));

        // Daily signups for chart (last 14 days)
        stats.put("dailySignups",
            userRepository.getDailySignups(
                LocalDateTime.now().minusDays(14)));

        // Daily posts for chart (last 14 days)
        stats.put("dailyPosts",
            postRepository.getDailyPosts(
                LocalDateTime.now().minusDays(14)));

        // Popular posts (top 5 by likes)
        stats.put("popularPosts",
            postRepository.findTopByLikes(5));

        // Most active users (top 5 by post count)
        stats.put("activeUsers",
            userRepository.findMostActiveUsers(5));

        return stats;
    }

    // ══════════════════════════════════════════════════
    // ── USER MANAGEMENT ───────────────────────────────
    // ══════════════════════════════════════════════════

    public List<Map<String, Object>> getAllUsers(
            String token, String search, int page) {
        getAdminFromToken(token);
        Pageable pageable = PageRequest.of(page, 20);

        List<User> users = search != null && !search.isBlank()
            ? userRepository.searchUsers(search, pageable)
            : userRepository.findAllByOrderByCreatedAtDesc(pageable);

        return users.stream().map(u -> {
            UserProfile profile = userProfileRepository
                .findByUserId(u.getId())
                .orElse(new UserProfile());
            Map<String, Object> m = new HashMap<>();
            m.put("id", u.getId());
            m.put("username", u.getUsername());
            m.put("email", u.getEmail());
            m.put("role", u.getRole());
            m.put("isBanned", u.getIsBanned());
            m.put("banReason", u.getBanReason());
            m.put("bannedUntil", u.getBannedUntil());
            m.put("createdAt", u.getCreatedAt());
            m.put("fullName", profile.getFullName());
            m.put("profilePictureUrl",
                profile.getProfilePictureUrl());
            m.put("isVerified", profile.getIsVerified());
            m.put("postCount",
                postRepository.countByUserId(u.getId()));
            m.put("followerCount",
                userRepository.countFollowers(u.getId()));
            return m;
        }).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> banUser(String token,
            Long userId, String reason,
            LocalDateTime bannedUntil) {
        getAdminFromToken(token);
        User user = userRepository.findById(userId)
            .orElseThrow(() ->
                new RuntimeException("User not found"));
        if ("ADMIN".equals(user.getRole()))
            throw new RuntimeException("Cannot ban an admin");

        user.setIsBanned(true);
        user.setBanReason(reason);
        user.setBannedUntil(bannedUntil);
        userRepository.save(user);

        return Map.of("message", "User banned successfully");
    }

    @Transactional
    public Map<String, Object> unbanUser(
            String token, Long userId) {
        getAdminFromToken(token);
        User user = userRepository.findById(userId)
            .orElseThrow(() ->
                new RuntimeException("User not found"));

        user.setIsBanned(false);
        user.setBanReason(null);
        user.setBannedUntil(null);
        userRepository.save(user);

        return Map.of("message", "User unbanned successfully");
    }

    @Transactional
    public Map<String, Object> toggleVerified(
            String token, Long userId) {
        getAdminFromToken(token);
        UserProfile profile = userProfileRepository
            .findByUserId(userId)
            .orElseThrow(() ->
                new RuntimeException("Profile not found"));

        Boolean current = profile.getIsVerified();
        profile.setIsVerified(
            current == null ? true : !current);
        userProfileRepository.save(profile);

        return Map.of("isVerified",
            profile.getIsVerified());
    }

    @Transactional
    public void deleteUser(String token, Long userId) {
        getAdminFromToken(token);
        User user = userRepository.findById(userId)
            .orElseThrow(() -> new RuntimeException("Not found"));

        List<Post> posts = postRepository
            .findByUserIdOrderByCreatedAtDesc(userId);
        for (Post p : posts) {
            deletePostInternal(p.getId());  // ← no token, no Hibernate confusion
        }

        
        // 2. Delete follower relationships
        followerRepository.deleteByFollowerId(userId);
        followerRepository.deleteByFollowingId(userId);

        // 3. Delete notifications (sent and received)
        notificationRepository.deleteByActorId(userId);
        notificationRepository.deleteByRecipientId(userId);

        // 4. Delete messages
        messageRepository.deleteByConversationParticipant(userId);
        conversationRepository.deleteByUserId(userId);

        // 5. Remove from groups
        groupMemberRepository.deleteByUserId(userId);

        
        String username = user.getUsername();
        List<Long> pendingIds = reportRepository
            .findByReportedUserIdAndStatus(userId, "PENDING")
            .stream().map(Report::getId)
            .collect(Collectors.toList());

        reportRepository.clearUserRef(userId);
        reportRepository.deleteByReporterId(userId);

        for (Long rid : pendingIds) {
            reportRepository.findById(rid).ifPresent(r -> {
                r.setStatus("RESOLVED");
                r.setAdminNote("User @" + username
                    + " was removed by admin");
                reportRepository.save(r);
            });
        }

        reportRepository.deleteByReporterId(userId);

        // 7. Delete profile
        userProfileRepository.deleteByUserId(userId);

        // 8. Delete user
        userRepository.delete(user);
    }

    // ══════════════════════════════════════════════════
    // ── POST MANAGEMENT ───────────────────────────────
    // ══════════════════════════════════════════════════
    
    public List<Map<String, Object>> getAllPosts(String token,
            String search, String filter,
            String type, String stack, int page) {
        getAdminFromToken(token);
        int pageSize = 20;
        Pageable pageable = PageRequest.of(page, pageSize);

        List<Post> posts;

        if (filter != null && filter.equals("pinned")) {
            posts = postRepository.findPinnedPostsPaged(pageable);
        } else if (filter != null && filter.equals("featured")) {
            posts = postRepository.findFeaturedPostsPaged(pageable);
        } else {
            posts = postRepository.findAllPostsPaged(pageable);
        }

        return posts.stream()
            .filter(p -> {
                // Search filter — check content AND username
                if (search != null && !search.isEmpty()) {
                    String q = search.toLowerCase();
                    boolean matchContent = p.getContent() != null
                        && p.getContent().toLowerCase().contains(q);
                    boolean matchUsername = p.getUser().getUsername()
                        .toLowerCase().contains(q.replace("@", ""));
                    if (!matchContent && !matchUsername) return false;
                }
                // Type filter
                if (type != null && !type.isEmpty()) {
                    if (!type.equalsIgnoreCase(p.getPostType()))
                        return false;
                }
                // Stack filter (search in language field)
                if (stack != null && !stack.isEmpty()) {
                    if (p.getLanguage() == null ||
                        !p.getLanguage().toLowerCase()
                            .contains(stack.toLowerCase()))
                        return false;
                }
                return true;
            })
            .map(p -> {
                Map<String, Object> m = new java.util.HashMap<>();
                m.put("id", p.getId());
                m.put("content", p.getContent());
                m.put("postType", p.getPostType());
                m.put("language", p.getLanguage());
                m.put("username", p.getUser().getUsername());
                m.put("isPinned", p.getIsPinned());
                m.put("isFeatured", p.getIsFeatured());
                m.put("createdAt", p.getCreatedAt());
                m.put("likeCount", likeRepository.countByPostId(p.getId()));
                m.put("commentCount", commentRepository.countByPostId(p.getId()));
                
                UserProfile postProfile = userProfileRepository
                    .findByUserId(p.getUser().getId())
                    .orElse(new UserProfile());
                m.put("isVerified", postProfile.getIsVerified() != null
                    && postProfile.getIsVerified());
                return m;
            })
            .collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> togglePinPost(
            String token, Long postId) {
        getAdminFromToken(token);
        Post post = postRepository.findById(postId)
            .orElseThrow(() ->
                new RuntimeException("Post not found"));

        // Max 3 pinned posts
        if (!Boolean.TRUE.equals(post.getIsPinned())) {
            long pinnedCount = postRepository
                .countByIsPinnedTrue();
            if (pinnedCount >= 3)
                throw new RuntimeException(
                    "Maximum 3 posts can be pinned. Unpin one first.");
        }

        post.setIsPinned(!Boolean.TRUE.equals(
            post.getIsPinned()));
        postRepository.save(post);
        return Map.of("isPinned", post.getIsPinned());
    }

    @Transactional
    public Map<String, Object> toggleFeaturePost(
            String token, Long postId) {
        getAdminFromToken(token);
        Post post = postRepository.findById(postId)
            .orElseThrow(() ->
                new RuntimeException("Post not found"));

        post.setIsFeatured(!Boolean.TRUE.equals(
            post.getIsFeatured()));
        postRepository.save(post);
        return Map.of("isFeatured", post.getIsFeatured());
    }

    @Transactional
    public void deletePost(String token, Long postId) {
        User admin = getAdminFromToken(token);
        Post post = postRepository.findById(postId)
            .orElseThrow(() -> new RuntimeException("Not found"));
        
        
        User postOwner = post.getUser();

        // 1. Delete all comments + their reply chain
        List<Comment> comments = commentRepository
            .findByPostId(postId);
        for (Comment c : comments) {
            // Delete replies of this comment first
        List<Comment> replies = commentRepository
            .findByParentId(c.getId());

            for (Comment reply : replies) {
                commentLikeRepository.deleteByCommentId(reply.getId());
                commentRepository.delete(reply);
            }
            commentLikeRepository.deleteByCommentId(c.getId());
            commentRepository.delete(c);
        }

        // 2. Delete likes on this post
        likeRepository.deleteByPostId(postId);

        // 3. Delete post images
        postImageRepository.deleteByPostId(postId);

        // 4. Delete notifications referencing this post
        notificationRepository.deleteByPostId(postId);

        
        String preview = post.getContent() != null
            ? post.getContent().substring(0,
                Math.min(50, post.getContent().length()))
            : "(media post)";
        List<Long> pendingIds = reportRepository
            .findByReportedPostIdAndStatus(postId, "PENDING")
            .stream().map(Report::getId)
            .collect(Collectors.toList());

        reportRepository.clearPostRef(postId);

        for (Long rid : pendingIds) {
            reportRepository.findById(rid).ifPresent(r -> {
                r.setStatus("RESOLVED");
                r.setAdminNote("Post removed. Preview: \""
                    + preview + "\"");
                reportRepository.save(r);
            });
        }

        // 6. Delete the post
        postRepository.delete(post);
        
        notifyUser(postOwner, admin,
        "ADMIN_ACTION",
        "Your post was removed for violating community guidelines");
    }

    // ══════════════════════════════════════════════════
    // ── COMMENT MANAGEMENT ────────────────────────────
    // ══════════════════════════════════════════════════

    public List<Map<String, Object>> getAllComments(
            String token, String search, int page) {
        getAdminFromToken(token);
        Pageable pageable = PageRequest.of(page, 20);

        List<Comment> comments = search != null && !search.isBlank()
            ? commentRepository.searchComments(search, pageable)
            : commentRepository
                .findAllByOrderByCreatedAtDesc(pageable);

        return comments.stream().map(c -> {
            Map<String, Object> m = new HashMap<>();
            m.put("id", c.getId());
            m.put("content", c.getContent());
            m.put("username", c.getUser().getUsername());
            m.put("postId", c.getPost().getId());
            m.put("createdAt", c.getCreatedAt());
            
            UserProfile commentProfile = userProfileRepository
                .findByUserId(c.getUser().getId())
                .orElse(new UserProfile());
            m.put("commentIsVerified", commentProfile.getIsVerified() != null
                && commentProfile.getIsVerified());
            

            // ADD these — same fields ActivityPage uses:
            Post post = c.getPost();
            m.put("postContent", post.getContent());
            m.put("postType", post.getPostType());
            m.put("postLanguage", post.getLanguage());
            m.put("postUsername", post.getUser().getUsername());

            userProfileRepository.findByUserId(post.getUser().getId())
                .ifPresent(profile -> {
                    m.put("postProfilePictureUrl", profile.getProfilePictureUrl());
                    m.put("postIsVerified",
                        profile.getIsVerified() != null && profile.getIsVerified());
                });

            return m;
        }).collect(Collectors.toList());
    }

    @Transactional
    public void deleteComment(String token, Long commentId) {
        User admin = getAdminFromToken(token);
        Comment comment = commentRepository.findById(commentId)
            .orElseThrow(() -> new RuntimeException("Not found"));
        User commentOwner = comment.getUser();

        // 1. Delete replies first
        List<Comment> replies = commentRepository
            .findByParentId(comment.getId());
        for (Comment reply : replies) {
            commentLikeRepository.deleteByCommentId(reply.getId());
            commentRepository.delete(reply);
        }

        // 2. Delete comment likes
        commentLikeRepository.deleteByCommentId(commentId);

        // 3. Collect pending report IDs BEFORE bulk UPDATE
        String preview = comment.getContent() != null
            ? comment.getContent().substring(0,
                Math.min(40, comment.getContent().length()))
            : "(no content)";
        List<Long> pendingIds = reportRepository
            .findByReportedCommentIdAndStatus(commentId, "PENDING")
            .stream().map(Report::getId)
            .collect(Collectors.toList());

        // 4. Bulk UPDATE — clear FK (must come before entity saves)
        reportRepository.clearCommentRef(commentId);

        // 5. Re-fetch and resolve each pending report
        for (Long rid : pendingIds) {
            reportRepository.findById(rid).ifPresent(r -> {
                r.setStatus("RESOLVED");
                r.setAdminNote("Comment removed. Preview: \""
                    + preview + "\"");
                reportRepository.save(r);
            });
        }

        // 6. Delete the comment
        commentRepository.delete(comment);

        notifyUser(commentOwner, admin,
            "ADMIN_ACTION",
            "Your comment was removed by a moderator");
    }

    // ══════════════════════════════════════════════════
    // ── GROUP MANAGEMENT ──────────────────────────────
    // ══════════════════════════════════════════════════

    public List<Map<String, Object>> getAllGroups(
            String token, String search, int page) {
        getAdminFromToken(token);
        Pageable pageable = PageRequest.of(page, 20);

        List<Group> groups = search != null && !search.isBlank()
            ? groupRepository.searchAllGroups(search, pageable)
            : groupRepository
                .findAllByOrderByCreatedAtDesc(pageable);

        return groups.stream().map(g -> {
            Map<String, Object> m = new HashMap<>();
            m.put("id", g.getId());
            m.put("name", g.getName());
            m.put("description", g.getDescription());
            m.put("avatarUrl", g.getAvatarUrl());
            m.put("isPrivate", g.getIsPrivate());
            m.put("memberCount",
                groupMemberRepository.countByGroupId(g.getId()));
            m.put("messageCount",
                groupMessageRepository.countByGroupId(g.getId()));
            m.put("creatorUsername",
                g.getCreator() != null
                    ? g.getCreator().getUsername() : null);
            m.put("createdAt", g.getCreatedAt());
            return m;
        }).collect(Collectors.toList());
    }

    @Transactional
    public void deleteGroup(String token, Long groupId) {
        getAdminFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() -> new RuntimeException("Group not found"));
        String groupName = group.getName();

        List<Long> pendingIds = reportRepository
            .findByReportedGroupIdAndStatus(groupId, "PENDING")
            .stream().map(Report::getId)
            .collect(Collectors.toList());

        reportRepository.clearGroupRef(groupId);

        for (Long rid : pendingIds) {
            reportRepository.findById(rid).ifPresent(r -> {
                r.setStatus("RESOLVED");
                r.setAdminNote("Group \"" + groupName
                    + "\" was removed by admin");
                reportRepository.save(r);
            });
        }

        groupRepository.deleteById(groupId);
    }

    // ══════════════════════════════════════════════════
    // ── REPORT SYSTEM ─────────────────────────────────
    // ══════════════════════════════════════════════════

    @Transactional
    public Map<String, Object> submitReport(String token,
            Long reportedUserId, Long reportedPostId,
            Long reportedCommentId, Long reportedGroupId,
            String reason, String description) {
        
        User reporter = getUserFromToken(token);

        // Prevent duplicate reports
        if (reportedPostId != null
        && reportRepository
        .existsByReporterIdAndReportedPostIdAndStatus(
            reporter.getId(), reportedPostId, "PENDING"))
            throw new RuntimeException("You already reported this post");

        if (reportedUserId != null
                && reportRepository
                .existsByReporterIdAndReportedUserIdAndStatus(
                    reporter.getId(), reportedUserId, "PENDING"))
            throw new RuntimeException("You already reported this user");

        if (reportedCommentId != null
                && reportRepository
                .existsByReporterIdAndReportedCommentIdAndStatus(
                    reporter.getId(), reportedCommentId, "PENDING"))
            throw new RuntimeException("You already reported this comment");

        if (reportedGroupId != null
                && reportRepository
                .existsByReporterIdAndReportedGroupIdAndStatus(
                    reporter.getId(), reportedGroupId, "PENDING"))
            throw new RuntimeException("You already reported this group");

        Report.ReportBuilder builder = Report.builder()
            .reporter(reporter)
            .reason(reason)
            .description(description)
            .status("PENDING");

        if (reportedUserId != null) {
            if (!userRepository.existsById(reportedUserId))
                throw new RuntimeException("User not found");
            builder.reportedUser(
                userRepository.getReferenceById(reportedUserId));
            builder.reportedType("USER");
        }
        if (reportedPostId != null) {
            if (!postRepository.existsById(reportedPostId))
                throw new RuntimeException("Post not found");
            builder.reportedPost(
                postRepository.getReferenceById(reportedPostId));
            builder.reportedType("POST");
        }
        if (reportedCommentId != null) {
            if (!commentRepository.existsById(reportedCommentId))
                throw new RuntimeException("Comment not found");
            builder.reportedComment(
                commentRepository.getReferenceById(reportedCommentId));
            builder.reportedType("COMMENT");
        }
        if (reportedGroupId != null) {
            if (!groupRepository.existsById(reportedGroupId))
                throw new RuntimeException("Group not found");
            builder.reportedGroup(
                groupRepository.getReferenceById(reportedGroupId));
            builder.reportedType("GROUP");
        }

        Report saved = reportRepository.save(builder.build());

//        try {
//            List<User> admins = userRepository.findByRole("ADMIN");
//            for (User admin : admins) {
//                notifyUser(admin, reporter,
//                    "ADMIN_ACTION",
//                    "🚨 New report submitted: " + reason);
//            }
//        } catch (Exception ignored) {}

        // Return Map instead of entity — avoids serialization issues
        return Map.of(
            "message", "Report submitted successfully",
            "reportId", saved.getId()
        );
    }

    public List<Map<String, Object>> getReports(
            String token, String status) {
        getAdminFromToken(token);
        List<Report> reports = status != null
                && !status.isBlank()
            ? reportRepository
                .findByStatusOrderByCreatedAtDesc(status)
            : reportRepository
                .findAllByOrderByCreatedAtDesc();

        return reports.stream().map(r -> {
            Map<String, Object> m = new HashMap<>();
            m.put("id", r.getId());
            m.put("reason", r.getReason());
            m.put("description", r.getDescription());
            m.put("status", r.getStatus());
            m.put("adminNote", r.getAdminNote());
            m.put("createdAt", r.getCreatedAt());
            m.put("reporterUsername",
                r.getReporter().getUsername());

        if (r.getReportedUser() != null) {
            m.put("reportedUser", r.getReportedUser().getUsername());
            m.put("reportedUserId", r.getReportedUser().getId());
            m.put("reportedUserIsBanned", r.getReportedUser().getIsBanned());
        }
        if (r.getReportedPost() != null)
            m.put("reportedPostId", r.getReportedPost().getId());
        if (r.getReportedComment() != null)
            m.put("reportedCommentId", r.getReportedComment().getId());
        if (r.getReportedGroup() != null)
            m.put("reportedGroupId", r.getReportedGroup().getId());

        // Always include type — survives FK clearing
        m.put("reportedType", r.getReportedType());

        return m;
        }).collect(Collectors.toList());
    }

    @Transactional
    public Map<String, Object> resolveReport(String token,
            Long reportId, String action, String adminNote) {
        getAdminFromToken(token);
        Report report = reportRepository.findById(reportId)
            .orElse(null); // ← don't throw, just skip

        if (report == null) {
            return Map.of("message", "Report already handled");
        }

        report.setStatus("resolve".equals(action)
            ? "RESOLVED" : "DISMISSED");
        if (adminNote != null && !adminNote.isBlank()) {
            report.setAdminNote(adminNote);
        }
        reportRepository.save(report);
        return Map.of("message", "Report " + report.getStatus());
    }

    // ══════════════════════════════════════════════════
    // ── ANNOUNCEMENTS ─────────────────────────────────
    // ══════════════════════════════════════════════════

    @Transactional
    public Announcement sendAnnouncement(
            String token, String title, String content) {
        User admin = getAdminFromToken(token);

        Announcement announcement = Announcement.builder()
            .title(title)
            .content(content)
            .sentBy(admin)
            .build();
    Announcement saved = announcementRepository.save(announcement);

        // Broadcast to ALL users via their notification
        List<User> allUsers = userRepository.findAll();
        for (User user : allUsers) {
            Notification notif = Notification.builder()
                .recipient(user)
                .actor(admin)        // ← admin is stored as actor_id
                .type("ANNOUNCEMENT")
                .message("📢 " + title + ": " + content)
                .announcementId(saved.getId()) 
                .read(false)
                .build();
            notificationRepository.save(notif);

            // Push via WS
            messagingTemplate.convertAndSend(
                "/topic/user/" + user.getId() + "/notifications",
                Map.of(
                    "type", "ANNOUNCEMENT",
                    "title", title,
                    "message", content,
                    "createdAt",
                        announcement.getCreatedAt().toString()
                ));
        }

        return announcement;
    }
    
    public Announcement editAnnouncement(String token,
            Long id, String title, String content) {
        getAdminFromToken(token);
        Announcement a = announcementRepository.findById(id)
            .orElseThrow(() -> new RuntimeException("Not found"));

        String oldMessage = "📢 " + a.getTitle() + ": " + a.getContent();
        a.setTitle(title);
        a.setContent(content);
        Announcement saved = announcementRepository.save(a);

        // Update notifications in DB that have the old message
        String newMessage = "📢 " + title + ": " + content;
        notificationRepository.updateAnnouncementMessage(
            oldMessage, newMessage);

        // Push WS to all users to update their UI instantly
        List<User> allUsers = userRepository.findAll();
        for (User user : allUsers) {
            messagingTemplate.convertAndSend(
                "/topic/user/" + user.getId() + "/notifications",
                Map.of(
                    "type", "ANNOUNCEMENT_UPDATED",
                    "announcementId", id,
                    "message", newMessage
                ));
        }

        return saved;
    }

    public void deleteAnnouncement(String token, Long id) {
        getAdminFromToken(token);
        announcementRepository.findById(id).ifPresent(a -> {
            // Delete notifications from DB first
            notificationRepository.deleteByAnnouncementId(id);

            // Push WS to all users to remove from their UI
            List<User> allUsers = userRepository.findAll();
            for (User user : allUsers) {
                messagingTemplate.convertAndSend(
                    "/topic/user/" + user.getId() + "/notifications",
                    Map.of(
                        "type", "ANNOUNCEMENT_DELETED",
                        "announcementId", id
                    ));
            }
            announcementRepository.deleteById(id);
        });
    }

    public List<Announcement> getAnnouncements(
            String token) {
        getAdminFromToken(token);
        return announcementRepository
            .findAllByOrderByCreatedAtDesc();
    }
    
    private void notifyUser(User recipient, User admin,
            String type, String message) {
        try {
            Notification n = Notification.builder()
                .recipient(recipient)
                .actor(admin)
                .type(type)
                .message(message)
                .read(false)
                .build();
            Notification saved = notificationRepository.save(n);
            messagingTemplate.convertAndSend(
                "/topic/user/" + recipient.getId() + "/notifications",
                notificationService.toPublicResponse(saved));
        } catch (Exception ignored) {}
    }
    
    @Transactional
    private void deletePostInternal(Long postId) {
        Post post = postRepository.findById(postId).orElse(null);
        if (post == null) return;

        List<Comment> comments = commentRepository.findByPostId(postId);
        for (Comment c : comments) {
            List<Comment> replies = commentRepository.findByParentId(c.getId());
            for (Comment reply : replies) {
                commentLikeRepository.deleteByCommentId(reply.getId());
                commentRepository.delete(reply);
            }
            commentLikeRepository.deleteByCommentId(c.getId());
            commentRepository.delete(c);
        }
        likeRepository.deleteByPostId(postId);
        postImageRepository.deleteByPostId(postId);
        notificationRepository.deleteByPostId(postId);
        reportRepository.clearPostRef(postId);
        postRepository.delete(post);
    }
    
    // ADD this method:
    public Map<String, Object> getCommentPost(
            String token, Long commentId) {
        getAdminFromToken(token);
        Comment comment = commentRepository.findById(commentId)
            .orElseThrow(() ->
                new RuntimeException("Comment not found"));
        return Map.of(
            "postId", comment.getPost().getId(),
            "postContent", comment.getPost().getContent() != null
                ? comment.getPost().getContent().substring(0,
                    Math.min(100, comment.getPost()
                        .getContent().length()))
                : "(media post)",
            "commentContent", comment.getContent()
        );
    }
    
    public Map<String, Object> getGroupPreview(
        String token, Long groupId) {
        getAdminFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() ->
                new RuntimeException("Group not found"));

        Map<String, Object> m = new HashMap<>();
        m.put("id", group.getId());
        m.put("name", group.getName());
        m.put("description", group.getDescription());
        m.put("avatarUrl", group.getAvatarUrl());
        m.put("isPrivate", group.getIsPrivate());
        m.put("createdAt", group.getCreatedAt());
        m.put("memberCount",
            groupMemberRepository.countByGroupId(groupId));
        m.put("messageCount",
            groupMessageRepository.countByGroupId(groupId));
        m.put("creatorUsername",
            group.getCreator() != null
                ? group.getCreator().getUsername() : null);

        // Last 5 messages for context
        List<Map<String, Object>> recent =
            groupMessageRepository
                .findTop5ByGroupIdOrderByTimestampDesc(groupId)
                .stream()
                .map(msg -> {
                    Map<String, Object> mm = new HashMap<>();
                    mm.put("senderUsername",
                        msg.getSender().getUsername());
                    mm.put("content", msg.getContent());
                    mm.put("timestamp", msg.getTimestamp());
                    mm.put("messageType", msg.getMessageType());
                    return mm;
                })
                .collect(Collectors.toList());
        // Reverse so oldest first
        java.util.Collections.reverse(recent);
        m.put("recentMessages", recent);

        return m;
    }
    
    public boolean submitBanAppeal(String email, Long userId, String description) {
      User user = null;
      if (email != null && !email.isBlank()) {
          user = userRepository.findByEmail(email.trim()).orElse(null);
      }
      if (user == null && userId != null) {
          user = userRepository.findById(userId).orElse(null);
      }

      if (user == null || !Boolean.TRUE.equals(user.getIsBanned())) {
          return false;
      }

      boolean alreadyPending = reportRepository
          .existsByReporterIdAndReportedUserIdAndStatus(
              user.getId(), user.getId(), "PENDING");

      if (alreadyPending) {
          return false;
      }

      Report appeal = Report.builder()
          .reporter(user)
          .reportedUser(user)
          .reportedType("USER")
          .reason("Ban Appeal")
          .description(description != null ? description : "")
          .status("PENDING")
          .build();
      reportRepository.save(appeal);

  //    try {
  //        List<User> admins = userRepository.findByRole("ADMIN");
  //        for (User admin : admins) {
  //            notifyUser(admin, user,
  //                "ADMIN_ACTION",
  //                "🚨 Ban Appeal from @" + user.getUsername()
  //                    + ": " + (description != null
  //                        ? description.substring(0,
  //                            Math.min(80, description.length()))
  //                        : "No description"));
  //        }
  //    } catch (Exception ignored) {}

      return true;
  }
}

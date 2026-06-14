/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.service;

import com.coderscollab.coderscollab_backend.dto.*;
import com.coderscollab.coderscollab_backend.entity.*;
import com.coderscollab.coderscollab_backend.repository.*;
import com.coderscollab.coderscollab_backend.security.JwtUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.messaging.simp.SimpMessagingTemplate;

@Service
@RequiredArgsConstructor
public class GroupService {

    private final GroupRepository groupRepository;
    private final GroupMemberRepository groupMemberRepository;
    private final GroupMessageRepository groupMessageRepository;
    private final GroupJoinRequestRepository joinRequestRepository;
    private final GroupMessageReadRepository messageReadRepository;
    private final GroupMessageDeleteRepository messageDeleteRepository;
    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final PostRepository postRepository;
    private final PostImageRepository postImageRepository;
    private final JwtUtil jwtUtil;
    private final SimpMessagingTemplate messagingTemplate;

    private static final String UPLOAD_DIR =
        "D:/CodersCollab/backend/coderscollab-backend/uploads/";

    // ── Auth helper ────────────────────────────────────
    private User getUserFromToken(String token) {
        String email = jwtUtil.extractEmail(token.substring(7));
        return userRepository.findByEmail(email)
            .orElseThrow(() -> new RuntimeException("User not found"));
    }

    private void assertMember(Long groupId, Long userId) {
        if (!groupMemberRepository.existsByGroupIdAndUserId(
                groupId, userId))
            throw new RuntimeException("Not a member of this group");
    }

    private void assertAdmin(Long groupId, Long userId) {
        if (!groupMemberRepository.isAdmin(groupId, userId))
            throw new RuntimeException("Admin permission required");
    }
    
    private void broadcastGroupEvent(Long groupId, Map<String, Object> payload) {
    getMemberIds(groupId).forEach(memberId ->
        messagingTemplate.convertAndSend(
            "/topic/user/" + memberId + "/inbox", payload));
    }

    // ── Create group ───────────────────────────────────
    @Transactional
    public GroupResponse createGroup(String token,
            CreateGroupRequest req, MultipartFile avatar)
            throws IOException {
        User creator = getUserFromToken(token);

        // Handle avatar upload
        String avatarUrl = null;
        if (avatar != null && !avatar.isEmpty()) {
            avatarUrl = saveFile(avatar, "group-avatars");
        }
        int maxMembers = req.getMaxMembers() != null
            ? req.getMaxMembers() : 100;
        if (maxMembers < 3)
            throw new RuntimeException(
                "Group must allow at least 3 members");
        // ← ADD: Generate unique invite code
        String inviteCode = generateInviteCode();

        Group group = Group.builder()
            .name(req.getName())
            .description(req.getDescription())
            .avatarUrl(avatarUrl)
            .creator(creator)
            .maxMembers(req.getMaxMembers() != null
                ? req.getMaxMembers() : 100)
            .isPrivate(req.getIsPrivate() != null
                ? req.getIsPrivate() : false)
            .onlyAdminsCanSend(req.getOnlyAdminsCanSend() != null
                ? req.getOnlyAdminsCanSend() : false)
            .onlyAdminsCanAdd(req.getOnlyAdminsCanAdd() != null
                ? req.getOnlyAdminsCanAdd() : false)
            .inviteCode(inviteCode)  // ← ADD THIS
            .build();
        groupRepository.save(group);

        // Creator auto-becomes ADMIN
        GroupMember creatorMember = GroupMember.builder()
            .group(group).user(creator).role("ADMIN").build();
        groupMemberRepository.save(creatorMember);

        // Add initial members if provided
        if (req.getMemberIds() != null) {
            for (Long memberId : req.getMemberIds()) {
                if (!memberId.equals(creator.getId())) {
                    User member = userRepository
                        .findById(memberId).orElse(null);
                    if (member != null) {
                        groupMemberRepository.save(
                            GroupMember.builder()
                                .group(group).user(member)
                                .role("MEMBER").build());
                    }
                }
            }
        }
        

        return mapToGroupResponse(group, creator);
    }
    
    private String generateInviteCode() {
        return UUID.randomUUID().toString()
            .replace("-", "").substring(0, 10).toUpperCase();
    }

    // ── Get all groups for current user ────────────────
    public List<GroupResponse> getMyGroups(String token) {
        User user = getUserFromToken(token);
        return groupRepository.findGroupsByUserId(user.getId())
            .stream()
            .map(g -> mapToGroupResponse(g, user))
            .collect(Collectors.toList());
    }

    // ── Get group by id ────────────────────────────────
    public GroupResponse getGroup(String token, Long groupId) {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() -> new RuntimeException("Group not found"));
        return mapToGroupResponse(group, user);
    }
    
    public GroupResponse getGroupForInvite(
        String token, Long groupId) {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() ->
                new RuntimeException("Group not found"));
        return mapToGroupResponse(group, user);
    }

    // ── Search public groups ───────────────────────────
    public List<GroupResponse> searchGroups(
            String token, String query) {
        User user = getUserFromToken(token);
        return groupRepository.searchPublicGroups(query)
            .stream()
            .map(g -> mapToGroupResponse(g, user))
            .collect(Collectors.toList());
    }

    // ── Join group ─────────────────────────────────────
    @Transactional
    public GroupResponse joinGroup(String token, Long groupId) {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() ->
                new RuntimeException("Group not found"));

        // Already an active member
        if (groupMemberRepository.existsByGroupIdAndUserId(
                groupId, user.getId()))
            throw new RuntimeException("Already a member");

        long memberCount = groupMemberRepository
            .countByGroupId(groupId);
        if (memberCount >= group.getMaxMembers())
            throw new RuntimeException("Group is full");

        // Check existing join request
        Optional<GroupJoinRequest> existingReq =
            joinRequestRepository.findByGroupIdAndUserId(
                groupId, user.getId());

            if (Boolean.TRUE.equals(group.getIsPrivate())) {
                if (existingReq.isPresent()) {
                    String status = existingReq.get().getStatus();
                    if ("PENDING".equals(status)) {
                        return mapToGroupResponse(group, user);
                    }
                    // REJECTED or ACCEPTED — reset to PENDING
                    existingReq.get().setStatus("PENDING");
                    joinRequestRepository.save(existingReq.get());
                } else {
                    joinRequestRepository.save(GroupJoinRequest.builder()
                        .group(group).user(user)
                        .status("PENDING").build());
                }
                // ← MOVE notification OUTSIDE the else — fires for ALL cases
                groupMemberRepository.findByGroupIdOrderByRoleDesc(groupId)
                    .stream()
                    .filter(m -> "ADMIN".equals(m.getRole()))
                    .forEach(admin ->
                        messagingTemplate.convertAndSend(
                            "/topic/user/" + admin.getUser().getId() + "/inbox",
                            Map.of(
                                "eventType", "JOIN_REQUEST",
                                "groupId", groupId,
                                "userId", user.getId(),
                                "username", user.getUsername()
                            )
                        )
                    );
            }
            else {
                if (existingReq.isPresent()) {
                    joinRequestRepository.delete(existingReq.get());
                }
                groupMemberRepository.save(GroupMember.builder()
                    .group(group).user(user).role("MEMBER").build());

                // ← ADD this line:
                broadcastAndSaveSystemMessage(groupId,
                    "@" + user.getUsername() + " joined the group");

                broadcastGroupEvent(groupId, Map.of(
                    "eventType", "MEMBER_JOINED",
                    "groupId", groupId,
                    "userId", user.getId(),
                    "username", user.getUsername()
                ));
            }
        return mapToGroupResponse(group, user);
    }

    // ── Leave group ────────────────────────────────────
    @Transactional
    public void leaveGroup(String token, Long groupId) {
        User user = getUserFromToken(token);
        assertMember(groupId, user.getId());

        if (groupMemberRepository.isAdmin(groupId, user.getId())) {
            long adminCount = groupMemberRepository
                .countByGroupIdAndRole(groupId, "ADMIN");
            long memberCount = groupMemberRepository
                .countByGroupId(groupId);
            if (adminCount == 1 && memberCount > 1)
                throw new IllegalStateException("You are the only admin. Please promote another member to admin before leaving.");

        }

        // ── Do ALL broadcasts BEFORE delete ──────────────
        // 1. Save system message first (user still a member, no FK issues)
        broadcastAndSaveSystemMessage(groupId,
            "@" + user.getUsername() + " left the group");

        // 2. Broadcast MEMBER_LEFT event to all members (including leaver)
        broadcastGroupEvent(groupId, Map.of(
            "eventType", "MEMBER_LEFT",
            "groupId", groupId,
            "userId", user.getId(),
            "username", user.getUsername()
        ));
        // ─────────────────────────────────────────────────

        // NOW delete
        groupMemberRepository.deleteByGroupIdAndUserId(
            groupId, user.getId());

        joinRequestRepository.findByGroupIdAndUserId(
                groupId, user.getId())
            .ifPresent(joinRequestRepository::delete);

        if (groupMemberRepository.countByGroupId(groupId) == 0)
            groupRepository.deleteById(groupId);
    }

    // ── Get members ────────────────────────────────────
    public List<GroupMemberResponse> getMembers(
            String token, Long groupId) {
        User user = getUserFromToken(token);
        assertMember(groupId, user.getId());
        return groupMemberRepository
            .findByGroupIdOrderByRoleDesc(groupId)
            .stream()
            .map(this::mapToMemberResponse)
            .collect(Collectors.toList());
    }

    // ── Remove member (admin only) ─────────────────────
    @Transactional
    public void removeMember(String token,
            Long groupId, Long targetUserId) {
        User admin = getUserFromToken(token);
        assertAdmin(groupId, admin.getId());

        if (admin.getId().equals(targetUserId))
            throw new RuntimeException("Cannot remove yourself");

        if (!groupMemberRepository.existsByGroupIdAndUserId(
                groupId, targetUserId))
            throw new RuntimeException("User is not a member");

        User target = userRepository.findById(targetUserId)
            .orElseThrow(() -> new RuntimeException("User not found"));

        // ── Broadcasts BEFORE delete ──
        broadcastAndSaveSystemMessage(groupId,
            "@" + admin.getUsername() + " removed @" + target.getUsername());

        broadcastGroupEvent(groupId, Map.of(
            "eventType", "MEMBER_LEFT",
            "groupId", groupId,
            "userId", targetUserId,
            "username", target.getUsername(),
            "removedBy", admin.getUsername()
        ));
        // ─────────────────────────────

        groupMemberRepository.deleteByGroupIdAndUserId(
            groupId, targetUserId);
    }

    // ── Promote/demote member (admin only) ─────────────
    @Transactional
    public GroupMemberResponse updateMemberRole(String token,
            Long groupId, Long targetUserId, String newRole) {
        User admin = getUserFromToken(token);
        assertAdmin(groupId, admin.getId());

        GroupMember member = groupMemberRepository
            .findByGroupIdAndUserId(groupId, targetUserId)
            .orElseThrow(() -> new RuntimeException("Member not found"));

        String oldRole = member.getRole();
        member.setRole(newRole);
        groupMemberRepository.save(member);

        // ← ADD: system message for promote/demote
        String sysContent = "ADMIN".equals(newRole)
            ? "@" + admin.getUsername() + " promoted @" + member.getUser().getUsername() + " to admin"
            : "@" + admin.getUsername() + " demoted @" + member.getUser().getUsername() + " to member";
        broadcastAndSaveSystemMessage(groupId, sysContent);

        broadcastGroupEvent(groupId, Map.of(
            "eventType", "MEMBER_ROLE_CHANGED",
            "groupId", groupId,
            "userId", targetUserId,
            "username", member.getUser().getUsername(),
            "role", newRole,
            "changedBy", admin.getUsername()
        ));
        return mapToMemberResponse(member);
    }

    // ── Add member (admin only if restricted) ──────────
    @Transactional
    public GroupMemberResponse addMember(String token,
            Long groupId, Long targetUserId) {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() -> new RuntimeException("Group not found"));

        assertMember(groupId, user.getId());

        if (Boolean.TRUE.equals(group.getOnlyAdminsCanAdd()))
            assertAdmin(groupId, user.getId());

        if (groupMemberRepository.existsByGroupIdAndUserId(
                groupId, targetUserId))
            throw new RuntimeException("Already a member");

        long count = groupMemberRepository.countByGroupId(groupId);
        if (count >= group.getMaxMembers())
            throw new RuntimeException(
                "Group is full — " + count + "/" + group.getMaxMembers()
                + " members. Increase the limit in Group Settings.");

        User target = userRepository.findById(targetUserId)
            .orElseThrow(() -> new RuntimeException("User not found"));

        GroupMember member = GroupMember.builder()
            .group(group).user(target).role("MEMBER").build();
        
        groupMemberRepository.save(member);
        broadcastAndSaveSystemMessage(groupId,
            "@" + user.getUsername() + " added @" + target.getUsername());
        
        // ← CORRECT: broadcast JOINED with addedBy
        broadcastGroupEvent(groupId, Map.of(
            "eventType", "MEMBER_JOINED",
            "groupId", groupId,
            "userId", target.getId(),
            "username", target.getUsername(),
            "addedBy", user.getUsername()
        ));

        return mapToMemberResponse(member);
    }

    // ── Update group settings (admin only) ────────────
    @Transactional
    public GroupResponse updateGroup(String token, Long groupId,
            CreateGroupRequest req, MultipartFile avatar)
            throws IOException {
        User user = getUserFromToken(token);
        assertAdmin(groupId, user.getId());

        Group group = groupRepository.findById(groupId)
            .orElseThrow(() -> new RuntimeException("Group not found"));

        // ← Capture BEFORE modifying anything
        String oldName = group.getName();
        Boolean oldIsPrivate = group.getIsPrivate();
        Boolean oldOnlyAdminsCanSend = group.getOnlyAdminsCanSend();

        if (req.getMaxMembers() != null) {
            if (req.getMaxMembers() < 3)
                throw new RuntimeException("Group must allow at least 3 members");
            long currentCount = groupMemberRepository.countByGroupId(groupId);
            if (req.getMaxMembers() < currentCount)
                throw new RuntimeException(
                    "Cannot set limit below current member count (" + currentCount + ")");
            group.setMaxMembers(req.getMaxMembers());
        }

        if (req.getName() != null) group.setName(req.getName());
        if (req.getDescription() != null) group.setDescription(req.getDescription());
        if (req.getIsPrivate() != null) group.setIsPrivate(req.getIsPrivate());
        if (req.getOnlyAdminsCanSend() != null) group.setOnlyAdminsCanSend(req.getOnlyAdminsCanSend());
        if (req.getOnlyAdminsCanAdd() != null) group.setOnlyAdminsCanAdd(req.getOnlyAdminsCanAdd());

        if (avatar != null && !avatar.isEmpty())
            group.setAvatarUrl(saveFile(avatar, "group-avatars"));

        Group saved = groupRepository.save(group);

        // ← System messages — now comparisons work correctly
        if (req.getName() != null && !req.getName().equals(oldName)) {
            broadcastAndSaveSystemMessage(groupId,
                "@" + user.getUsername() + " changed the group name to \"" + saved.getName() + "\"");
        }
        if (req.getIsPrivate() != null && !req.getIsPrivate().equals(oldIsPrivate)) {
            broadcastAndSaveSystemMessage(groupId,
                "@" + user.getUsername() + (saved.getIsPrivate()
                    ? " made the group private 🔒"
                    : " made the group public 🌐"));
        }
        if (req.getOnlyAdminsCanSend() != null
                && !req.getOnlyAdminsCanSend().equals(oldOnlyAdminsCanSend)) {
            broadcastAndSaveSystemMessage(groupId,
                "@" + user.getUsername() + (saved.getOnlyAdminsCanSend()
                    ? " restricted messaging to admins only ✍️"
                    : " allowed all members to send messages"));
        }
        if (avatar != null && !avatar.isEmpty()) {
            broadcastAndSaveSystemMessage(groupId,
                "@" + user.getUsername() + " updated the group photo");
        }

        // ← Always broadcast GROUP_UPDATED (not just on name change)
        Map<String, Object> payload = new HashMap<>();
        payload.put("eventType", "GROUP_UPDATED");
        payload.put("groupId", groupId);
        payload.put("name", saved.getName());
        payload.put("description", saved.getDescription() != null ? saved.getDescription() : "");
        payload.put("isPrivate", saved.getIsPrivate());
        payload.put("onlyAdminsCanSend", saved.getOnlyAdminsCanSend());
        payload.put("onlyAdminsCanAdd", saved.getOnlyAdminsCanAdd());
        payload.put("avatarUrl", saved.getAvatarUrl() != null ? saved.getAvatarUrl() : "");
        broadcastGroupEvent(groupId, payload);

        return mapToGroupResponse(saved, user);
    }

    // ── Delete group (admin only) ──────────────────────
    @Transactional
    public void deleteGroup(String token, Long groupId) {
        User user = getUserFromToken(token);
        assertAdmin(groupId, user.getId());
        groupRepository.deleteById(groupId);
    }

    // ── Join requests (admin only) ─────────────────────
    public List<GroupJoinRequestResponse> getJoinRequests(
            String token, Long groupId) {
        User user = getUserFromToken(token);
        assertAdmin(groupId, user.getId());
        return joinRequestRepository
            .findByGroupIdAndStatus(groupId, "PENDING")
            .stream()
            .map(this::mapToJoinRequestResponse)
            .collect(Collectors.toList());
    }

    @Transactional
    public void handleJoinRequest(String token, Long groupId,
            Long requesterId, boolean accept) {
        User admin = getUserFromToken(token);
        assertAdmin(groupId, admin.getId());

        GroupJoinRequest req = joinRequestRepository
            .findByGroupIdAndUserId(groupId, requesterId)
            .orElseThrow(() ->
                new RuntimeException("Request not found"));

        if (accept) {
            Group group = groupRepository.findById(groupId)
                .orElseThrow(() -> new RuntimeException("Group not found"));
            long currentCount = groupMemberRepository.countByGroupId(groupId);
            if (currentCount >= group.getMaxMembers()) {
                throw new RuntimeException(
                    "Group is full — limit of " + group.getMaxMembers()
                    + " members reached. Increase the limit in Group Settings.");
            }

            req.setStatus("ACCEPTED");
            joinRequestRepository.save(req);
            groupMemberRepository.save(GroupMember.builder()
                .group(req.getGroup())
                .user(req.getUser())
                .role("MEMBER").build());

            broadcastAndSaveSystemMessage(req.getGroup().getId(),
                "@" + admin.getUsername() + " accepted @"
                + req.getUser().getUsername() + "'s request");

            broadcastGroupEvent(groupId, Map.of(
                "eventType", "MEMBER_JOINED",
                "groupId", groupId,
                "userId", req.getUser().getId(),
                "username", req.getUser().getUsername(),
                "addedBy", admin.getUsername()
            ));

            messagingTemplate.convertAndSend(
                "/topic/user/" + req.getUser().getId() + "/inbox",
                Map.of(
                    "eventType", "MEMBER_JOINED",
                    "groupId", groupId,
                    "userId", req.getUser().getId(),
                    "username", req.getUser().getUsername(),
                    "addedBy", admin.getUsername()
                )
            );
        } else {
            req.setStatus("REJECTED");
            joinRequestRepository.save(req);
        }
    }

    @Transactional
    public GroupResponse joinGroupByInviteCode(
            String token, String inviteCode) {
        User user = getUserFromToken(token);

        Group group = groupRepository.findByInviteCode(inviteCode)
            .orElseThrow(() -> new RuntimeException(
                "Invalid invite code"));

        // Already an active member
        if (groupMemberRepository.existsByGroupIdAndUserId(
                group.getId(), user.getId()))
            throw new RuntimeException("Already a member");

        long memberCount = groupMemberRepository
            .countByGroupId(group.getId());
        if (memberCount >= group.getMaxMembers())
            throw new RuntimeException("Group is full");

        // Check existing join request
        Optional<GroupJoinRequest> existingReq =
            joinRequestRepository.findByGroupIdAndUserId(
                group.getId(), user.getId());

            // In joinGroupByInviteCode, REPLACE the entire private branch:
            if (Boolean.TRUE.equals(group.getIsPrivate())) {
                if (existingReq.isPresent()) {
                    String status = existingReq.get().getStatus();
                    if ("PENDING".equals(status)) {
                        return mapToGroupResponse(group, user);
                    }
                    existingReq.get().setStatus("PENDING");
                    joinRequestRepository.save(existingReq.get());
                } else {
                    joinRequestRepository.save(GroupJoinRequest.builder()
                        .group(group).user(user)
                        .status("PENDING").build());
                }
                // ← ADD: notify admins (was completely missing here)
                groupMemberRepository.findByGroupIdOrderByRoleDesc(group.getId())
                    .stream()
                    .filter(m -> "ADMIN".equals(m.getRole()))
                    .forEach(admin ->
                        messagingTemplate.convertAndSend(
                            "/topic/user/" + admin.getUser().getId() + "/inbox",
                            Map.of(
                                "eventType", "JOIN_REQUEST",
                                "groupId", group.getId(),
                                "userId", user.getId(),
                                "username", user.getUsername()
                            )
                        )
                    );
            }
         else {
            if (existingReq.isPresent()) {
                joinRequestRepository.delete(existingReq.get());
            }
            groupMemberRepository.save(GroupMember.builder()
                .group(group).user(user).role("MEMBER").build());

            // ← ADD this line:
            broadcastAndSaveSystemMessage(group.getId(),
                "@" + user.getUsername() + " joined the group");

            broadcastGroupEvent(group.getId(), Map.of(
                "eventType", "MEMBER_JOINED",
                "groupId", group.getId(),
                "userId", user.getId(),
                "username", user.getUsername()
            ));
        }
        return mapToGroupResponse(group, user);
    }
    
    public void broadcastMessage(String token, Long groupId,
        GroupMessageResponse msgResponse) {
        User user = getUserFromToken(token);
        assertMember(groupId, user.getId());
        msgResponse.setEventType("MESSAGE");
        messagingTemplate.convertAndSend(
            "/topic/group/" + groupId, msgResponse);
        getMemberIds(groupId).forEach(memberId ->
            messagingTemplate.convertAndSend(
                "/topic/user/" + memberId + "/inbox", msgResponse));
    }


    // ── Messages ───────────────────────────────────────
    public List<GroupMessageResponse> getMessages(
            String token, Long groupId) {
        User user = getUserFromToken(token);
        assertMember(groupId, user.getId());
        return groupMessageRepository
            .findByGroupIdOrderByTimestampAsc(groupId)
            .stream()
            .filter(m -> {
                if (messageDeleteRepository
                        .existsByMessageIdAndUserId(m.getId(), user.getId())) {
                    return false;
                }
                return true;
            })
            .map(this::mapToMessageResponse)
            .collect(Collectors.toList());
    }

    public List<Map<String, Object>> getReadReceipts(
            String token, Long groupId, Long messageId) {
        User currentUser = getUserFromToken(token);
        assertMember(groupId, currentUser.getId());

        // Get the message timestamp
        GroupMessage msg = groupMessageRepository.findById(messageId)
            .orElseThrow(() -> new RuntimeException("Message not found"));

        // Find all members whose last_read_at >= message timestamp
        return groupMemberRepository
            .findByGroupIdOrderByRoleDesc(groupId)
            .stream()
            .filter(m -> !m.getUser().getId()
                .equals(msg.getSender().getId()))
            .filter(m -> {
                return messageReadRepository
                    .findByGroupIdAndUserId(groupId, m.getUser().getId())
                    .map(r -> !r.getLastReadAt()
                        .isBefore(msg.getTimestamp()))
                    .orElse(false);
            })
            .map(m -> {
                UserProfile profile = userProfileRepository
                    .findByUserId(m.getUser().getId())
                    .orElse(new UserProfile());
                Map<String, Object> result = new HashMap<>();
                result.put("userId", m.getUser().getId());
                result.put("username", m.getUser().getUsername());
                result.put("profilePictureUrl",
                    profile.getProfilePictureUrl());
                return result;
            })
            .collect(Collectors.toList());
    }
    
    @Transactional
    public GroupMessageResponse sendMessage(String token,
            Long groupId, String content, Long replyToId) {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() ->
                new RuntimeException("Group not found"));

        assertMember(groupId, user.getId());

        // Check send permission
        if (Boolean.TRUE.equals(group.getOnlyAdminsCanSend())
                && !groupMemberRepository.isAdmin(
                    groupId, user.getId()))
            throw new RuntimeException(
                "Only admins can send messages");

        GroupMessage replyTo = replyToId != null
            ? groupMessageRepository.findById(replyToId)
                .orElse(null) : null;

        GroupMessage msg = GroupMessage.builder()
            .group(group).sender(user)
            .content(content).messageType("TEXT")
            .replyTo(replyTo)
            .isDeleted(false).isEdited(false)
            .build();
        groupMessageRepository.save(msg);
        return mapToMessageResponse(msg);
    }

    @Transactional
    public GroupMessageResponse sendMedia(String token,
            Long groupId, MultipartFile file, Long replyToId)
            throws IOException {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() ->
                new RuntimeException("Group not found"));

        assertMember(groupId, user.getId());

        if (Boolean.TRUE.equals(group.getOnlyAdminsCanSend())
                && !groupMemberRepository.isAdmin(
                    groupId, user.getId()))
            throw new RuntimeException(
                "Only admins can send messages");

        String mediaUrl = saveFile(file, "chat-media");
        String contentType = file.getContentType();
        String mediaType = "FILE";
        if (contentType != null) {
            if (contentType.startsWith("image")) mediaType = "IMAGE";
            else if (contentType.startsWith("video")) mediaType = "VIDEO";
        }

        GroupMessage replyTo = replyToId != null
            ? groupMessageRepository.findById(replyToId)
                .orElse(null) : null;

        GroupMessage msg = GroupMessage.builder()
            .group(group).sender(user)
            .content(file.getOriginalFilename())
            .messageType(mediaType)
            .mediaUrl(mediaUrl).mediaType(mediaType)
            .replyTo(replyTo)
            .isDeleted(false).isEdited(false)
            .build();
        groupMessageRepository.save(msg);
        return mapToMessageResponse(msg);
    }
    
    @Transactional
    public GroupMessageResponse sharePost(String token, Long groupId, Long postId) {
        User user = getUserFromToken(token);
        assertMember(groupId, user.getId());

        Group group = groupRepository.findById(groupId)
            .orElseThrow(() -> new RuntimeException("Group not found"));

        // ← ADD: check admin-only send permission
        if (Boolean.TRUE.equals(group.getOnlyAdminsCanSend())
                && !groupMemberRepository.isAdmin(groupId, user.getId()))
            throw new RuntimeException("Only admins can send messages");

        Post post = postRepository.findById(postId)
            .orElseThrow(() -> new RuntimeException("Post not found"));

        GroupMessage msg = GroupMessage.builder()
            .group(group).sender(user)
            .content("Shared a post")
            .messageType("POST")
            .sharedPost(post)
            .isDeleted(false).isEdited(false)
            .build();
        groupMessageRepository.save(msg);
        return mapToMessageResponse(msg);  // ← return response for WS
    }

    @Transactional
    public GroupMessageResponse editMessage(String token,
            Long messageId, String newContent) {
        User user = getUserFromToken(token);
        GroupMessage msg = groupMessageRepository
            .findById(messageId)
            .orElseThrow(() ->
                new RuntimeException("Message not found"));

        if (!msg.getSender().getId().equals(user.getId()))
            throw new RuntimeException("Not authorized");

        msg.setContent(newContent);
        msg.setIsEdited(true);
        msg.setEditedAt(LocalDateTime.now());
        groupMessageRepository.save(msg);
        return mapToMessageResponse(msg);
    }
    
    public GroupMessageResponse sharePortfolio(String token,
            Long groupId, Map<String, Object> data) {
        User user = getUserFromToken(token);
        Group group = groupRepository.findById(groupId)
            .orElseThrow(() -> new RuntimeException("Group not found"));
        assertMember(groupId, user.getId());

        if (Boolean.TRUE.equals(group.getOnlyAdminsCanSend())
                && !groupMemberRepository.isAdmin(groupId, user.getId()))
            throw new RuntimeException("Only admins can send messages");

        String content;
        try {
            content = new ObjectMapper().writeValueAsString(data);
        } catch (Exception e) {
            content = "{}";
        }

        GroupMessage msg = GroupMessage.builder()
            .group(group)
            .sender(user)
            .content(content)
            .messageType("PORTFOLIO")
            .isDeleted(false)
            .isEdited(false)
            .build();
        groupMessageRepository.save(msg);

        GroupMessageResponse resp = mapToMessageResponse(msg);
        resp.setEventType("MESSAGE");

        // ── Broadcast to group topic (so active members see it) ──
        messagingTemplate.convertAndSend(
            "/topic/group/" + groupId, resp);

        // ── Broadcast to each member's inbox (so group list updates) ──
        getMemberIds(groupId).forEach(memberId ->
            messagingTemplate.convertAndSend(
                "/topic/user/" + memberId + "/inbox", resp));

        return resp;
    }

    @Transactional
    public void deleteMessage(String token,
            Long messageId, boolean forEveryone) {
        User user = getUserFromToken(token);
        GroupMessage msg = groupMessageRepository
            .findById(messageId)
            .orElseThrow(() ->
                new RuntimeException("Message not found"));

        boolean isOwner = msg.getSender().getId()
            .equals(user.getId());
        boolean isAdmin = groupMemberRepository.isAdmin(
            msg.getGroup().getId(), user.getId());
        boolean isMember = groupMemberRepository.existsByGroupIdAndUserId(
            msg.getGroup().getId(), user.getId());

        // Delete for everyone: only owner or admin
        if (forEveryone && !isOwner && !isAdmin)
            throw new RuntimeException("Not authorized");

        // Delete for me: any group member can do this
        if (!forEveryone && !isMember)
            throw new RuntimeException("Not a member of this group");

        if (forEveryone) {
            msg.setIsDeleted(true);
            msg.setDeletedForEveryone(true);
            groupMessageRepository.save(msg);
        } else {
            messageDeleteRepository.save(
                GroupMessageDelete.builder()
                    .message(msg).user(user).build());
        }
    }

    public void markAsRead(String token, Long groupId) {
        User user = getUserFromToken(token);
        assertMember(groupId, user.getId());

        // Use upsert (your existing working query)
        messageReadRepository.upsertLastRead(
            groupId, user.getId(), LocalDateTime.now());

        // Fetch back the saved record to get exact timestamp
        LocalDateTime readAt = messageReadRepository
            .findByGroupIdAndUserId(groupId, user.getId())
            .map(r -> r.getLastReadAt())
            .orElse(LocalDateTime.now());

        // Broadcast GROUP_READ to all OTHER members
        Map<String, Object> event = new HashMap<>();
        event.put("eventType", "GROUP_READ");
        event.put("groupId", groupId);
        event.put("userId", user.getId());
        event.put("username", user.getUsername());
        event.put("lastReadAt", readAt.toString());

        // Include profilePictureUrl so frontend can show avatar instantly
        userProfileRepository.findByUserId(user.getId())
            .ifPresent(p -> event.put("profilePictureUrl",
                p.getProfilePictureUrl() != null
                    ? p.getProfilePictureUrl() : ""));

        groupMemberRepository
            .findByGroupIdOrderByRoleDesc(groupId)
            .stream()
            .filter(m -> !m.getUser().getId().equals(user.getId()))
            .forEach(m ->
                messagingTemplate.convertAndSend(
                    "/topic/user/" + m.getUser().getId() + "/inbox",
                    event));
    }   
    
    
    public List<Map<String, Object>> getGroupReadStatus(
            String token, Long groupId) {
        User currentUser = getUserFromToken(token);
        assertMember(groupId, currentUser.getId());

        return groupMemberRepository
            .findByGroupIdOrderByRoleDesc(groupId)
            .stream()
            // exclude the current user themselves
            .filter(m -> !m.getUser().getId()
                .equals(currentUser.getId()))
            .map(m -> {
                UserProfile profile = userProfileRepository
                    .findByUserId(m.getUser().getId())
                    .orElse(new UserProfile());
                Map<String, Object> result = new HashMap<>();
                result.put("userId", m.getUser().getId());
                result.put("username", m.getUser().getUsername());
                result.put("profilePictureUrl",
                    profile.getProfilePictureUrl());
                // lastReadAt — null if never read
                messageReadRepository
                    .findByGroupIdAndUserId(groupId, m.getUser().getId())
                    .ifPresent(r -> result.put("lastReadAt",
                        r.getLastReadAt().toString()));
                return result;
            })
            .collect(Collectors.toList());
    }

    // ── Helper methods for WS controller ──────────────
    public Long getGroupIdOfMessage(Long messageId) {
        return groupMessageRepository.findById(messageId)
            .map(m -> m.getGroup().getId()).orElse(null);
    }

    public List<Long> getMemberIds(Long groupId) {
        return groupMemberRepository
            .findByGroupIdOrderByRoleDesc(groupId)
            .stream()
            .map(m -> m.getUser().getId())
            .collect(Collectors.toList());
    }

    // ── File save helper ───────────────────────────────
    private String saveFile(MultipartFile file,
            String folder) throws IOException {
        String originalName = file.getOriginalFilename();
        String cleanName = originalName != null
            ? originalName.replaceAll("[^a-zA-Z0-9._-]", "_")
            : "file";
        String fileName = UUID.randomUUID() + "_" + cleanName;
        Path path = Paths.get(UPLOAD_DIR + folder);
        if (!Files.exists(path)) Files.createDirectories(path);
        Files.copy(file.getInputStream(),
            path.resolve(fileName),
            StandardCopyOption.REPLACE_EXISTING);
        return "/uploads/" + folder + "/" + fileName;
    }
    
    private void broadcastAndSaveSystemMessage(Long groupId, String content) {
        Group group = groupRepository.findById(groupId).orElse(null);
        if (group == null) return;

        User sender = groupMemberRepository
            .findByGroupIdOrderByRoleDesc(groupId)
            .stream()
            .filter(m -> "ADMIN".equals(m.getRole()))
            .map(GroupMember::getUser)
            .findFirst()
            .orElseGet(() -> groupMemberRepository
                .findByGroupIdOrderByRoleDesc(groupId)
                .stream()
                .map(GroupMember::getUser)
                .findFirst()
                .orElse(null));

        if (sender == null) return;

        GroupMessage sysMsg = GroupMessage.builder()
            .group(group)
            .sender(sender)
            .content(content)
            .messageType("SYSTEM")
            .isDeleted(false)
            .isEdited(false)
            .build();
        groupMessageRepository.save(sysMsg);

        GroupMessageResponse resp = mapToMessageResponse(sysMsg);
        resp.setEventType("MESSAGE");

        messagingTemplate.convertAndSend("/topic/group/" + groupId, resp);
    }
    // ── Mappers ────────────────────────────────────────
    
    private GroupJoinRequestResponse mapToJoinRequestResponse(
        GroupJoinRequest req) {
        UserProfile profile = userProfileRepository
            .findByUserId(req.getUser().getId())
            .orElse(new UserProfile());
        return GroupJoinRequestResponse.builder()
            .id(req.getId())
            .groupId(req.getGroup().getId())
            .groupName(req.getGroup().getName())
            .userId(req.getUser().getId())
            .username(req.getUser().getUsername())
            .fullName(profile.getFullName())
            .profilePictureUrl(profile.getProfilePictureUrl())
            .status(req.getStatus())
            .requestedAt(req.getRequestedAt())
            .build();
    }
    
    private String getPortfolioReplyPreview(String content) {
        try {
            com.fasterxml.jackson.databind.JsonNode node =
                new com.fasterxml.jackson.databind.ObjectMapper()
                    .readTree(content);
            String t = node.has("title") ? node.get("title").asText() : null;
            return "🚀 " + (t != null && !t.isEmpty() ? t : "Shared a portfolio");
        } catch (Exception e) {
            return "🚀 Shared a portfolio";
        }
    }
    
    private GroupResponse mapToGroupResponse(
            Group group, User currentUser) {
        boolean isMember = groupMemberRepository
            .existsByGroupIdAndUserId(
                group.getId(), currentUser.getId());
        boolean isAdmin = isMember && groupMemberRepository
            .isAdmin(group.getId(), currentUser.getId());

        System.out.println("[mapToGroupResponse] groupId=" + group.getId()
            + " userId=" + currentUser.getId()
            + " isMember=" + isMember
            + " isAdmin=" + isAdmin);

        String role = isMember
            ? (isAdmin ? "ADMIN" : "MEMBER") : null;

        // ← Replace old hasPendingRequest with full request check
        boolean hasPendingRequest = false;
        boolean isRejected = false;

        if (!isMember) {
            Optional<GroupJoinRequest> existingReq =
                joinRequestRepository.findByGroupIdAndUserId(
                    group.getId(), currentUser.getId());
            if (existingReq.isPresent()) {
                String reqStatus = existingReq.get().getStatus();
                hasPendingRequest = "PENDING".equals(reqStatus);
                isRejected = "REJECTED".equals(reqStatus);
            }
        }

        long memberCount = groupMemberRepository
            .countByGroupId(group.getId());
        long unreadCount = isMember
            ? groupMessageRepository.countUnreadMessages(
                group.getId(), currentUser.getId()) : 0;

        Optional<GroupMessage> lastMsg = groupMessageRepository
            .findLastMessage(group.getId());

        return GroupResponse.builder()
            .id(group.getId())
            .name(group.getName())
            .description(group.getDescription())
            .avatarUrl(group.getAvatarUrl())
            .creatorId(group.getCreator() != null
                ? group.getCreator().getId() : null)
            .creatorUsername(group.getCreator() != null
                ? group.getCreator().getUsername() : null)
            .maxMembers(group.getMaxMembers())
            .isPrivate(group.getIsPrivate())
            .onlyAdminsCanSend(group.getOnlyAdminsCanSend())
            .onlyAdminsCanAdd(group.getOnlyAdminsCanAdd())
            .createdAt(group.getCreatedAt())
            .inviteCode(isMember ? group.getInviteCode() : null)
            .isMember(isMember)
            .isAdmin(isAdmin)
            .currentUserRole(role)
            .hasPendingRequest(hasPendingRequest)
            .isRejected(isRejected)          // ← ADD
            .memberCount(memberCount)
            .unreadCount(unreadCount)
            .lastMessage(isMember ? lastMsg.map(m -> {
                if (Boolean.TRUE.equals(m.getDeletedForEveryone()))
                    return "This message was deleted";
                switch (m.getMessageType() != null ? m.getMessageType() : "TEXT") {
                    case "IMAGE": return "📷 Image";
                    case "VIDEO": return "🎥 Video";
                    case "FILE":  return "📎 File";
                    case "POST":  return "Shared a post";
                    case "SYSTEM": return m.getContent();
                    case "PORTFOLIO": {
                        try {
                            com.fasterxml.jackson.databind.JsonNode node =
                                new com.fasterxml.jackson.databind.ObjectMapper()
                                    .readTree(m.getContent());
                            String title = node.has("title")
                                ? node.get("title").asText() : null;
                            return "🚀 " + (title != null && !title.isEmpty()
                                ? title : "Shared a portfolio");
                        } catch (Exception e) {
                            return "🚀 Shared a portfolio";
                        }
                    }
                    default: return m.getContent();
                }
            }).orElse("No messages yet") : null)
            .lastMessageTime(isMember
                ? lastMsg.map(GroupMessage::getTimestamp).orElse(null)
                : null)
            .build();
    }

    private GroupMemberResponse mapToMemberResponse(
            GroupMember member) {
        UserProfile profile = userProfileRepository
            .findByUserId(member.getUser().getId())
            .orElse(new UserProfile());
        return GroupMemberResponse.builder()
            .id(member.getId())
            .userId(member.getUser().getId())
            .username(member.getUser().getUsername())
            .fullName(profile.getFullName())
            .profilePictureUrl(profile.getProfilePictureUrl())
            .role(member.getRole())
            .nickname(member.getNickname())
            .muted(member.getMuted())
            .mutedUntil(member.getMutedUntil())
            .joinedAt(member.getJoinedAt())
            .isVerified(profile.getIsVerified() != null
            ? profile.getIsVerified() : false)
            .build();
    }
    
    private String stripCaption(String content) {
        if (content == null) return null;
        if (content.startsWith("%%CAPTION%%")) {
            int end = content.indexOf("%%ENDCAPTION%%");
            if (end != -1) return content.substring(end + 14).trim();
        }
        return content;
    }

    @Transactional
    public GroupMessageResponse mapToMessageResponse(
            GroupMessage msg) {
        UserProfile senderProfile = userProfileRepository
            .findByUserId(msg.getSender().getId())
            .orElse(new UserProfile());

        GroupMessageResponse.GroupMessageResponseBuilder b =
            GroupMessageResponse.builder()
                .id(msg.getId())
                .groupId(msg.getGroup().getId())
                .senderId(msg.getSender().getId())
                .senderUsername(msg.getSender().getUsername())
                .senderProfilePicture(
                    senderProfile.getProfilePictureUrl())
                .content(Boolean.TRUE.equals(
                    msg.getDeletedForEveryone())
                    ? "This message was deleted"
                    : msg.getContent())
                .messageType(msg.getMessageType())
                .mediaUrl(msg.getMediaUrl())
                .mediaType(msg.getMediaType())
                .isDeleted(msg.getIsDeleted())
                .deletedForEveryone(msg.getDeletedForEveryone())
                .isEdited(msg.getIsEdited())
                .editedAt(msg.getEditedAt())
                .timestamp(msg.getTimestamp());

        if (msg.getReplyTo() != null) {
            GroupMessage r = msg.getReplyTo();
            b.replyToId(r.getId())
             .replyToSenderUsername(r.getSender().getUsername())
            .replyToContent(Boolean.TRUE.equals(r.getDeletedForEveryone())
                ? "This message was deleted"
                : "IMAGE".equals(r.getMessageType()) ? "📷 Image"
                : "VIDEO".equals(r.getMessageType()) ? "🎥 Video"
                : "FILE".equals(r.getMessageType())  ? "📎 " + r.getContent()
                : "POST".equals(r.getMessageType())  ? "Shared a post"
                : "PORTFOLIO".equals(r.getMessageType())
                    ? getPortfolioReplyPreview(r.getContent())
                    : r.getContent());
        }

        if ("POST".equals(msg.getMessageType())
                && msg.getSharedPost() != null) {
            Post post = msg.getSharedPost();
            UserProfile postOwner = userProfileRepository
                .findByUserId(post.getUser().getId())
                .orElse(new UserProfile());
            List<String> imgs = postImageRepository
                .findByPostIdOrderByDisplayOrderAsc(post.getId())
                .stream().map(PostImage::getImageUrl)
                .collect(Collectors.toList());
            b.sharedPostId(post.getId())
             .sharedPostContent(stripCaption(post.getContent()))
             .sharedPostType(post.getPostType())
             .sharedPostUsername(post.getUser().getUsername())
             .sharedPostImageUrls(imgs);
        }

        return b.build();
    }
}

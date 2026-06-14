/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.repository;

import com.coderscollab.coderscollab_backend.entity.User;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByEmail(String email);

    Optional<User> findByUsername(String username);

    boolean existsByEmail(String email);

    boolean existsByUsername(String username);
    List<User> findByUsernameContainingIgnoreCase(String username);
    
    


    @Query("SELECT u FROM User u WHERE " +
        "LOWER(u.username) LIKE LOWER(CONCAT('%',:q,'%')) OR " +
        "LOWER(u.email) LIKE LOWER(CONCAT('%',:q,'%')) " +
        "ORDER BY u.createdAt DESC")
    List<User> searchUsers(@Param("q") String q,
        Pageable pageable);

    @Query("SELECT u FROM User u ORDER BY u.createdAt DESC")
    List<User> findAllByOrderByCreatedAtDesc(Pageable pageable);


    
    java.util.Optional<User> findByOauthIdAndOauthProvider(
    String oauthId, String oauthProvider);
    
    @Query("SELECT COUNT(u) FROM User u WHERE u.isBanned = true")
    long countByIsBannedTrue();


    @Query(value = "SELECT DATE(created_at) as day, COUNT(*) as cnt " +
        "FROM users WHERE created_at > :after " +
        "GROUP BY DATE(created_at) ORDER BY day",
        nativeQuery = true)
    List<Object[]> getDailySignups(@Param("after") LocalDateTime after);

    @Query(value = "SELECT u.id, u.username, COUNT(p.id) as post_count, " +
        "up.profile_picture_url, up.is_verified " +
        "FROM users u " +
        "LEFT JOIN posts p ON p.user_id = u.id " +
        "LEFT JOIN user_profiles up ON up.user_id = u.id " +
        "GROUP BY u.id, u.username, up.profile_picture_url, up.is_verified " +
        "ORDER BY post_count DESC LIMIT :limit",
        nativeQuery = true)
    List<Object[]> findMostActiveUsers(@Param("limit") int limit);

    @Query("SELECT COUNT(u) FROM User u WHERE u.createdAt > :after")
    long countUsersCreatedAfter(@Param("after") LocalDateTime after);

    @Query("SELECT COUNT(f) FROM Follower f WHERE f.following.id = :userId")
    long countFollowers(@Param("userId") Long userId);
    
    java.util.Optional<User> findByResetToken(String resetToken);
    
    List<User> findByRole(String role);
    
}

/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.repository;

import com.coderscollab.coderscollab_backend.entity.Post;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PostRepository extends JpaRepository<Post, Long> {

    List<Post> findAllByOrderByCreatedAtDesc();

    List<Post> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Post> findByVisibilityOrderByCreatedAtDesc(String visibility);
    
    
    @Query("SELECT COUNT(p) FROM Post p WHERE p.createdAt > :after")
    long countPostsCreatedAfter(@Param("after") LocalDateTime after);

    @Query(value = "SELECT DATE(created_at) as day, COUNT(*) as count " +
        "FROM posts WHERE created_at > :after " +
        "GROUP BY DATE(created_at) ORDER BY day",
        nativeQuery = true)
    List<Object[]> getDailyPosts(@Param("after") LocalDateTime after);

    @Query("SELECT p FROM Post p ORDER BY p.createdAt DESC")
    List<Post> findAllPostsPaged(Pageable pageable);

    @Query("SELECT p FROM Post p WHERE " +
        "LOWER(p.content) LIKE LOWER(CONCAT('%',:q,'%')) " +
        "ORDER BY p.createdAt DESC")
    List<Post> searchPosts(@Param("q") String q,
        Pageable pageable);

    @Query("SELECT p FROM Post p WHERE p.isPinned = true ORDER BY p.createdAt DESC")
    List<Post> findPinnedPostsPaged(Pageable pageable);
    
    @Query("SELECT p FROM Post p WHERE p.isFeatured = true ORDER BY p.createdAt DESC")
    List<Post> findFeaturedPostsPaged(Pageable pageable);

    long countByIsPinnedTrue();

    @Query("SELECT COUNT(p) FROM Post p WHERE p.user.id = :userId")
    long countByUserId(@Param("userId") Long userId);

    @Query(value = "SELECT p.id, p.content, COUNT(l.id) as likes " +
           "FROM posts p LEFT JOIN likes l ON l.post_id = p.id " +
           "GROUP BY p.id, p.content " +
           "ORDER BY likes DESC LIMIT :limit",
           nativeQuery = true)
       List<Object[]> findTopByLikes(@Param("limit") int limit);

       @Query(value = "SELECT COUNT(*) FROM likes WHERE post_id = :postId",
           nativeQuery = true)
       long countLikes(@Param("postId") Long postId);
       
       long countByUserIdAndIsPinnedTrue(Long userId);
       
       List<Post> findByIsFeaturedTrueOrderByCreatedAtDesc();
}

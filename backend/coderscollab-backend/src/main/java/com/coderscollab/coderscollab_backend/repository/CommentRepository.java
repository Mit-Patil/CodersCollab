    /*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.repository;

import com.coderscollab.coderscollab_backend.entity.Comment;
import com.coderscollab.coderscollab_backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CommentRepository extends JpaRepository<Comment, Long> {

    List<Comment> findByPostIdOrderByCreatedAtAsc(Long postId);

    List<Comment> findByPostIdAndParentIsNullOrderByCreatedAtAsc(
            Long postId);
    List<Comment> findByUserOrderByCreatedAtDesc(User user);
    
    List<Comment> findByPostId(Long postId);
    
    @Query("SELECT c FROM Comment c WHERE c.parent.id = :parentId")
    List<Comment> findByParentId(@Param("parentId") Long parentId);

long countByPostId(Long postId);

    @Query("SELECT c FROM Comment c ORDER BY c.createdAt DESC")
    List<Comment> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("SELECT c FROM Comment c WHERE " +
        "LOWER(c.content) LIKE LOWER(CONCAT('%',:q,'%')) " +
        "ORDER BY c.createdAt DESC")
    List<Comment> searchComments(@Param("q") String q, Pageable pageable);
}

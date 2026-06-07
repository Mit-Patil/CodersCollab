/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Interface.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.repository;

import com.coderscollab.coderscollab_backend.entity.PortfolioProject;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface PortfolioProjectRepository
        extends JpaRepository<PortfolioProject, Long> {

    // All projects for a user (for the owner editing their portfolio)
    List<PortfolioProject> findByUserIdOrderByDisplayOrderAsc(Long userId);

    // Only published projects (for public portfolio page)
    List<PortfolioProject> findByUserIdAndPublishedTrueOrderByDisplayOrderAsc(Long userId);

    // Find by user and id (for ownership check)
    @Query("SELECT p FROM PortfolioProject p WHERE p.id = :id AND p.user.id = :userId")
    java.util.Optional<PortfolioProject> findByIdAndUserId(
            @Param("id") Long id, @Param("userId") Long userId);
}

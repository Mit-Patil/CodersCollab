/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.filter;

import com.coderscollab.coderscollab_backend.entity.User;
import com.coderscollab.coderscollab_backend.repository.UserRepository;
import com.coderscollab.coderscollab_backend.security.CustomUserDetailsService;
import com.coderscollab.coderscollab_backend.security.JwtUtil;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
public class JwtFilter extends OncePerRequestFilter {

    private final JwtUtil jwtUtil;
    private final CustomUserDetailsService userDetailsService;
    private final UserRepository userRepository;  // ← ADD THIS

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain)
            throws ServletException, IOException {
        try {
            String authHeader = request.getHeader("Authorization");
            if (authHeader == null
                    || !authHeader.startsWith("Bearer ")) {
                filterChain.doFilter(request, response);
                return;
            }

            String token = authHeader.substring(7);

            if (!jwtUtil.isTokenValid(token)) {
                response.setStatus(
                    HttpServletResponse.SC_UNAUTHORIZED);
                return;
            }

            String email = jwtUtil.extractEmail(token);

            // ── Ban check ──────────────────────────────
            if (email != null) {
                User dbUser = userRepository
                    .findByEmail(email).orElse(null);
                if (dbUser != null
                        && Boolean.TRUE.equals(
                            dbUser.getIsBanned())) {
                    if (dbUser.getBannedUntil() == null
                            || dbUser.getBannedUntil()
                            .isAfter(LocalDateTime.now())) {
                        // Still banned
                        response.setStatus(403);
                        response.setContentType(
                            "application/json");
                        response.getWriter().write(
                            "{\"message\":\"Account suspended\"}");
                        return;
                    } else {
                        // Ban expired — auto unban
                        dbUser.setIsBanned(false);
                        dbUser.setBanReason(null);
                        dbUser.setBannedUntil(null);
                        userRepository.save(dbUser);
                    }
                }
            }
            // ──────────────────────────────────────────

            if (email != null && SecurityContextHolder
                    .getContext().getAuthentication() == null) {
                UserDetails userDetails = userDetailsService
                    .loadUserByUsername(email);
                UsernamePasswordAuthenticationToken authToken =
                    new UsernamePasswordAuthenticationToken(
                        userDetails, null,
                        userDetails.getAuthorities());
                authToken.setDetails(
                    new WebAuthenticationDetailsSource()
                        .buildDetails(request));
                SecurityContextHolder.getContext()
                    .setAuthentication(authToken);
            }
        } catch (Exception e) {
            logger.error("JWT Filter error: " + e.getMessage());
        }
        filterChain.doFilter(request, response);
    }
}
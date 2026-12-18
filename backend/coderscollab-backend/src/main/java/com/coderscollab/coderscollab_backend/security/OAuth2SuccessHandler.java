/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.security;

import org.springframework.beans.factory.annotation.Value;

import com.coderscollab.coderscollab_backend.entity.User;
import com.coderscollab.coderscollab_backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;

@Component
@RequiredArgsConstructor
public class OAuth2SuccessHandler
        extends SimpleUrlAuthenticationSuccessHandler {

    @Value("${app.frontend-url}")
    private String frontendUrl;


    private final JwtUtil jwtUtil;
    private final UserRepository userRepository;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request,
            HttpServletResponse response, Authentication authentication)
            throws IOException {

        OAuth2User oAuth2User = (OAuth2User) authentication.getPrincipal();

        String email = oAuth2User.getAttribute("email");
        if (email == null) {
            Object id = oAuth2User.getAttribute("id");
            email = id + "@github.oauth";
        }

        // FIX: don't use orElseThrow with lambda in IOException context
        final String finalEmail = email;
        java.util.Optional<User> userOpt = userRepository.findByEmail(finalEmail);

        if (userOpt.isEmpty()) {
            response.sendRedirect(frontendUrl + "/login?error=user_not_found");
            return;
        }

        User user = userOpt.get();
        if (Boolean.TRUE.equals(user.getIsBanned())) {
            if (user.getBannedUntil() == null) {
                String redirectUrl = frontendUrl + "/login"
                    + "?banned=permanent"
                    + "&reason=" + java.net.URLEncoder.encode(
                        user.getBanReason() != null ? user.getBanReason() : "",
                        "UTF-8")
                    + "&userid=" + user.getId();
                getRedirectStrategy().sendRedirect(request, response, redirectUrl);
                return;
            } else if (user.getBannedUntil().isAfter(java.time.LocalDateTime.now())) {
                String redirectUrl = frontendUrl + "/login"
                    + "?banned=temporary"
                    + "&until=" + user.getBannedUntil().toString()
                    + "&reason=" + java.net.URLEncoder.encode(
                        user.getBanReason() != null ? user.getBanReason() : "",
                        "UTF-8")
                    + "&userid=" + user.getId();
                getRedirectStrategy().sendRedirect(request, response, redirectUrl);
                return;
            } else {
                user.setIsBanned(false);
                user.setBanReason(null);
                user.setBannedUntil(null);
                userRepository.save(user);
            }
        }
        String token = jwtUtil.generateToken(user.getEmail());
        String redirectUrl = Boolean.FALSE.equals(user.getUsernameSet())
            ? frontendUrl + "/complete-profile?token=" + token
            : frontendUrl + "/home?token=" + token;
        getRedirectStrategy().sendRedirect(request, response, redirectUrl);
    }
}

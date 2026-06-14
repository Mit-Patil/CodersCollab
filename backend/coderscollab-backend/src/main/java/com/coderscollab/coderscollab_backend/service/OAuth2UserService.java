/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */

/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.service;

import com.coderscollab.coderscollab_backend.entity.User;
import com.coderscollab.coderscollab_backend.entity.UserProfile;
import com.coderscollab.coderscollab_backend.repository.UserProfileRepository;
import com.coderscollab.coderscollab_backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;



import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;
    private final UserProfileRepository userProfileRepository;
    private final PasswordEncoder passwordEncoder;
    private final EmailService emailService;

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) {
        OAuth2User oAuth2User = super.loadUser(userRequest);
        String provider = userRequest.getClientRegistration()
            .getRegistrationId().toUpperCase(); // GITHUB or GOOGLE

        String email    = extractEmail(oAuth2User, provider);
        String oauthId  = extractId(oAuth2User, provider);
        String fullName = extractName(oAuth2User, provider);
        String avatar   = extractAvatar(oAuth2User, provider);

        // Find existing user by email or oauthId
        User user = userRepository.findByEmail(email)
            .orElseGet(() -> userRepository
                .findByOauthIdAndOauthProvider(oauthId, provider)
                .orElse(null));

        if (user == null) {
            String tempUsername = generateTempUsername(email, provider);
            user = User.builder()
                .email(email)
                .username(tempUsername)
                .password(passwordEncoder.encode(UUID.randomUUID().toString()))
                .role("USER")
                .isPrivate(false)
                .oauthProvider(provider)
                .oauthId(oauthId)
                .usernameSet(false) // must complete profile
                .build();
            userRepository.save(user);

            // Create profile with name and avatar from OAuth
            UserProfile profile = UserProfile.builder()
                .user(user)
                .fullName(fullName)
                .profilePictureUrl(avatar)
                .availableForCollab(true)
                .build();
            userProfileRepository.save(profile);

            if (!email.endsWith("@github.oauth")) {
                try {
                    emailService.sendWelcomeEmail(email, tempUsername);
                } catch (Exception ignored) { }
            }
        }else if (user.getOauthProvider() == null) {
            // Existing email/password user linking OAuth
            user.setOauthProvider(provider);
            user.setOauthId(oauthId);
            userRepository.save(user);
        }

        return oAuth2User;
    }

    private String extractEmail(OAuth2User user, String provider) {
        if ("GITHUB".equals(provider)) {
            Object email = user.getAttribute("email");
            if (email != null) return email.toString();
            // GitHub sometimes hides email — use id-based fallback
            return user.getAttribute("id") + "@github.oauth";
        }
        return user.getAttribute("email");
    }

    private String extractId(OAuth2User user, String provider) {
        if ("GITHUB".equals(provider)) {
            return user.getAttribute("id").toString();
        }
        return user.getAttribute("sub");
    }

    private String extractName(OAuth2User user, String provider) {
        if ("GITHUB".equals(provider)) {
            return user.getAttribute("name");
        }
        return user.getAttribute("name");
    }

    private String extractAvatar(OAuth2User user, String provider) {
        if ("GITHUB".equals(provider)) {
            return user.getAttribute("avatar_url");
        }
        return user.getAttribute("picture");
    }

    private String generateTempUsername(String email, String provider) {
        // Generate a unique temp username — user will replace this
        String base = email.split("@")[0]
            .replaceAll("[^a-zA-Z0-9]", "")
            .toLowerCase();
        if (base.length() < 3) base = "user" + base;

        String candidate = base;
        int i = 1;
        while (userRepository.existsByUsername(candidate)) {
            candidate = base + i++;
        }
        return candidate;
    }
}

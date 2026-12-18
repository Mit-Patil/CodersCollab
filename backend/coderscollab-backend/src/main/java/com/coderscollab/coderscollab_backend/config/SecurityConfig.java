/*
 * Click nbfs://nbhost/SystemFileSystem/Templates/Licenses/license-default.txt to change this license
 * Click nbfs://nbhost/SystemFileSystem/Templates/Classes/Class.java to edit this template
 */



/**
 *
 * @author Mit
 */
package com.coderscollab.coderscollab_backend.config;

import org.springframework.beans.factory.annotation.Value;

import com.coderscollab.coderscollab_backend.filter.JwtFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.*;
import org.springframework.security.config.annotation.authentication.configuration.*;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import java.util.List;
import com.coderscollab.coderscollab_backend.security.OAuth2SuccessHandler;
import com.coderscollab.coderscollab_backend.service.OAuth2UserService;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig implements WebMvcConfigurer {

    @Value("${app.frontend-url}")
    private String frontendUrl;


    private final JwtFilter jwtFilter;
    private final OAuth2UserService oAuth2UserService;
    private final OAuth2SuccessHandler oAuth2SuccessHandler;

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
            .cors(cors -> cors.configurationSource(corsConfigurationSource()))
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session
                // FIX: OAuth2 needs sessions for the redirect flow
                // Keep STATELESS for API but allow OAuth2 to use sessions
                .sessionCreationPolicy(SessionCreationPolicy.IF_REQUIRED))
            .authorizeHttpRequests(auth -> auth
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/api/auth/**").permitAll()
                // FIX: allow OAuth2 endpoints
                .requestMatchers("/oauth2/**").permitAll()
                .requestMatchers("/login/oauth2/**").permitAll()
                .requestMatchers("/uploads/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/follow/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/profile/explore").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/posts").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/posts/**").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/posts/*/comments").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/profile/*").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/posts/user/*").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/posts/*/like/status").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/posts").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/posts/image").authenticated()
                .requestMatchers(HttpMethod.PUT, "/api/posts/**").authenticated()
                .requestMatchers(HttpMethod.DELETE, "/api/posts/**").authenticated()
                .requestMatchers(HttpMethod.GET,    "/api/groups/**").authenticated()
                .requestMatchers(HttpMethod.POST,   "/api/groups/**").authenticated()
                .requestMatchers(HttpMethod.PUT,    "/api/groups/**").authenticated()
                .requestMatchers(HttpMethod.DELETE, "/api/groups/**").authenticated()
                .requestMatchers("/uploads/chat-media/**").permitAll()
                .requestMatchers("/api/messages/**").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/portfolio/user/**").permitAll()
                .requestMatchers("/api/portfolio/**").authenticated()
                .requestMatchers("/ws/**").permitAll()
                .requestMatchers("/api/notifications/**").authenticated()
                .requestMatchers("/api/auth/logout").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/posts/comments/my").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/posts/liked").authenticated()
                .requestMatchers(HttpMethod.GET, "/api/posts/my").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/reports").authenticated()
                .requestMatchers(HttpMethod.POST, "/api/reports/appeal").permitAll()
                    .requestMatchers(HttpMethod.POST,
                "/api/reports").authenticated()
                .anyRequest().authenticated()
            )
            .logout(logout -> logout
                .logoutUrl("/api/auth/logout")
                .invalidateHttpSession(true)
                .deleteCookies("JSESSIONID")
                .logoutSuccessHandler((req, res, auth) -> {
                    res.setStatus(200);
                })
            )
            .addFilterBefore(jwtFilter, UsernamePasswordAuthenticationFilter.class)
            .oauth2Login(oauth -> oauth
                .userInfoEndpoint(u -> u.userService(oAuth2UserService))
                .successHandler(oAuth2SuccessHandler)
            );

        return http.build();
    }
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of(frontendUrl));
        config.setAllowedMethods(List.of("GET","POST","PUT",
                "DELETE","OPTIONS","PATCH"));
        config.setAllowedHeaders(List.of("*"));
        config.setAllowCredentials(true);
        config.setExposedHeaders(List.of("Authorization"));
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }


    @Bean
    public AuthenticationManager authenticationManager(
            AuthenticationConfiguration config) throws Exception {
        return config.getAuthenticationManager();
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/**")
            .addResourceLocations(
                "file:uploads/");
    }
}
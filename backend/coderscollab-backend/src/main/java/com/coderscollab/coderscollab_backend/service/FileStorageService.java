package com.coderscollab.coderscollab_backend.service;

import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import java.util.UUID;

/**
 * The only class that knows where uploaded files live.
 * With Cloudinary keys set it stores files there and returns the https URL.
 * Without keys (local development) it falls back to the uploads/ folder.
 */
@Service
public class FileStorageService {

    private final Cloudinary cloudinary;

    public FileStorageService(
            @Value("${cloudinary.cloud-name:}") String cloudName,
            @Value("${cloudinary.api-key:}") String apiKey,
            @Value("${cloudinary.api-secret:}") String apiSecret) {
        boolean configured = !cloudName.isBlank() && !apiKey.isBlank() && !apiSecret.isBlank();
        this.cloudinary = configured
                ? new Cloudinary(ObjectUtils.asMap(
                        "cloud_name", cloudName, "api_key", apiKey,
                        "api_secret", apiSecret, "secure", true))
                : null;
        System.out.println("File storage: " + (configured ? "Cloudinary" : "local uploads/ folder"));
    }

    public String store(MultipartFile file, String folder) throws IOException {
        if (cloudinary != null) {
            Map<?, ?> result = cloudinary.uploader().upload(file.getBytes(), ObjectUtils.asMap(
                    "folder", "CodersCollab/" + folder,
                    "resource_type", "auto"));
            return (String) result.get("secure_url");
        }
        String original = file.getOriginalFilename();
        String clean = original != null ? original.replaceAll("[^a-zA-Z0-9._-]", "_") : "file";
        String fileName = UUID.randomUUID() + "_" + clean;
        Path dir = Paths.get("uploads", folder);
        Files.createDirectories(dir);
        Files.copy(file.getInputStream(), dir.resolve(fileName), StandardCopyOption.REPLACE_EXISTING);
        return "/uploads/" + folder + "/" + fileName;
    }

    /** Removes a local file. Files stored on Cloudinary are left in place. */
    public void delete(String url) {
        if (url == null || !url.startsWith("/uploads/")) return;
        try {
            Files.deleteIfExists(Paths.get("." + url));
        } catch (Exception ignored) { }
    }
}

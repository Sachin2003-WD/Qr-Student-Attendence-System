package com.mentormatrix.util;

import com.mentormatrix.constants.AppConstants;
import com.mentormatrix.exception.BadRequestException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.awt.image.BufferedImage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.UUID;
import javax.imageio.ImageIO;

@Component
public class FileUploadUtil {

    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(FileUploadUtil.class);

    @Value("${app.file.upload-dir:uploads}")
    private String uploadDir;

    public String saveFile(MultipartFile file, String subDir) {
        try {
            Path uploadPath = Paths.get(uploadDir, subDir);
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
                log.info("Created directories: {}", uploadPath);
            }

            String originalFilename = file.getOriginalFilename();
            String extension = ".png";
            if (originalFilename != null && originalFilename.contains(".")) {
                String rawExt = originalFilename.substring(originalFilename.lastIndexOf(".")).toLowerCase().trim();
                if (Arrays.asList(".jpg", ".jpeg", ".png", ".webp", ".gif").contains(rawExt)) {
                    extension = rawExt;
                }
            }

            String uniqueFilename = UUID.randomUUID().toString() + extension;
            Path filePath = uploadPath.resolve(uniqueFilename).normalize();
            if (!filePath.startsWith(uploadPath)) {
                throw new BadRequestException("Invalid file destination path.");
            }

            Files.copy(file.getInputStream(), filePath);
            log.info("Saved file: {}", filePath);

            return subDir + "/" + uniqueFilename;
        } catch (IOException e) {
            log.error("Could not save file", e);
            throw new BadRequestException("Could not save file: " + e.getMessage());
        }
    }

    public void deleteFile(String filePath) {
        try {
            if (filePath != null && !filePath.isEmpty()) {
                Path path = Paths.get(uploadDir, filePath);
                boolean deleted = Files.deleteIfExists(path);
                if (deleted) {
                    log.info("Deleted file: {}", path);
                } else {
                    log.warn("File not found for deletion: {}", path);
                }
            }
        } catch (IOException e) {
            log.error("Could not delete file: {}", filePath, e);
        }
    }

    public void validateImageFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("File is empty or null.");
        }

        if (file.getSize() > AppConstants.MAX_PROFILE_IMAGE_SIZE) {
            throw new BadRequestException("File size exceeds the maximum limit of 5MB.");
        }

        String contentType = file.getContentType();
        if (contentType == null || !Arrays.asList(AppConstants.ALLOWED_IMAGE_TYPES).contains(contentType)) {
            throw new BadRequestException("Invalid file type. Allowed types are: " + String.join(", ", AppConstants.ALLOWED_IMAGE_TYPES));
        }

        try (InputStream is = file.getInputStream()) {
            BufferedImage decodedImage = ImageIO.read(is);
            if (decodedImage == null || decodedImage.getWidth() <= 0 || decodedImage.getHeight() <= 0) {
                throw new BadRequestException("Uploaded file is not a valid decodable image.");
            }
        } catch (IOException e) {
            throw new BadRequestException("Failed to verify image content: " + e.getMessage());
        }
    }
}

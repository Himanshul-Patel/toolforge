package dev.himanshul.toolforge.service;

import dev.himanshul.toolforge.dto.Base64ImageEncodeResponse;
import dev.himanshul.toolforge.dto.Base64TextResponse;
import dev.himanshul.toolforge.exception.EmptyBase64InputException;
import dev.himanshul.toolforge.exception.InvalidBase64Exception;
import dev.himanshul.toolforge.exception.PayloadTooLargeException;
import dev.himanshul.toolforge.exception.UnsupportedFileTypeException;
import dev.himanshul.toolforge.service.FileTypeDetector.DetectedFileType;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class Base64Service {

  private static final String UNSUPPORTED_TYPE_MESSAGE =
      "Unsupported file type. Supported formats: PNG, JPEG, GIF, WebP, and PDF.";

  private final FileTypeDetector fileTypeDetector;
  private final long maxImageSizeBytes;

  public Base64Service(
      FileTypeDetector fileTypeDetector,
      @Value("${app.limits.max-image-size:5242880}") long maxImageSizeBytes) {
    this.fileTypeDetector = fileTypeDetector;
    this.maxImageSizeBytes = maxImageSizeBytes;
  }

  public record DecodedFile(byte[] bytes, String mimeType, String extension) {}

  public Base64TextResponse encodeText(String input, boolean urlSafe) {
    if (input == null || input.isEmpty()) {
      throw new EmptyBase64InputException("input", "Input text must not be empty.");
    }

    byte[] bytes = input.getBytes(StandardCharsets.UTF_8);
    String encoded =
        urlSafe
            ? Base64.getUrlEncoder().encodeToString(bytes)
            : Base64.getEncoder().encodeToString(bytes);

    return new Base64TextResponse(encoded, urlSafe);
  }

  public Base64TextResponse decodeText(String input, boolean urlSafe) {
    if (input == null || input.trim().isEmpty()) {
      throw new EmptyBase64InputException("input", "Input Base64 must not be empty.");
    }

    String cleaned = stripWhitespace(input);
    if (!urlSafe && cleaned.length() % 4 != 0) {
      throw new InvalidBase64Exception(
          "input", "Invalid Base64 input: length must be a multiple of 4 (missing padding).");
    }
    byte[] decoded;
    try {
      decoded =
          urlSafe ? Base64.getUrlDecoder().decode(cleaned) : Base64.getDecoder().decode(cleaned);
    } catch (IllegalArgumentException e) {
      throw new InvalidBase64Exception("input", "Invalid Base64 input: " + e.getMessage());
    }

    return new Base64TextResponse(new String(decoded, StandardCharsets.UTF_8), urlSafe);
  }

  public Base64ImageEncodeResponse encodeFile(MultipartFile file) {
    if (file == null || file.isEmpty()) {
      throw new EmptyBase64InputException("file", "Uploaded file must not be empty.");
    }

    if (file.getSize() > maxImageSizeBytes) {
      throw new PayloadTooLargeException(file.getSize(), maxImageSizeBytes);
    }

    byte[] bytes;
    try {
      bytes = file.getBytes();
    } catch (IOException e) {
      throw new IllegalStateException("Failed to read uploaded file bytes.", e);
    }

    if (bytes.length == 0) {
      throw new EmptyBase64InputException("file", "Uploaded file must not be empty.");
    }
    if (bytes.length > maxImageSizeBytes) {
      throw new PayloadTooLargeException(bytes.length, maxImageSizeBytes);
    }

    DetectedFileType detected =
        fileTypeDetector
            .detect(bytes)
            .orElseThrow(() -> new UnsupportedFileTypeException("file", UNSUPPORTED_TYPE_MESSAGE));

    String base64 = Base64.getEncoder().encodeToString(bytes);
    String dataUri = "data:" + detected.mimeType() + ";base64," + base64;
    String fileName =
        file.getOriginalFilename() != null && !file.getOriginalFilename().isBlank()
            ? file.getOriginalFilename()
            : "file." + detected.extension();

    return new Base64ImageEncodeResponse(
        base64, dataUri, detected.mimeType(), detected.extension(), bytes.length, fileName);
  }

  public DecodedFile decodeFile(String input) {
    if (input == null || input.trim().isEmpty()) {
      throw new EmptyBase64InputException("input", "Input Base64 must not be empty.");
    }

    String payload = input.trim();
    if (payload.toLowerCase(Locale.ROOT).startsWith("data:")) {
      int commaIdx = payload.indexOf(',');
      if (commaIdx < 0) {
        throw new InvalidBase64Exception("input", "Invalid data URI: missing comma separator.");
      }
      String header = payload.substring(0, commaIdx).toLowerCase(Locale.ROOT);
      if (!header.endsWith(";base64")) {
        throw new InvalidBase64Exception(
            "input", "Invalid data URI: expected ';base64,' encoding prefix.");
      }
      payload = payload.substring(commaIdx + 1);
    }

    String cleaned = stripWhitespace(payload);
    if (cleaned.isEmpty()) {
      throw new EmptyBase64InputException("input", "Input Base64 payload must not be empty.");
    }
    if (cleaned.length() % 4 != 0) {
      throw new InvalidBase64Exception(
          "input", "Invalid Base64 input: length must be a multiple of 4 (missing padding).");
    }

    byte[] bytes;
    try {
      bytes = Base64.getDecoder().decode(cleaned);
    } catch (IllegalArgumentException e) {
      throw new InvalidBase64Exception("input", "Invalid Base64 input: " + e.getMessage());
    }

    if (bytes.length == 0) {
      throw new EmptyBase64InputException("input", "Decoded file payload is empty.");
    }
    if (bytes.length > maxImageSizeBytes) {
      throw new PayloadTooLargeException(bytes.length, maxImageSizeBytes);
    }

    DetectedFileType detected =
        fileTypeDetector
            .detect(bytes)
            .orElseThrow(() -> new UnsupportedFileTypeException("input", UNSUPPORTED_TYPE_MESSAGE));

    return new DecodedFile(bytes, detected.mimeType(), detected.extension());
  }

  private String stripWhitespace(String input) {
    StringBuilder sb = new StringBuilder(input.length());
    for (int i = 0; i < input.length(); i++) {
      char ch = input.charAt(i);
      if (ch != ' ' && ch != '\t' && ch != '\r' && ch != '\n') {
        sb.append(ch);
      }
    }
    return sb.toString();
  }
}

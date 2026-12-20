package dev.himanshul.toolforge.dto;

public record Base64ImageEncodeResponse(
    String base64,
    String dataUri,
    String mimeType,
    String extension,
    long sizeBytes,
    String fileName) {}

package dev.himanshul.toolforge.dto;

public record UnifiedDiffLineDto(
    String type, Integer leftLineNumber, Integer rightLineNumber, String content) {}

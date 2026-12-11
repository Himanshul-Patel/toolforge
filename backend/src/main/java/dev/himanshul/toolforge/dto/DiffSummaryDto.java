package dev.himanshul.toolforge.dto;

public record DiffSummaryDto(int added, int removed, int unchanged, int totalChunks) {}

package dev.himanshul.toolforge.dto;

public record JsonDiffSummaryDto(int added, int removed, int changed, int totalChanges) {}

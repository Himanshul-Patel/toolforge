package dev.himanshul.toolforge.dto;

import java.util.List;

public record JsonDiffResponse(
    boolean identical,
    JsonDiffSummaryDto summary,
    List<JsonDiffChangeDto> changes,
    String normalizedLeft,
    String normalizedRight,
    TextDiffResponse lineDiff) {}

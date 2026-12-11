package dev.himanshul.toolforge.dto;

import java.util.List;

public record TextDiffResponse(
    boolean identical,
    DiffSummaryDto summary,
    List<DiffChunkDto> chunks,
    List<DiffRowDto> sideBySide,
    List<UnifiedDiffLineDto> unified) {}

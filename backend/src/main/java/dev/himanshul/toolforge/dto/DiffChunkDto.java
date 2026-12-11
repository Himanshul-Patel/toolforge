package dev.himanshul.toolforge.dto;

import java.util.List;

public record DiffChunkDto(
    String type,
    int originalStartLine,
    int originalLineCount,
    int revisedStartLine,
    int revisedLineCount,
    List<String> originalLines,
    List<String> revisedLines) {}

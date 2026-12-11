package dev.himanshul.toolforge.dto;

public record DiffRowDto(
    String type,
    Integer leftLineNumber,
    Integer rightLineNumber,
    String leftText,
    String rightText) {}

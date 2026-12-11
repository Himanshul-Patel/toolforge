package dev.himanshul.toolforge.dto;

import jakarta.validation.constraints.NotBlank;

public record JsonDiffRequest(
    @NotBlank(message = "Left JSON must not be blank") String left,
    @NotBlank(message = "Right JSON must not be blank") String right) {}

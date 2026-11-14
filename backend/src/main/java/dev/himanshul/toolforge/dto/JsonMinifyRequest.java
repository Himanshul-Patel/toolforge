package dev.himanshul.toolforge.dto;

import jakarta.validation.constraints.NotBlank;

public record JsonMinifyRequest(@NotBlank(message = "Input JSON must not be blank") String input) {}

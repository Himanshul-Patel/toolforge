package dev.himanshul.toolforge.dto;

import jakarta.validation.constraints.NotBlank;

public record JsonValidateRequest(
    @NotBlank(message = "Input JSON must not be blank") String input) {}

package dev.himanshul.toolforge.dto;

import jakarta.validation.constraints.NotBlank;

public record JsonFormatRequest(
    @NotBlank(message = "Input JSON must not be blank") String input,
    String indent,
    Boolean sortKeys) {
  public JsonFormatRequest {
    if (indent == null || indent.isBlank()) {
      indent = "2";
    }
    if (sortKeys == null) {
      sortKeys = false;
    }
  }
}

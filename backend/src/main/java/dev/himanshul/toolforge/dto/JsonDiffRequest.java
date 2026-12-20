package dev.himanshul.toolforge.dto;

import jakarta.validation.constraints.NotBlank;

public record JsonDiffRequest(
    @NotBlank(message = "Left JSON must not be blank") String left,
    @NotBlank(message = "Right JSON must not be blank") String right,
    Boolean ignoreKeyOrder,
    Boolean ignoreWhitespace) {

  public JsonDiffRequest {
    if (ignoreKeyOrder == null) {
      ignoreKeyOrder = true;
    }
    if (ignoreWhitespace == null) {
      ignoreWhitespace = true;
    }
  }
}

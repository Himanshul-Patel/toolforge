package dev.himanshul.toolforge.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record TextDiffRequest(
    @NotNull(message = "Left text must not be null") String left,
    @NotNull(message = "Right text must not be null") String right,
    Boolean ignoreWhitespace,
    Boolean ignoreCase,
    @Min(value = 0, message = "Context lines must be at least 0")
        @Max(value = 100, message = "Context lines must not exceed 100")
        Integer contextLines) {

  public TextDiffRequest {
    if (ignoreWhitespace == null) {
      ignoreWhitespace = false;
    }
    if (ignoreCase == null) {
      ignoreCase = false;
    }
    if (contextLines == null) {
      contextLines = 3;
    }
  }
}

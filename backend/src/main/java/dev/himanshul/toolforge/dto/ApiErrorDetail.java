package dev.himanshul.toolforge.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorDetail(String field, String message, Integer line, Integer column) {

  public ApiErrorDetail(String field, String message) {
    this(field, message, null, null);
  }

  public ApiErrorDetail(String message, Integer line, Integer column) {
    this(null, message, line, column);
  }
}

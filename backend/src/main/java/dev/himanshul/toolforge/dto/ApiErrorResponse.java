package dev.himanshul.toolforge.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record ApiErrorResponse(
    Instant timestamp,
    int status,
    String error,
    String code,
    String message,
    List<ApiErrorDetail> details,
    String path) {

  public static ApiErrorResponse of(
      int status, String error, String code, String message, String path) {
    return new ApiErrorResponse(Instant.now(), status, error, code, message, null, path);
  }

  public static ApiErrorResponse of(
      int status,
      String error,
      String code,
      String message,
      List<ApiErrorDetail> details,
      String path) {
    return new ApiErrorResponse(Instant.now(), status, error, code, message, details, path);
  }
}

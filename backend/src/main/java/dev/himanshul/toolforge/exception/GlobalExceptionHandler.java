package dev.himanshul.toolforge.exception;

import dev.himanshul.toolforge.dto.ApiErrorDetail;
import dev.himanshul.toolforge.dto.ApiErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import java.util.ArrayList;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import tools.jackson.core.JacksonException;

@RestControllerAdvice
public class GlobalExceptionHandler {

  private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<ApiErrorResponse> handleValidationException(
      MethodArgumentNotValidException ex, HttpServletRequest request) {

    List<ApiErrorDetail> details = new ArrayList<>();
    for (FieldError error : ex.getBindingResult().getFieldErrors()) {
      details.add(new ApiErrorDetail(error.getField(), error.getDefaultMessage()));
    }

    String message =
        String.format(
            "Request validation failed with %d error(s).", ex.getBindingResult().getErrorCount());

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "VALIDATION_FAILED",
            message,
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(JacksonException.class)
  public ResponseEntity<ApiErrorResponse> handleJacksonException(
      JacksonException ex, HttpServletRequest request) {

    Integer line = ex.getLocation() != null ? (int) ex.getLocation().getLineNr() : null;
    Integer column = ex.getLocation() != null ? (int) ex.getLocation().getColumnNr() : null;
    String cleanMessage =
        ex.getOriginalMessage() != null && !ex.getOriginalMessage().isBlank()
            ? ex.getOriginalMessage()
            : "Malformed JSON payload.";

    List<ApiErrorDetail> details = List.of(new ApiErrorDetail("input", cleanMessage, line, column));

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "INVALID_JSON_SYNTAX",
            cleanMessage,
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(InvalidDiffJsonException.class)
  public ResponseEntity<ApiErrorResponse> handleInvalidDiffJson(
      InvalidDiffJsonException ex, HttpServletRequest request) {

    List<ApiErrorDetail> details =
        List.of(new ApiErrorDetail(ex.getField(), ex.getMessage(), ex.getLine(), ex.getColumn()));

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "INVALID_JSON_SYNTAX",
            ex.getMessage(),
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(HttpMessageNotReadableException.class)
  public ResponseEntity<ApiErrorResponse> handleMessageNotReadable(
      HttpMessageNotReadableException ex, HttpServletRequest request) {

    Throwable cause = ex.getCause();
    while (cause != null) {
      if (cause instanceof PayloadTooLargeException payloadTooLargeException) {
        return handlePayloadTooLarge(payloadTooLargeException, request);
      }
      if (cause instanceof JacksonException jacksonException) {
        return handleJacksonException(jacksonException, request);
      }
      cause = cause.getCause();
    }

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "MALFORMED_REQUEST",
            "Malformed HTTP request body.",
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(PayloadTooLargeException.class)
  public ResponseEntity<ApiErrorResponse> handlePayloadTooLarge(
      PayloadTooLargeException ex, HttpServletRequest request) {

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.PAYLOAD_TOO_LARGE.value(),
            HttpStatus.PAYLOAD_TOO_LARGE.getReasonPhrase(),
            "PAYLOAD_TOO_LARGE",
            ex.getMessage(),
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(errorResponse);
  }

  @ExceptionHandler(EmptyBase64InputException.class)
  public ResponseEntity<ApiErrorResponse> handleEmptyBase64Input(
      EmptyBase64InputException ex, HttpServletRequest request) {

    List<ApiErrorDetail> details = List.of(new ApiErrorDetail(ex.getField(), ex.getMessage()));

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "EMPTY_INPUT",
            ex.getMessage(),
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(InvalidBase64Exception.class)
  public ResponseEntity<ApiErrorResponse> handleInvalidBase64(
      InvalidBase64Exception ex, HttpServletRequest request) {

    List<ApiErrorDetail> details = List.of(new ApiErrorDetail(ex.getField(), ex.getMessage()));

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "INVALID_BASE64",
            ex.getMessage(),
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(UnsupportedFileTypeException.class)
  public ResponseEntity<ApiErrorResponse> handleUnsupportedFileType(
      UnsupportedFileTypeException ex, HttpServletRequest request) {

    List<ApiErrorDetail> details = List.of(new ApiErrorDetail(ex.getField(), ex.getMessage()));

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.UNSUPPORTED_MEDIA_TYPE.value(),
            HttpStatus.UNSUPPORTED_MEDIA_TYPE.getReasonPhrase(),
            "UNSUPPORTED_MEDIA_TYPE",
            ex.getMessage(),
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.UNSUPPORTED_MEDIA_TYPE).body(errorResponse);
  }

  @ExceptionHandler(MissingServletRequestPartException.class)
  public ResponseEntity<ApiErrorResponse> handleMissingServletRequestPart(
      MissingServletRequestPartException ex, HttpServletRequest request) {

    String message = String.format("Required file part '%s' is missing.", ex.getRequestPartName());
    List<ApiErrorDetail> details = List.of(new ApiErrorDetail(ex.getRequestPartName(), message));

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.BAD_REQUEST.value(),
            HttpStatus.BAD_REQUEST.getReasonPhrase(),
            "MISSING_FILE",
            message,
            details,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(errorResponse);
  }

  @ExceptionHandler(MaxUploadSizeExceededException.class)
  public ResponseEntity<ApiErrorResponse> handleMaxUploadSizeExceeded(
      MaxUploadSizeExceededException ex, HttpServletRequest request) {

    long maxBytes = ex.getMaxUploadSize();
    String message =
        maxBytes > 0
            ? String.format(
                "Uploaded file exceeds the maximum permitted limit of %.2f MB.",
                maxBytes / (1024.0 * 1024.0))
            : "Uploaded file exceeds the maximum permitted size limit.";

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.PAYLOAD_TOO_LARGE.value(),
            HttpStatus.PAYLOAD_TOO_LARGE.getReasonPhrase(),
            "PAYLOAD_TOO_LARGE",
            message,
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).body(errorResponse);
  }

  @ExceptionHandler(Exception.class)
  public ResponseEntity<ApiErrorResponse> handleGeneralException(
      Exception ex, HttpServletRequest request) {

    log.error("Unhandled exception occurred on path {}: ", request.getRequestURI(), ex);

    ApiErrorResponse errorResponse =
        ApiErrorResponse.of(
            HttpStatus.INTERNAL_SERVER_ERROR.value(),
            HttpStatus.INTERNAL_SERVER_ERROR.getReasonPhrase(),
            "INTERNAL_SERVER_ERROR",
            "An unexpected error occurred while processing your request. Please try again later.",
            request.getRequestURI());

    return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(errorResponse);
  }
}

package dev.himanshul.toolforge.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.himanshul.toolforge.dto.ApiErrorResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.http.MockHttpInputMessage;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

class GlobalExceptionHandlerTest {

  private GlobalExceptionHandler exceptionHandler;
  private MockHttpServletRequest request;

  @BeforeEach
  void setUp() {
    exceptionHandler = new GlobalExceptionHandler();
    request = new MockHttpServletRequest();
    request.setRequestURI("/api/v1/test");
  }

  @Test
  void shouldHandlePayloadTooLargeException() {
    PayloadTooLargeException ex = new PayloadTooLargeException(2 * 1024 * 1024, 1024 * 1024);
    ResponseEntity<ApiErrorResponse> response = exceptionHandler.handlePayloadTooLarge(ex, request);

    assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, response.getStatusCode());
    assertEquals(413, response.getBody().status());
    assertEquals("PAYLOAD_TOO_LARGE", response.getBody().code());
    assertEquals("/api/v1/test", response.getBody().path());
    assertTrue(response.getBody().message().contains("2.00 MB"));
  }

  @Test
  void shouldHandleMaxUploadSizeExceededException() {
    MaxUploadSizeExceededException ex = new MaxUploadSizeExceededException(1024 * 1024);
    ResponseEntity<ApiErrorResponse> response =
        exceptionHandler.handleMaxUploadSizeExceeded(ex, request);

    assertEquals(HttpStatus.PAYLOAD_TOO_LARGE, response.getStatusCode());
    assertEquals("PAYLOAD_TOO_LARGE", response.getBody().code());
  }

  @Test
  void shouldHandleJacksonException() {
    ObjectMapper mapper = new ObjectMapper();
    JacksonException jacksonException = null;
    try {
      mapper.readTree("{\"invalid\": }");
    } catch (JacksonException e) {
      jacksonException = e;
    }

    assertNotNull(jacksonException);
    ResponseEntity<ApiErrorResponse> response =
        exceptionHandler.handleJacksonException(jacksonException, request);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    assertEquals("INVALID_JSON_SYNTAX", response.getBody().code());
    assertNotNull(response.getBody().details());
    assertEquals(1, response.getBody().details().size());
  }

  @Test
  void shouldHandleHttpMessageNotReadableException() {
    HttpMessageNotReadableException ex =
        new HttpMessageNotReadableException("Cannot read", new MockHttpInputMessage(new byte[0]));
    ResponseEntity<ApiErrorResponse> response =
        exceptionHandler.handleMessageNotReadable(ex, request);

    assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
    assertEquals("MALFORMED_REQUEST", response.getBody().code());
  }

  @Test
  void shouldHandleGeneralExceptionWithSanitizedMessage() {
    RuntimeException ex = new RuntimeException("Sensitive database credentials or SQL query");
    ResponseEntity<ApiErrorResponse> response =
        exceptionHandler.handleGeneralException(ex, request);

    assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, response.getStatusCode());
    assertEquals("INTERNAL_SERVER_ERROR", response.getBody().code());
    assertTrue(response.getBody().message().contains("unexpected error occurred"));
    // Ensure sensitive details are not leaked in message
    assertTrue(!response.getBody().message().contains("database"));
    assertNull(response.getBody().details());
  }
}

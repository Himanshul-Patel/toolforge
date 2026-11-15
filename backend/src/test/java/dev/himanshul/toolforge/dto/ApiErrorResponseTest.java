package dev.himanshul.toolforge.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.List;
import org.junit.jupiter.api.Test;

class ApiErrorResponseTest {

  @Test
  void shouldCreateResponseWithoutDetails() {
    ApiErrorResponse response =
        ApiErrorResponse.of(400, "Bad Request", "BAD_INPUT", "Error message", "/api/v1/test");

    assertNotNull(response.timestamp());
    assertEquals(400, response.status());
    assertEquals("Bad Request", response.error());
    assertEquals("BAD_INPUT", response.code());
    assertEquals("Error message", response.message());
    assertNull(response.details());
    assertEquals("/api/v1/test", response.path());
  }

  @Test
  void shouldCreateResponseWithDetails() {
    ApiErrorDetail detail = new ApiErrorDetail("field", "Must not be empty");
    ApiErrorResponse response =
        ApiErrorResponse.of(
            400,
            "Bad Request",
            "VALIDATION_FAILED",
            "Validation failed",
            List.of(detail),
            "/api/v1/test");

    assertEquals(1, response.details().size());
    assertEquals("field", response.details().get(0).field());
    assertEquals("Must not be empty", response.details().get(0).message());
    assertNull(response.details().get(0).line());
    assertNull(response.details().get(0).column());
  }

  @Test
  void shouldCreateDetailWithLineAndColumn() {
    ApiErrorDetail detail = new ApiErrorDetail("Syntax error", 4, 12);

    assertNull(detail.field());
    assertEquals("Syntax error", detail.message());
    assertEquals(4, detail.line());
    assertEquals(12, detail.column());
  }
}

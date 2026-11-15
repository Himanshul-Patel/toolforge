package dev.himanshul.toolforge.exception;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class PayloadTooLargeExceptionTest {

  @Test
  void shouldFormatByteSizesInMessage() {
    long payload = 2 * 1024 * 1024; // 2 MB
    long limit = 1024 * 1024; // 1 MB
    PayloadTooLargeException ex = new PayloadTooLargeException(payload, limit);

    assertTrue(ex.getMessage().contains("2.00 MB"));
    assertTrue(ex.getMessage().contains("1.00 MB"));
  }

  @Test
  void shouldPreserveCustomMessage() {
    PayloadTooLargeException ex = new PayloadTooLargeException("Custom message");
    assertEquals("Custom message", ex.getMessage());
  }
}

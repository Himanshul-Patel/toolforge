package dev.himanshul.toolforge.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class JsonValidateResponseTest {

  @Test
  void shouldHoldValidResponseFields() {
    JsonValidateResponse response = new JsonValidateResponse(true, null, null, "Valid JSON");

    assertTrue(response.valid());
    assertNull(response.line());
    assertNull(response.column());
    assertEquals("Valid JSON", response.message());
  }

  @Test
  void shouldHoldInvalidResponseFields() {
    JsonValidateResponse response =
        new JsonValidateResponse(false, 4, 12, "Unexpected character '}' at line 4, column 12");

    assertFalse(response.valid());
    assertEquals(4, response.line());
    assertEquals(12, response.column());
    assertEquals("Unexpected character '}' at line 4, column 12", response.message());
  }
}

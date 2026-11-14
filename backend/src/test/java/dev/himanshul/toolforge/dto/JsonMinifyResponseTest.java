package dev.himanshul.toolforge.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class JsonMinifyResponseTest {

  @Test
  void shouldHoldResultString() {
    String minifiedJson = "{\"key\":\"value\"}";
    JsonMinifyResponse response = new JsonMinifyResponse(minifiedJson);

    assertEquals(minifiedJson, response.result());
  }
}

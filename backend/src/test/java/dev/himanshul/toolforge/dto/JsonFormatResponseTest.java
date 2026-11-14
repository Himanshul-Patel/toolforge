package dev.himanshul.toolforge.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class JsonFormatResponseTest {

  @Test
  void shouldHoldResultString() {
    String formattedJson = "{\n  \"key\" : \"value\"\n}";
    JsonFormatResponse response = new JsonFormatResponse(formattedJson);

    assertEquals(formattedJson, response.result());
  }
}

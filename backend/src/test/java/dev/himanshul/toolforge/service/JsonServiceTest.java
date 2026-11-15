package dev.himanshul.toolforge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.himanshul.toolforge.dto.JsonValidateResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

class JsonServiceTest {

  private JsonService jsonService;

  @BeforeEach
  void setUp() {
    jsonService = new JsonService(new ObjectMapper());
  }

  @Test
  void shouldFormatWithTwoSpacesByDefault() {
    String input = "{\"name\":\"ToolForge\",\"type\":\"utility\"}";
    String formatted = jsonService.format(input, "2", false);

    assertTrue(formatted.contains("{\n  \"name\" : \"ToolForge\",\n  \"type\" : \"utility\"\n}"));
  }

  @Test
  void shouldFormatWithFourSpaces() {
    String input = "{\"name\":\"ToolForge\"}";
    String formatted = jsonService.format(input, "4", false);

    assertTrue(formatted.contains("{\n    \"name\" : \"ToolForge\"\n}"));
  }

  @Test
  void shouldFormatWithTabs() {
    String input = "{\"name\":\"ToolForge\"}";
    String formatted = jsonService.format(input, "tab", false);

    assertTrue(formatted.contains("{\n\t\"name\" : \"ToolForge\"\n}"));
  }

  @Test
  void shouldFallbackToTwoSpacesForUnknownIndent() {
    String input = "{\"name\":\"ToolForge\"}";
    String formatted = jsonService.format(input, "invalid-indent", false);

    assertTrue(formatted.contains("{\n  \"name\" : \"ToolForge\"\n}"));
  }

  @Test
  void shouldSortKeysAlphabetically() {
    String input = "{\"z\":1,\"a\":2,\"m\":3}";
    String formatted = jsonService.format(input, "2", true);

    int aIndex = formatted.indexOf("\"a\"");
    int mIndex = formatted.indexOf("\"m\"");
    int zIndex = formatted.indexOf("\"z\"");

    assertTrue(aIndex < mIndex && mIndex < zIndex);
  }

  @Test
  void shouldPreserveOriginalOrderWhenSortKeysIsFalse() {
    String input = "{\"z\":1,\"a\":2,\"m\":3}";
    String formatted = jsonService.format(input, "2", false);

    int zIndex = formatted.indexOf("\"z\"");
    int aIndex = formatted.indexOf("\"a\"");
    int mIndex = formatted.indexOf("\"m\"");

    assertTrue(zIndex < aIndex && aIndex < mIndex);
  }

  @Test
  void shouldFormatJsonArray() {
    String input = "[{\"b\":2,\"a\":1},3]";
    String formatted = jsonService.format(input, "2", true);

    assertTrue(formatted.startsWith("[\n  {\n"));
    int aIndex = formatted.indexOf("\"a\"");
    int bIndex = formatted.indexOf("\"b\"");
    assertTrue(aIndex < bIndex);
  }

  @Test
  void shouldFormatEmptyContainersCompactlyWithoutSpace() {
    String input = "{\"emptyObj\":{},\"emptyArr\":[],\"nested\":[{},[]]}";
    String formatted = jsonService.format(input, "2", false);

    assertTrue(formatted.contains("\"emptyObj\" : {}"));
    assertTrue(formatted.contains("\"emptyArr\" : []"));
    assertFalse(formatted.contains("{ }"));
    assertFalse(formatted.contains("[ ]"));
  }

  @Test
  void shouldThrowJacksonExceptionOnInvalidJson() {
    String invalidJson = "{\"name\": \"ToolForge\"";
    assertThrows(JacksonException.class, () -> jsonService.format(invalidJson, "2", false));
  }

  @Test
  void shouldMinifyFormattedJson() {
    String input = "{\n  \"name\" : \"ToolForge\",\n  \"type\" : \"utility\"\n}";
    String minified = jsonService.minify(input);

    assertEquals("{\"name\":\"ToolForge\",\"type\":\"utility\"}", minified);
  }

  @Test
  void shouldPreserveSpacesInsideStringValuesWhenMinifying() {
    String input = "{\n  \"message\" : \"Hello World with spaces\"\n}";
    String minified = jsonService.minify(input);

    assertEquals("{\"message\":\"Hello World with spaces\"}", minified);
  }

  @Test
  void shouldMinifyJsonArray() {
    String input = "[\n  1,\n  2,\n  {\n    \"a\" : 1\n  }\n]";
    String minified = jsonService.minify(input);

    assertEquals("[1,2,{\"a\":1}]", minified);
  }

  @Test
  void shouldThrowJacksonExceptionOnInvalidJsonWhenMinifying() {
    String invalidJson = "{\"name\": \"ToolForge\"";
    assertThrows(JacksonException.class, () -> jsonService.minify(invalidJson));
  }

  @Test
  void shouldReturnValidForValidJsonObject() {
    String input = "{\"name\":\"ToolForge\",\"active\":true}";
    JsonValidateResponse result = jsonService.validate(input);

    assertTrue(result.valid());
    assertNull(result.line());
    assertNull(result.column());
    assertEquals("Valid JSON", result.message());
  }

  @Test
  void shouldReturnValidForValidJsonArray() {
    String input = "[1, 2, 3, \"four\"]";
    JsonValidateResponse result = jsonService.validate(input);

    assertTrue(result.valid());
    assertNull(result.line());
    assertNull(result.column());
    assertEquals("Valid JSON", result.message());
  }

  @Test
  void shouldReturnInvalidWithLineAndColumnForMalformedSyntax() {
    String invalidJson = "{\n  \"name\": \"ToolForge\",\n  \"value\": \n}";
    JsonValidateResponse result = jsonService.validate(invalidJson);

    assertFalse(result.valid());
    assertNotNull(result.line());
    assertNotNull(result.column());
    assertNotNull(result.message());
    assertFalse(result.message().isBlank());
  }

  @Test
  void shouldReturnInvalidForUnclosedBrace() {
    String invalidJson = "{\"name\": \"ToolForge\"";
    JsonValidateResponse result = jsonService.validate(invalidJson);

    assertFalse(result.valid());
    assertNotNull(result.line());
    assertNotNull(result.column());
    assertNotNull(result.message());
  }

  // --- Empty / Blank / Null Cases ---

  @Test
  void shouldThrowJacksonExceptionWhenFormattingEmptyString() {
    assertThrows(JacksonException.class, () -> jsonService.format("", "2", false));
  }

  @Test
  void shouldThrowJacksonExceptionWhenFormattingBlankString() {
    assertThrows(JacksonException.class, () -> jsonService.format("   ", "2", false));
  }

  @Test
  void shouldThrowJacksonExceptionWhenMinifyingEmptyString() {
    assertThrows(JacksonException.class, () -> jsonService.minify(""));
  }

  @Test
  void shouldThrowJacksonExceptionWhenMinifyingBlankString() {
    assertThrows(JacksonException.class, () -> jsonService.minify("   "));
  }

  @Test
  void shouldReturnInvalidWhenValidatingEmptyString() {
    JsonValidateResponse result = jsonService.validate("");

    assertFalse(result.valid());
    assertEquals(1, result.line());
    assertEquals(1, result.column());
    assertEquals("JSON input cannot be empty", result.message());
  }

  @Test
  void shouldReturnInvalidWhenValidatingBlankString() {
    JsonValidateResponse result = jsonService.validate("    ");

    assertFalse(result.valid());
    assertEquals(1, result.line());
    assertEquals(1, result.column());
    assertEquals("JSON input cannot be empty", result.message());
  }

  @Test
  void shouldReturnInvalidWhenValidatingNull() {
    JsonValidateResponse result = jsonService.validate(null);

    assertFalse(result.valid());
    assertEquals(1, result.line());
    assertEquals(1, result.column());
    assertEquals("JSON input cannot be empty", result.message());
  }

  // --- Unicode & Complex Values Cases ---

  @Test
  void shouldFormatAndPreserveUnicodeAndSpecialCharacters() {
    String input = "{\"japanese\":\"こんにちは\",\"emoji\":\"🚀\",\"escapes\":\"line1\\nline2\\ttab\"}";
    String formatted = jsonService.format(input, "2", true);

    assertTrue(formatted.contains("こんにちは"));
    assertTrue(formatted.contains("🚀"));
    assertTrue(formatted.contains("line1\\nline2\\ttab"));
  }

  @Test
  void shouldMinifyAndPreserveUnicodeCharacters() {
    String input = "{\n  \"message\" : \"こんにちは 🚀\"\n}";
    String minified = jsonService.minify(input);

    assertEquals("{\"message\":\"こんにちは 🚀\"}", minified);
  }

  @Test
  void shouldFormatComplexNestedJsonStructures() {
    String input =
        """
        {
          "users": [
            {
              "id": 1,
              "roles": ["admin", "editor"],
              "meta": { "active": true, "score": 98.6 }
            }
          ]
        }
        """;
    String formatted = jsonService.format(input, "2", false);

    assertTrue(formatted.contains("\"users\" : ["));
    assertTrue(formatted.contains("\"roles\" : ["));
    assertTrue(formatted.contains("\"admin\""));
    assertTrue(formatted.contains("\"editor\""));
    assertTrue(formatted.contains("\"active\" : true"));
    assertTrue(formatted.contains("\"score\" : 98.6"));
  }

  // --- Very Large JSON Cases ---

  @Test
  void shouldFormatVeryLargeJsonPayload() {
    StringBuilder sb = new StringBuilder("{");
    for (int i = 0; i < 3000; i++) {
      if (i > 0) {
        sb.append(",");
      }
      sb.append("\"key_").append(i).append("\":\"value_").append(i).append("\"");
    }
    sb.append("}");
    String largeJson = sb.toString();

    String formatted = jsonService.format(largeJson, "2", true);

    assertNotNull(formatted);
    assertTrue(formatted.startsWith("{\n  "));
    assertTrue(formatted.endsWith("\n}"));
    assertTrue(formatted.contains("\"key_0\" : \"value_0\""));
    assertTrue(formatted.contains("\"key_2999\" : \"value_2999\""));
  }

  @Test
  void shouldMinifyVeryLargeJsonPayload() {
    StringBuilder sb = new StringBuilder("{\n");
    for (int i = 0; i < 3000; i++) {
      if (i > 0) {
        sb.append(",\n");
      }
      sb.append("  \"key_").append(i).append("\" : \"value_").append(i).append("\"");
    }
    sb.append("\n}");
    String largeFormattedJson = sb.toString();

    String minified = jsonService.minify(largeFormattedJson);

    assertNotNull(minified);
    assertFalse(minified.contains("\n"));
    assertFalse(minified.contains("  "));
    assertTrue(minified.contains("\"key_0\":\"value_0\""));
    assertTrue(minified.contains("\"key_2999\":\"value_2999\""));
  }

  @Test
  void shouldValidateVeryLargeValidJsonPayload() {
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < 3000; i++) {
      if (i > 0) {
        sb.append(",");
      }
      sb.append("{\"id\":").append(i).append(",\"name\":\"item_").append(i).append("\"}");
    }
    sb.append("]");
    String largeJson = sb.toString();

    JsonValidateResponse result = jsonService.validate(largeJson);

    assertTrue(result.valid());
    assertEquals("Valid JSON", result.message());
  }

  @Test
  void shouldValidateVeryLargeInvalidJsonPayloadWithAccurateLocation() {
    StringBuilder sb = new StringBuilder("{\n");
    for (int i = 1; i <= 500; i++) {
      if (i == 250) {
        // syntax error: missing colon
        sb.append("  \"broken_key\" \"missing_colon\",\n");
      } else {
        sb.append("  \"key_").append(i).append("\": ").append(i).append(",\n");
      }
    }
    sb.append("  \"end\": true\n}");
    String largeInvalidJson = sb.toString();

    JsonValidateResponse result = jsonService.validate(largeInvalidJson);

    assertFalse(result.valid());
    assertNotNull(result.line());
    assertEquals(251, result.line()); // Line 251 contains the missing colon error
    assertNotNull(result.column());
    assertNotNull(result.message());
  }

  @Test
  void shouldThrowJacksonExceptionWhenFormattingVeryLargeInvalidJsonPayload() {
    StringBuilder sb = new StringBuilder("{\n");
    for (int i = 0; i < 500; i++) {
      sb.append("  \"key_").append(i).append("\": ").append(i).append(",\n");
    }
    // unclosed brace
    String largeInvalidJson = sb.toString();

    assertThrows(JacksonException.class, () -> jsonService.format(largeInvalidJson, "2", false));
  }

  @Test
  void shouldThrowJacksonExceptionWhenMinifyingVeryLargeInvalidJsonPayload() {
    StringBuilder sb = new StringBuilder("{\n");
    for (int i = 0; i < 500; i++) {
      sb.append("  \"key_").append(i).append("\": ").append(i).append(",\n");
    }
    // unclosed brace
    String largeInvalidJson = sb.toString();

    assertThrows(JacksonException.class, () -> jsonService.minify(largeInvalidJson));
  }
}

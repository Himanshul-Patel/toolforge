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
}

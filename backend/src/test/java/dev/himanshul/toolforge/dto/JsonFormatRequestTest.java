package dev.himanshul.toolforge.dto;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import java.util.Set;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

class JsonFormatRequestTest {

  private static Validator validator;

  @BeforeAll
  static void setUpValidator() {
    ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
    validator = factory.getValidator();
  }

  @Test
  void shouldApplyDefaultValuesWhenIndentAndSortKeysAreNull() {
    JsonFormatRequest request = new JsonFormatRequest("{\"a\":1}", null, null);

    assertEquals("2", request.indent());
    assertEquals(false, request.sortKeys());
  }

  @Test
  void shouldApplyDefaultIndentWhenIndentIsBlank() {
    JsonFormatRequest request = new JsonFormatRequest("{\"a\":1}", "   ", false);

    assertEquals("2", request.indent());
  }

  @Test
  void shouldPreserveExplicitValues() {
    JsonFormatRequest request = new JsonFormatRequest("{\"a\":1}", "4", true);

    assertEquals("{\"a\":1}", request.input());
    assertEquals("4", request.indent());
    assertEquals(true, request.sortKeys());
  }

  @Test
  void shouldFailValidationWhenInputIsBlank() {
    JsonFormatRequest request = new JsonFormatRequest("   ", "2", false);
    Set<ConstraintViolation<JsonFormatRequest>> violations = validator.validate(request);

    assertFalse(violations.isEmpty());
    assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("input")));
  }

  @Test
  void shouldPassValidationWhenInputIsValid() {
    JsonFormatRequest request = new JsonFormatRequest("{\"key\":\"value\"}", "2", false);
    Set<ConstraintViolation<JsonFormatRequest>> violations = validator.validate(request);

    assertTrue(violations.isEmpty());
  }
}

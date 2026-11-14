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

class JsonMinifyRequestTest {

  private static Validator validator;

  @BeforeAll
  static void setUpValidator() {
    ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
    validator = factory.getValidator();
  }

  @Test
  void shouldHoldInputString() {
    JsonMinifyRequest request = new JsonMinifyRequest("{\"a\":1}");
    assertEquals("{\"a\":1}", request.input());
  }

  @Test
  void shouldPassValidationWhenInputIsValid() {
    JsonMinifyRequest request = new JsonMinifyRequest("{\"key\":\"value\"}");
    Set<ConstraintViolation<JsonMinifyRequest>> violations = validator.validate(request);

    assertTrue(violations.isEmpty());
  }

  @Test
  void shouldFailValidationWhenInputIsBlank() {
    JsonMinifyRequest request = new JsonMinifyRequest("   ");
    Set<ConstraintViolation<JsonMinifyRequest>> violations = validator.validate(request);

    assertFalse(violations.isEmpty());
    assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("input")));
  }
}

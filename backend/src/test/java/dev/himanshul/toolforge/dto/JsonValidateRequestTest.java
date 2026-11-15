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

class JsonValidateRequestTest {

  private static Validator validator;

  @BeforeAll
  static void setUpValidator() {
    ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
    validator = factory.getValidator();
  }

  @Test
  void shouldHoldInputString() {
    JsonValidateRequest request = new JsonValidateRequest("{\"key\":\"value\"}");
    assertEquals("{\"key\":\"value\"}", request.input());
  }

  @Test
  void shouldPassValidationWhenInputIsValid() {
    JsonValidateRequest request = new JsonValidateRequest("{\"key\":\"value\"}");
    Set<ConstraintViolation<JsonValidateRequest>> violations = validator.validate(request);

    assertTrue(violations.isEmpty());
  }

  @Test
  void shouldFailValidationWhenInputIsBlank() {
    JsonValidateRequest request = new JsonValidateRequest("   ");
    Set<ConstraintViolation<JsonValidateRequest>> violations = validator.validate(request);

    assertFalse(violations.isEmpty());
    assertTrue(violations.stream().anyMatch(v -> v.getPropertyPath().toString().equals("input")));
  }
}

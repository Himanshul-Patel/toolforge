package dev.himanshul.toolforge.exception;

import lombok.Getter;

@Getter
public class InvalidBase64Exception extends RuntimeException {

  private final String field;

  public InvalidBase64Exception(String field, String message) {
    super(message);
    this.field = field;
  }
}

package dev.himanshul.toolforge.exception;

import lombok.Getter;

@Getter
public class EmptyBase64InputException extends RuntimeException {

  private final String field;

  public EmptyBase64InputException(String field, String message) {
    super(message);
    this.field = field;
  }
}

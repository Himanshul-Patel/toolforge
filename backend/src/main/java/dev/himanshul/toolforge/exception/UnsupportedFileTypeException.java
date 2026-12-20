package dev.himanshul.toolforge.exception;

import lombok.Getter;

@Getter
public class UnsupportedFileTypeException extends RuntimeException {

  private final String field;

  public UnsupportedFileTypeException(String field, String message) {
    super(message);
    this.field = field;
  }
}

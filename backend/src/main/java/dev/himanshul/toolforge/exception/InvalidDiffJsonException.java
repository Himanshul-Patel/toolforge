package dev.himanshul.toolforge.exception;

import lombok.Getter;

@Getter
public class InvalidDiffJsonException extends RuntimeException {

  private final String field;
  private final Integer line;
  private final Integer column;

  public InvalidDiffJsonException(String field, String message, Integer line, Integer column) {
    super(message);
    this.field = field;
    this.line = line;
    this.column = column;
  }
}

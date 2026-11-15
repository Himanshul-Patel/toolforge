package dev.himanshul.toolforge.exception;

public class PayloadTooLargeException extends RuntimeException {

  public PayloadTooLargeException(String message) {
    super(message);
  }

  public PayloadTooLargeException(long payloadBytes, long maxBytes) {
    super(
        String.format(
            "Request payload of %.2f MB exceeds the maximum permitted limit of %.2f MB.",
            payloadBytes / (1024.0 * 1024.0), maxBytes / (1024.0 * 1024.0)));
  }
}

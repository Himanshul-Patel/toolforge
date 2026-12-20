package dev.himanshul.toolforge.dto;

public record Base64TextRequest(String input, Boolean urlSafe) {

  public Base64TextRequest {
    if (urlSafe == null) {
      urlSafe = false;
    }
  }
}

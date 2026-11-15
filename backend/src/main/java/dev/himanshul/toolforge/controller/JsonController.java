package dev.himanshul.toolforge.controller;

import dev.himanshul.toolforge.dto.JsonFormatRequest;
import dev.himanshul.toolforge.dto.JsonFormatResponse;
import dev.himanshul.toolforge.dto.JsonMinifyRequest;
import dev.himanshul.toolforge.dto.JsonMinifyResponse;
import dev.himanshul.toolforge.dto.JsonValidateRequest;
import dev.himanshul.toolforge.dto.JsonValidateResponse;
import dev.himanshul.toolforge.service.JsonService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;

@RestController
@RequestMapping("/api/v1/json")
public class JsonController {

  private final JsonService jsonService;

  public JsonController(JsonService jsonService) {
    this.jsonService = jsonService;
  }

  @PostMapping("/format")
  public ResponseEntity<JsonFormatResponse> formatJson(
      @Valid @RequestBody JsonFormatRequest request) throws JacksonException {
    String formatted =
        jsonService.format(
            request.input(), request.indent(), Boolean.TRUE.equals(request.sortKeys()));
    return ResponseEntity.ok(new JsonFormatResponse(formatted));
  }

  @PostMapping("/minify")
  public ResponseEntity<JsonMinifyResponse> minifyJson(
      @Valid @RequestBody JsonMinifyRequest request) throws JacksonException {
    String minified = jsonService.minify(request.input());
    return ResponseEntity.ok(new JsonMinifyResponse(minified));
  }

  @PostMapping("/validate")
  public ResponseEntity<JsonValidateResponse> validateJson(
      @Valid @RequestBody JsonValidateRequest request) {
    JsonValidateResponse result = jsonService.validate(request.input());
    if (!result.valid()) {
      return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(result);
    }
    return ResponseEntity.ok(result);
  }
}

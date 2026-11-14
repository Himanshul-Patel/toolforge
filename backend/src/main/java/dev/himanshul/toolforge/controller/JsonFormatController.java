package dev.himanshul.toolforge.controller;

import dev.himanshul.toolforge.dto.JsonFormatRequest;
import dev.himanshul.toolforge.dto.JsonFormatResponse;
import dev.himanshul.toolforge.service.JsonService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.core.JacksonException;

@RestController
@RequestMapping("/api/v1/json")
public class JsonFormatController {

  private final JsonService jsonService;

  public JsonFormatController(JsonService jsonService) {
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
}

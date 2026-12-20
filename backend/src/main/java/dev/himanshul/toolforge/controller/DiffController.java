package dev.himanshul.toolforge.controller;

import dev.himanshul.toolforge.dto.JsonDiffRequest;
import dev.himanshul.toolforge.dto.JsonDiffResponse;
import dev.himanshul.toolforge.dto.TextDiffRequest;
import dev.himanshul.toolforge.dto.TextDiffResponse;
import dev.himanshul.toolforge.service.DiffService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/diff")
public class DiffController {

  private final DiffService diffService;

  public DiffController(DiffService diffService) {
    this.diffService = diffService;
  }

  @PostMapping("/text")
  public ResponseEntity<TextDiffResponse> diffText(@Valid @RequestBody TextDiffRequest request) {
    TextDiffResponse response =
        diffService.diffText(
            request.left(),
            request.right(),
            Boolean.TRUE.equals(request.ignoreWhitespace()),
            Boolean.TRUE.equals(request.ignoreCase()),
            request.contextLines());
    return ResponseEntity.ok(response);
  }

  @PostMapping("/json")
  public ResponseEntity<JsonDiffResponse> diffJson(@Valid @RequestBody JsonDiffRequest request) {
    JsonDiffResponse response =
        diffService.diffJson(
            request.left(),
            request.right(),
            Boolean.TRUE.equals(request.ignoreKeyOrder()),
            Boolean.TRUE.equals(request.ignoreWhitespace()));
    return ResponseEntity.ok(response);
  }
}

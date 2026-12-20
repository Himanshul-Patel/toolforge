package dev.himanshul.toolforge.controller;

import dev.himanshul.toolforge.dto.Base64ImageDecodeRequest;
import dev.himanshul.toolforge.dto.Base64ImageEncodeResponse;
import dev.himanshul.toolforge.dto.Base64TextRequest;
import dev.himanshul.toolforge.dto.Base64TextResponse;
import dev.himanshul.toolforge.service.Base64Service;
import dev.himanshul.toolforge.service.Base64Service.DecodedFile;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/base64")
public class Base64Controller {

  private final Base64Service base64Service;

  public Base64Controller(Base64Service base64Service) {
    this.base64Service = base64Service;
  }

  @PostMapping("/text/encode")
  public ResponseEntity<Base64TextResponse> encodeText(@RequestBody Base64TextRequest request) {
    Base64TextResponse response =
        base64Service.encodeText(request.input(), Boolean.TRUE.equals(request.urlSafe()));
    return ResponseEntity.ok(response);
  }

  @PostMapping("/text/decode")
  public ResponseEntity<Base64TextResponse> decodeText(@RequestBody Base64TextRequest request) {
    Base64TextResponse response =
        base64Service.decodeText(request.input(), Boolean.TRUE.equals(request.urlSafe()));
    return ResponseEntity.ok(response);
  }

  @PostMapping(value = "/image/encode", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ResponseEntity<Base64ImageEncodeResponse> encodeFile(
      @RequestParam("file") MultipartFile file) {
    return ResponseEntity.ok(base64Service.encodeFile(file));
  }

  @PostMapping("/image/decode")
  public ResponseEntity<byte[]> decodeFile(@RequestBody Base64ImageDecodeRequest request) {
    DecodedFile decoded = base64Service.decodeFile(request.input());

    HttpHeaders headers = new HttpHeaders();
    headers.setContentType(MediaType.parseMediaType(decoded.mimeType()));
    headers.set("X-Content-Type-Options", "nosniff");
    headers.setContentDisposition(
        ContentDisposition.inline().filename("decoded." + decoded.extension()).build());

    return ResponseEntity.ok().headers(headers).body(decoded.bytes());
  }
}

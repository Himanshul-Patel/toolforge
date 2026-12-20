package dev.himanshul.toolforge.controller;

import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.himanshul.toolforge.exception.GlobalExceptionHandler;
import dev.himanshul.toolforge.filter.RequestSizeLimitFilter;
import dev.himanshul.toolforge.service.Base64Service;
import dev.himanshul.toolforge.service.FileTypeDetector;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(Base64Controller.class)
@Import({
  Base64Service.class,
  FileTypeDetector.class,
  GlobalExceptionHandler.class,
  RequestSizeLimitFilter.class
})
class Base64ControllerTest {

  @Autowired private MockMvc mockMvc;

  @Test
  void shouldEncodeAndDecodeTextWithUtf8AndUrlSafe() throws Exception {
    String original = "hello/world+café";
    String expected =
        Base64.getUrlEncoder().encodeToString(original.getBytes(StandardCharsets.UTF_8));

    mockMvc
        .perform(
            post("/api/v1/base64/text/encode")
                .contentType(MediaType.APPLICATION_JSON)
                .content(
                    """
                    {"input": "hello/world+café", "urlSafe": true}
                    """))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value(expected))
        .andExpect(jsonPath("$.urlSafe").value(true));

    mockMvc
        .perform(
            post("/api/v1/base64/text/decode")
                .contentType(MediaType.APPLICATION_JSON)
                .content(String.format("{\"input\": \"%s\", \"urlSafe\": true}", expected)))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.result").value(original))
        .andExpect(jsonPath("$.urlSafe").value(true));
  }

  @Test
  void shouldReturnStandardErrorsForEmptyAndMalformedBase64Text() throws Exception {
    mockMvc
        .perform(
            post("/api/v1/base64/text/encode")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"input\": \"\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("EMPTY_INPUT"))
        .andExpect(jsonPath("$.details[0].field").value("input"));

    mockMvc
        .perform(
            post("/api/v1/base64/text/decode")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"input\": \"bad!padding\"}"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("INVALID_BASE64"))
        .andExpect(jsonPath("$.details[0].field").value("input"));
  }

  @Test
  void shouldEncodePngAndPdfUploadsAndRejectRenamedTextFile() throws Exception {
    byte[] pngBytes = loadFixture("base64/sample.png");
    MockMultipartFile pngFile = new MockMultipartFile("file", "sample.png", "image/png", pngBytes);

    mockMvc
        .perform(multipart("/api/v1/base64/image/encode").file(pngFile))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.mimeType").value("image/png"))
        .andExpect(jsonPath("$.extension").value("png"))
        .andExpect(jsonPath("$.dataUri").value(startsWith("data:image/png;base64,")));

    byte[] pdfBytes = loadFixture("base64/sample.pdf");
    MockMultipartFile pdfFile =
        new MockMultipartFile("file", "sample.pdf", "application/pdf", pdfBytes);

    mockMvc
        .perform(multipart("/api/v1/base64/image/encode").file(pdfFile))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.mimeType").value("application/pdf"))
        .andExpect(jsonPath("$.extension").value("pdf"))
        .andExpect(jsonPath("$.dataUri").value(startsWith("data:application/pdf;base64,")));

    MockMultipartFile fakePng =
        new MockMultipartFile(
            "file", "fake.png", "image/png", "not an image".getBytes(StandardCharsets.UTF_8));

    mockMvc
        .perform(multipart("/api/v1/base64/image/encode").file(fakePng))
        .andExpect(status().isUnsupportedMediaType())
        .andExpect(jsonPath("$.code").value("UNSUPPORTED_MEDIA_TYPE"))
        .andExpect(jsonPath("$.details[0].field").value("file"));
  }

  @Test
  void shouldDecodeRawAndDataUriToDetectedContentTypeWithNosniff() throws Exception {
    byte[] pdfBytes = loadFixture("base64/sample.pdf");
    String b64 = Base64.getEncoder().encodeToString(pdfBytes);

    mockMvc
        .perform(
            post("/api/v1/base64/image/decode")
                .contentType(MediaType.APPLICATION_JSON)
                .content(String.format("{\"input\": \"data:image/png;base64,%s\"}", b64)))
        .andExpect(status().isOk())
        .andExpect(header().string("Content-Type", "application/pdf"))
        .andExpect(header().string("X-Content-Type-Options", "nosniff"))
        .andExpect(content().bytes(pdfBytes));
  }

  @Test
  void shouldReturnBadRequestWhenFilePartMissing() throws Exception {
    mockMvc
        .perform(multipart("/api/v1/base64/image/encode"))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.code").value("MISSING_FILE"));
  }

  private byte[] loadFixture(String path) throws IOException {
    try (InputStream is = getClass().getClassLoader().getResourceAsStream(path)) {
      return is.readAllBytes();
    }
  }
}

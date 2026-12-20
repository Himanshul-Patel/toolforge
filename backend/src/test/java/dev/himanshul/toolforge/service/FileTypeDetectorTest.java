package dev.himanshul.toolforge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.himanshul.toolforge.service.FileTypeDetector.DetectedFileType;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class FileTypeDetectorTest {

  private final FileTypeDetector detector = new FileTypeDetector();

  @Test
  void detectsSupportedImageAndPdfFixtures() throws IOException {
    assertDetected("base64/sample.png", "image/png", "png");
    assertDetected("base64/sample.jpg", "image/jpeg", "jpg");
    assertDetected("base64/sample.gif", "image/gif", "gif");
    assertDetected("base64/sample.webp", "image/webp", "webp");
    assertDetected("base64/sample.pdf", "application/pdf", "pdf");
  }

  @Test
  void detectsGif87aHeader() {
    byte[] gif87a = "GIF87a\u0001\u0000\u0001\u0000".getBytes(StandardCharsets.ISO_8859_1);
    Optional<DetectedFileType> result = detector.detect(gif87a);
    assertTrue(result.isPresent());
    assertEquals("image/gif", result.get().mimeType());
    assertEquals("gif", result.get().extension());
  }

  @Test
  void rejectsUnknownAndTruncatedPayloads() {
    assertTrue(detector.detect(null).isEmpty());
    assertTrue(detector.detect(new byte[0]).isEmpty());
    assertTrue(detector.detect("hello plain text".getBytes(StandardCharsets.UTF_8)).isEmpty());
    assertTrue(detector.detect(new byte[] {'M', 'Z', 0x00, 0x01}).isEmpty()); // EXE header
    assertTrue(
        detector.detect(new byte[] {'R', 'I', 'F', 'F', 0, 0, 0, 0, 'A', 'V', 'I', ' '}).isEmpty());
    assertTrue(detector.detect(new byte[] {(byte) 0x89, 0x50, 0x4E}).isEmpty()); // truncated PNG
  }

  private void assertDetected(String resourcePath, String expectedMime, String expectedExt)
      throws IOException {
    try (InputStream is = getClass().getClassLoader().getResourceAsStream(resourcePath)) {
      byte[] bytes = is.readAllBytes();
      Optional<DetectedFileType> detected = detector.detect(bytes);
      assertTrue(detected.isPresent(), "Expected type detection for " + resourcePath);
      assertEquals(expectedMime, detected.get().mimeType());
      assertEquals(expectedExt, detected.get().extension());
    }
  }
}

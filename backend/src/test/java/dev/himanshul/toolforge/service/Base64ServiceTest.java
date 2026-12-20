package dev.himanshul.toolforge.service;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.himanshul.toolforge.dto.Base64ImageEncodeResponse;
import dev.himanshul.toolforge.dto.Base64TextResponse;
import dev.himanshul.toolforge.exception.EmptyBase64InputException;
import dev.himanshul.toolforge.exception.InvalidBase64Exception;
import dev.himanshul.toolforge.exception.PayloadTooLargeException;
import dev.himanshul.toolforge.exception.UnsupportedFileTypeException;
import dev.himanshul.toolforge.service.Base64Service.DecodedFile;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

class Base64ServiceTest {

  private final Base64Service base64Service =
      new Base64Service(new FileTypeDetector(), 5 * 1024 * 1024L);

  @Test
  void roundTripsUtf8TextIncludingNonAscii() {
    String original = "ToolForge — नमस्ते 🚀 café";
    Base64TextResponse encoded = base64Service.encodeText(original, false);
    assertFalse(encoded.urlSafe());

    Base64TextResponse decoded = base64Service.decodeText(encoded.result(), false);
    assertEquals(original, decoded.result());
  }

  @Test
  void supportsUrlSafeTextEncodingAndDecoding() {
    String original = "subjects?_d=1>>>2???3";
    Base64TextResponse encoded = base64Service.encodeText(original, true);
    assertTrue(encoded.urlSafe());
    assertFalse(encoded.result().contains("+"));
    assertFalse(encoded.result().contains("/"));

    Base64TextResponse decoded = base64Service.decodeText(encoded.result(), true);
    assertEquals(original, decoded.result());
  }

  @Test
  void rejectsEmptyAndMalformedBase64Text() {
    assertThrows(EmptyBase64InputException.class, () -> base64Service.encodeText("", false));
    assertThrows(EmptyBase64InputException.class, () -> base64Service.decodeText("   ", false));
    assertThrows(InvalidBase64Exception.class, () -> base64Service.decodeText("not!valid", false));
    assertThrows(InvalidBase64Exception.class, () -> base64Service.decodeText("abc", false));
    assertThrows(InvalidBase64Exception.class, () -> base64Service.decodeText("ab=", false));
  }

  @Test
  void encodesAndDecodesPngAndPdfFixtures() throws IOException {
    for (String[] fixture :
        new String[][] {
          {"base64/sample.png", "sample.png", "image/png", "png"},
          {"base64/sample.pdf", "sample.pdf", "application/pdf", "pdf"},
          {"base64/sample.jpg", "sample.jpg", "image/jpeg", "jpg"},
          {"base64/sample.gif", "sample.gif", "image/gif", "gif"},
          {"base64/sample.webp", "sample.webp", "image/webp", "webp"}
        }) {
      byte[] bytes = loadFixture(fixture[0]);
      MockMultipartFile multipart =
          new MockMultipartFile("file", fixture[1], "application/octet-stream", bytes);

      Base64ImageEncodeResponse encoded = base64Service.encodeFile(multipart);
      assertEquals(fixture[2], encoded.mimeType());
      assertEquals(fixture[3], encoded.extension());
      assertEquals(bytes.length, encoded.sizeBytes());
      assertTrue(encoded.dataUri().startsWith("data:" + fixture[2] + ";base64,"));

      DecodedFile decodedFromRaw = base64Service.decodeFile(encoded.base64());
      assertEquals(fixture[2], decodedFromRaw.mimeType());
      assertArrayEquals(bytes, decodedFromRaw.bytes());

      DecodedFile decodedFromUri = base64Service.decodeFile(encoded.dataUri());
      assertEquals(fixture[2], decodedFromUri.mimeType());
      assertArrayEquals(bytes, decodedFromUri.bytes());
    }
  }

  @Test
  void ignoresSpoofedMimeTypeAndDetectsFromMagicBytes() throws IOException {
    byte[] pdfBytes = loadFixture("base64/sample.pdf");
    MockMultipartFile spoofedPdf = new MockMultipartFile("file", "fake.png", "image/png", pdfBytes);

    Base64ImageEncodeResponse encoded = base64Service.encodeFile(spoofedPdf);
    assertEquals("application/pdf", encoded.mimeType());
    assertEquals("pdf", encoded.extension());

    String spoofedDataUri = "data:image/png;base64," + Base64.getEncoder().encodeToString(pdfBytes);
    DecodedFile decoded = base64Service.decodeFile(spoofedDataUri);
    assertEquals("application/pdf", decoded.mimeType());
    assertEquals("pdf", decoded.extension());
  }

  @Test
  void rejectsRenamedTextAndExeFilesWithUnsupportedFileType() {
    MockMultipartFile disguisedTxt =
        new MockMultipartFile(
            "file",
            "malware.png",
            "image/png",
            "plain text payload".getBytes(StandardCharsets.UTF_8));
    assertThrows(UnsupportedFileTypeException.class, () -> base64Service.encodeFile(disguisedTxt));

    byte[] exeBytes = new byte[] {'M', 'Z', 0x50, 0x00, 0x02, 0x00, 0x00, 0x00};
    MockMultipartFile disguisedExe =
        new MockMultipartFile("file", "setup.jpg", "image/jpeg", exeBytes);
    assertThrows(UnsupportedFileTypeException.class, () -> base64Service.encodeFile(disguisedExe));

    String badDataUri = "data:image/png;base64," + Base64.getEncoder().encodeToString(exeBytes);
    assertThrows(UnsupportedFileTypeException.class, () -> base64Service.decodeFile(badDataUri));
  }

  @Test
  void rejectsEmptyOversizeAndMalformedFileInputs() {
    MockMultipartFile emptyFile =
        new MockMultipartFile("file", "empty.png", "image/png", new byte[0]);
    assertThrows(EmptyBase64InputException.class, () -> base64Service.encodeFile(emptyFile));

    byte[] oversized = new byte[5 * 1024 * 1024 + 1];
    oversized[0] = (byte) 0x89;
    oversized[1] = 0x50;
    MockMultipartFile bigFile = new MockMultipartFile("file", "big.png", "image/png", oversized);
    assertThrows(PayloadTooLargeException.class, () -> base64Service.encodeFile(bigFile));

    assertThrows(EmptyBase64InputException.class, () -> base64Service.decodeFile("   "));
    assertThrows(
        EmptyBase64InputException.class, () -> base64Service.decodeFile("data:image/png;base64,"));
    assertThrows(
        InvalidBase64Exception.class, () -> base64Service.decodeFile("data:image/png;base64"));
    assertThrows(
        InvalidBase64Exception.class, () -> base64Service.decodeFile("data:image/png,abc"));
    assertThrows(InvalidBase64Exception.class, () -> base64Service.decodeFile("%%%bad%%%"));
  }

  private byte[] loadFixture(String path) throws IOException {
    try (InputStream is = getClass().getClassLoader().getResourceAsStream(path)) {
      return is.readAllBytes();
    }
  }
}

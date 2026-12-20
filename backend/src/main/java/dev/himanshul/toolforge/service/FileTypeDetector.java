package dev.himanshul.toolforge.service;

import java.util.Optional;
import org.springframework.stereotype.Component;

/**
 * Detects supported binary file types from their leading magic-byte signatures.
 *
 * <p>Never trusts file extensions or client-supplied {@code Content-Type} headers.
 */
@Component
public class FileTypeDetector {

  public record DetectedFileType(String mimeType, String extension) {}

  private static final byte[] PNG_SIGNATURE =
      new byte[] {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};

  private static final byte[] JPEG_SIGNATURE = new byte[] {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};

  private static final byte[] GIF87A_SIGNATURE = new byte[] {'G', 'I', 'F', '8', '7', 'a'};

  private static final byte[] GIF89A_SIGNATURE = new byte[] {'G', 'I', 'F', '8', '9', 'a'};

  private static final byte[] RIFF_SIGNATURE = new byte[] {'R', 'I', 'F', 'F'};
  private static final byte[] WEBP_SIGNATURE = new byte[] {'W', 'E', 'B', 'P'};

  private static final byte[] PDF_SIGNATURE = new byte[] {'%', 'P', 'D', 'F', '-'};

  public Optional<DetectedFileType> detect(byte[] data) {
    if (data == null || data.length == 0) {
      return Optional.empty();
    }

    if (matchesAt(data, 0, PNG_SIGNATURE)) {
      return Optional.of(new DetectedFileType("image/png", "png"));
    }
    if (matchesAt(data, 0, JPEG_SIGNATURE)) {
      return Optional.of(new DetectedFileType("image/jpeg", "jpg"));
    }
    if (matchesAt(data, 0, GIF87A_SIGNATURE) || matchesAt(data, 0, GIF89A_SIGNATURE)) {
      return Optional.of(new DetectedFileType("image/gif", "gif"));
    }
    if (data.length >= 12
        && matchesAt(data, 0, RIFF_SIGNATURE)
        && matchesAt(data, 8, WEBP_SIGNATURE)) {
      return Optional.of(new DetectedFileType("image/webp", "webp"));
    }
    if (matchesAt(data, 0, PDF_SIGNATURE)) {
      return Optional.of(new DetectedFileType("application/pdf", "pdf"));
    }

    return Optional.empty();
  }

  private boolean matchesAt(byte[] data, int offset, byte[] signature) {
    if (data.length < offset + signature.length) {
      return false;
    }
    for (int i = 0; i < signature.length; i++) {
      if (data[offset + i] != signature[i]) {
        return false;
      }
    }
    return true;
  }
}

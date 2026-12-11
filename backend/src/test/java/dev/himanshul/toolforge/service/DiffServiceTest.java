package dev.himanshul.toolforge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import dev.himanshul.toolforge.dto.JsonDiffChangeDto;
import dev.himanshul.toolforge.dto.JsonDiffResponse;
import dev.himanshul.toolforge.dto.TextDiffResponse;
import dev.himanshul.toolforge.dto.UnifiedDiffLineDto;
import dev.himanshul.toolforge.exception.InvalidDiffJsonException;
import java.util.List;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class DiffServiceTest {

  private final DiffService diffService = new DiffService(new ObjectMapper());

  @Test
  void textDiffIdenticalFixture() {
    String text = "line 1\nline 2\nline 3";
    TextDiffResponse response = diffService.diffText(text, text, false, false, 3);

    assertTrue(response.identical());
    assertEquals(0, response.summary().added());
    assertEquals(0, response.summary().removed());
    assertEquals(3, response.summary().unchanged());
    assertEquals(0, response.summary().totalChunks());
    assertTrue(response.chunks().isEmpty());
    assertTrue(response.unified().isEmpty());
    assertEquals(3, response.sideBySide().size());
  }

  @Test
  void textDiffEmptyFixtures() {
    TextDiffResponse bothEmpty = diffService.diffText("", "", false, false, 3);
    assertTrue(bothEmpty.identical());
    assertEquals(0, bothEmpty.summary().added());
    assertEquals(0, bothEmpty.summary().removed());
    assertEquals(0, bothEmpty.summary().unchanged());

    TextDiffResponse leftEmpty = diffService.diffText("", "alpha\nbeta", false, false, 3);
    assertFalse(leftEmpty.identical());
    assertEquals(2, leftEmpty.summary().added());
    assertEquals(0, leftEmpty.summary().removed());
    assertEquals("INSERT", leftEmpty.chunks().get(0).type());

    TextDiffResponse rightEmpty = diffService.diffText("alpha\nbeta", "", false, false, 3);
    assertFalse(rightEmpty.identical());
    assertEquals(0, rightEmpty.summary().added());
    assertEquals(2, rightEmpty.summary().removed());
    assertEquals("DELETE", rightEmpty.chunks().get(0).type());
  }

  @Test
  void textDiffOneLineChangeFixture() {
    String left = "line 1\nline 2\nline 3\nline 4\nline 5";
    String right = "line 1\nline 2\nline THREE\nline 4\nline 5";

    TextDiffResponse response = diffService.diffText(left, right, false, false, 1);

    assertFalse(response.identical());
    assertEquals(1, response.summary().added());
    assertEquals(1, response.summary().removed());
    assertEquals(4, response.summary().unchanged());
    assertEquals(1, response.chunks().size());
    assertEquals("CHANGE", response.chunks().get(0).type());
    assertEquals(3, response.chunks().get(0).originalStartLine());

    List<UnifiedDiffLineDto> contextRows =
        response.unified().stream().filter(l -> "CONTEXT".equals(l.type())).toList();
    assertEquals(2, contextRows.size());
  }

  @Test
  void textDiffLargeInputFixture() {
    StringBuilder leftBuilder = new StringBuilder();
    StringBuilder rightBuilder = new StringBuilder();
    for (int i = 1; i <= 500; i++) {
      leftBuilder.append("row-").append(i).append("\n");
      if (i == 250) {
        rightBuilder.append("row-250-modified\n");
      } else {
        rightBuilder.append("row-").append(i).append("\n");
      }
    }

    TextDiffResponse response =
        diffService.diffText(leftBuilder.toString(), rightBuilder.toString(), false, false, 2);

    assertFalse(response.identical());
    assertEquals(1, response.summary().added());
    assertEquals(1, response.summary().removed());
    assertEquals(500, response.summary().unchanged());
    assertEquals(1, response.chunks().size());
    assertEquals(250, response.chunks().get(0).originalStartLine());
  }

  @Test
  void textDiffRespectsIgnoreWhitespaceAndIgnoreCaseOptions() {
    String left = "  Hello   World  \nSecond Line";
    String right = "hello world\nsecond   line";

    TextDiffResponse strict = diffService.diffText(left, right, false, false, 3);
    assertFalse(strict.identical());

    TextDiffResponse whitespaceOnly = diffService.diffText(left, right, true, false, 3);
    assertFalse(whitespaceOnly.identical());

    TextDiffResponse bothIgnored = diffService.diffText(left, right, true, true, 3);
    assertTrue(bothIgnored.identical());
    assertEquals(2, bothIgnored.summary().unchanged());
  }

  @Test
  void textDiffRespectsZeroContextLinesOption() {
    String left = "a\nb\nc\nd\ne";
    String right = "a\nb\nX\nd\ne";

    TextDiffResponse zeroCtx = diffService.diffText(left, right, false, false, 0);
    long contextCount = zeroCtx.unified().stream().filter(l -> "CONTEXT".equals(l.type())).count();
    assertEquals(0, contextCount);
    assertTrue(zeroCtx.unified().stream().anyMatch(l -> "HUNK".equals(l.type())));
  }

  @Test
  void jsonDiffIgnoresKeyOrderAndWhitespaceDifferences() {
    String left = "{\"b\": 2, \"a\": {\"y\": true, \"x\": 1}, \"c\": [1, 2]}";
    String right =
        "{\n  \"c\": [1, 2],\n  \"a\": {\n    \"x\": 1.0,\n    \"y\": true\n  },\n  \"b\": 2\n}";

    JsonDiffResponse response = diffService.diffJson(left, right);

    assertTrue(response.identical());
    assertEquals(0, response.summary().totalChanges());
    assertTrue(response.changes().isEmpty());
    assertTrue(response.lineDiff().identical());
  }

  @Test
  void jsonDiffDetectsAddedRemovedChangedPathsAndArrays() {
    String left =
        """
        {
          "user": {
            "name": "Alice",
            "address": {
              "city": "Mumbai",
              "zip": "400001"
            }
          },
          "roles": ["viewer", "editor"],
          "legacy": true
        }
        """;

    String right =
        """
        {
          "user": {
            "name": "Alice",
            "address": {
              "city": "Pune",
              "zip": "400001",
              "country": "IN"
            }
          },
          "roles": ["viewer", "admin", "owner"]
        }
        """;

    JsonDiffResponse response = diffService.diffJson(left, right);

    assertFalse(response.identical());
    assertEquals(2, response.summary().added());
    assertEquals(1, response.summary().removed());
    assertEquals(2, response.summary().changed());
    assertEquals(5, response.summary().totalChanges());

    assertHasChange(response.changes(), "$.user.address.city", "CHANGED");
    assertHasChange(response.changes(), "$.user.address.country", "ADDED");
    assertHasChange(response.changes(), "$.roles[1]", "CHANGED");
    assertHasChange(response.changes(), "$.roles[2]", "ADDED");
    assertHasChange(response.changes(), "$.legacy", "REMOVED");
    assertNotNull(response.normalizedLeft());
    assertNotNull(response.normalizedRight());
  }

  @Test
  void jsonDiffThrowsInvalidDiffJsonExceptionWithFieldInfo() {
    InvalidDiffJsonException leftEx =
        assertThrows(InvalidDiffJsonException.class, () -> diffService.diffJson("{\"bad\":", "{}"));
    assertEquals("left", leftEx.getField());

    InvalidDiffJsonException rightEx =
        assertThrows(InvalidDiffJsonException.class, () -> diffService.diffJson("{}", "{\"bad\":"));
    assertEquals("right", rightEx.getField());
  }

  private void assertHasChange(List<JsonDiffChangeDto> changes, String path, String type) {
    assertTrue(
        changes.stream().anyMatch(c -> path.equals(c.path()) && type.equals(c.type())),
        () -> "Expected change at path " + path + " with type " + type);
  }
}

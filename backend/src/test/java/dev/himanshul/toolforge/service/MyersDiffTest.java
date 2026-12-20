package dev.himanshul.toolforge.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.github.difflib.DiffUtils;
import com.github.difflib.patch.AbstractDelta;
import com.github.difflib.patch.Patch;
import dev.himanshul.toolforge.service.MyersDiff.Edit;
import dev.himanshul.toolforge.service.MyersDiff.EditType;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.function.BiPredicate;
import org.junit.jupiter.api.Test;

class MyersDiffTest {

  @Test
  void identicalFixtureMatchesLibrary() {
    List<String> lines = List.of("line 1", "line 2", "line 3");
    assertMatchesLibrary(lines, lines, Objects::equals);
  }

  @Test
  void emptyFixturesMatchLibrary() {
    List<String> sample = List.of("alpha", "beta");
    assertMatchesLibrary(List.of(), List.of(), Objects::equals);
    assertMatchesLibrary(List.of(), sample, Objects::equals);
    assertMatchesLibrary(sample, List.of(), Objects::equals);
  }

  @Test
  void oneLineChangeFixtureMatchesLibrary() {
    List<String> left = List.of("line 1", "line 2", "line 3", "line 4", "line 5");
    List<String> right = List.of("line 1", "line 2", "line THREE", "line 4", "line 5");
    assertMatchesLibrary(left, right, Objects::equals);
  }

  @Test
  void multiChunkEditFixtureMatchesLibrary() {
    List<String> left =
        List.of("header", "alpha", "beta", "gamma", "delta", "epsilon", "footer", "old-tail");
    List<String> right = List.of("header", "ALPHA", "beta", "gamma", "inserted", "delta", "footer");
    assertMatchesLibrary(left, right, Objects::equals);
  }

  @Test
  void disjointInputsMatchLibrary() {
    List<String> left = List.of("a", "b", "c");
    List<String> right = List.of("x", "y", "z", "w");
    assertMatchesLibrary(left, right, Objects::equals);
  }

  @Test
  void largeInputFixtureMatchesLibrary() {
    List<String> left = new ArrayList<>(500);
    List<String> right = new ArrayList<>(500);
    for (int i = 1; i <= 500; i++) {
      left.add("row-" + i);
      right.add(i == 250 ? "row-250-modified" : "row-" + i);
    }
    assertMatchesLibrary(left, right, Objects::equals);
  }

  @Test
  void customEqualizerMatchesLibraryForWhitespaceAndCase() {
    List<String> left = splitLines("  Hello   World  \nSecond Line\nThird");
    List<String> right = splitLines("hello world\nsecond   line\nTHIRD!");

    BiPredicate<String, String> ignoreWsAndCase = (a, b) -> normalize(a).equals(normalize(b));
    assertMatchesLibrary(left, right, ignoreWsAndCase);
  }

  @Test
  void diffServiceFixtureCompatibility() {
    List<String> left = List.of("a", "b", "c", "d", "e");
    List<String> right = List.of("a", "b", "X", "d", "e");

    List<Edit<String>> edits = MyersDiff.diff(left, right);
    assertEquals(1, countType(edits, EditType.DELETE));
    assertEquals(1, countType(edits, EditType.INSERT));
    assertEquals(4, countType(edits, EditType.EQUAL));
  }

  private void assertMatchesLibrary(
      List<String> left, List<String> right, BiPredicate<String, String> equalizer) {
    List<Edit<String>> edits = MyersDiff.diff(left, right, equalizer);
    Patch<String> libraryPatch = DiffUtils.diff(left, right, equalizer);

    int libDeleted = 0;
    int libInserted = 0;
    for (AbstractDelta<String> delta : libraryPatch.getDeltas()) {
      libDeleted += delta.getSource().size();
      libInserted += delta.getTarget().size();
    }
    int libEqual = left.size() - libDeleted;

    int myersDeleted = countType(edits, EditType.DELETE);
    int myersInserted = countType(edits, EditType.INSERT);
    int myersEqual = countType(edits, EditType.EQUAL);

    assertEquals(libDeleted, myersDeleted, "delete count mismatch");
    assertEquals(libInserted, myersInserted, "insert count mismatch");
    assertEquals(libEqual, myersEqual, "equal count mismatch");
    assertEquals(
        libDeleted + libInserted, myersDeleted + myersInserted, "minimum edit distance mismatch");

    // Verify exact round-trip reconstruction and sequential indices.
    List<String> reconstructedLeft = new ArrayList<>();
    List<String> reconstructedRight = new ArrayList<>();
    int expectedLeftIdx = 0;
    int expectedRightIdx = 0;

    for (Edit<String> edit : edits) {
      switch (edit.type()) {
        case EQUAL -> {
          assertEquals(expectedLeftIdx, edit.originalIndex());
          assertEquals(expectedRightIdx, edit.revisedIndex());
          assertTrue(equalizer.test(left.get(expectedLeftIdx), right.get(expectedRightIdx)));
          reconstructedLeft.add(left.get(expectedLeftIdx));
          reconstructedRight.add(right.get(expectedRightIdx));
          expectedLeftIdx++;
          expectedRightIdx++;
        }
        case DELETE -> {
          assertEquals(expectedLeftIdx, edit.originalIndex());
          reconstructedLeft.add(edit.value());
          expectedLeftIdx++;
        }
        case INSERT -> {
          assertEquals(expectedRightIdx, edit.revisedIndex());
          reconstructedRight.add(edit.value());
          expectedRightIdx++;
        }
      }
    }

    assertEquals(left, reconstructedLeft, "original reconstruction mismatch");
    assertEquals(right, reconstructedRight, "revised reconstruction mismatch");
  }

  private int countType(List<Edit<String>> edits, EditType type) {
    return (int) edits.stream().filter(e -> e.type() == type).count();
  }

  private List<String> splitLines(String text) {
    return Arrays.asList(text.split("\n", -1));
  }

  private String normalize(String line) {
    return line.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
  }
}
